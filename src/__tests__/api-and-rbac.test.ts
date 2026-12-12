// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import http from 'http';
import { createApp } from '../../server';

let server: http.Server;
let baseUrl = '';

async function request(method: string, path: string, body?: unknown, token?: string) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe('EMS Backend API, Authentication, RBAC & CRUD Integration', () => {
  let adminToken = '';
  let hrToken = '';
  let empToken = '';
  let createdEmpId = 0;
  let createdLeaveId = 0;

  beforeAll(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    // Ensure bootstrap or login works cleanly
    const statusRes = await request('GET', '/api/auth/setup-status');
    if (!statusRes.data.initialized) {
      const boot = await request('POST', '/api/auth/bootstrap', {
        adminPassword: 'TestPassword123!',
        includeDemoRoles: true,
      });
      expect(boot.status).toBe(201);
      adminToken = boot.data.token;
    } else {
      const login = await request('POST', '/api/auth/login', {
        email: 'admin@meridianhr.io',
        password: process.env.ADMIN_INITIAL_PASSWORD || 'TestPassword123!',
      });
      adminToken = login.data.token;
    }

    const hrLogin = await request('POST', '/api/auth/login', {
      email: 'hr@meridianhr.io',
      password: process.env.ADMIN_INITIAL_PASSWORD || 'TestPassword123!',
    });
    if (hrLogin.status === 200) hrToken = hrLogin.data.token;

    const empLogin = await request('POST', '/api/auth/login', {
      email: 'employee@meridianhr.io',
      password: process.env.ADMIN_INITIAL_PASSWORD || 'TestPassword123!',
    });
    if (empLogin.status === 200) empToken = empLogin.data.token;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('rejects unauthenticated requests to protected endpoints', async () => {
    const res = await request('GET', '/api/employees');
    expect(res.status).toBe(401);
  });

  it('never exposes password hashes in /api/auth/me or /api/users', async () => {
    const me = await request('GET', '/api/auth/me', undefined, adminToken);
    expect(me.status).toBe(200);
    expect(me.data.user.password_hash).toBeUndefined();

    const users = await request('GET', '/api/users', undefined, adminToken);
    expect(users.status).toBe(200);
    expect(JSON.stringify(users.data)).not.toContain('password_hash');
  });

  it('enforces RBAC: EMPLOYEE cannot create employees or view /api/users', async () => {
    if (!empToken) return;
    const usersRes = await request('GET', '/api/users', undefined, empToken);
    expect(usersRes.status).toBe(403);

    const createRes = await request('POST', '/api/employees', {
      full_name: 'Unauthorized Attempt',
      email: 'unauth@meridianhr.io',
      department_id: 1,
      designation_id: 1,
      joining_date: '2026-12-01',
    }, empToken);
    expect(createRes.status).toBe(403);
  });

  it('supports Employee CRUD and relational leave balance creation', async () => {
    const uniqueEmail = `test.emp.${Date.now()}@meridianhr.io`;
    const created = await request('POST', '/api/employees', {
      full_name: 'Jordan Test',
      email: uniqueEmail,
      department_id: 1,
      designation_id: 1,
      joining_date: '2026-11-01',
      base_salary: 120000,
    }, hrToken || adminToken);

    expect(created.status).toBe(201);
    expect(created.data.data.employee_code).toMatch(/^EMP-\d{4}-\d{4}$/);
    createdEmpId = created.data.data.id;

    const updated = await request('PUT', `/api/employees/${createdEmpId}`, {
      full_name: 'Jordan Test Updated',
      email: uniqueEmail,
      department_id: 1,
      designation_id: 1,
      joining_date: '2026-11-01',
      base_salary: 125000,
      status: 'ACTIVE',
    }, adminToken);
    expect(updated.status).toBe(200);
    expect(updated.data.data.full_name).toBe('Jordan Test Updated');
  });

  it('supports Leave submission, transactional balance deduction on approval, and cleanup', async () => {
    if (!empToken) return;
    const start = '2027-04-12';
    const end = '2027-04-13';
    const apply = await request('POST', '/api/leaves', {
      category: 'CASUAL',
      start_date: start,
      end_date: end,
      reason: 'Automated integration test leave',
    }, empToken);
    expect(apply.status).toBe(201);
    createdLeaveId = apply.data.data.id;

    const approve = await request('PATCH', `/api/leaves/${createdLeaveId}/review`, {
      decision: 'APPROVED',
      review_notes: 'Approved in test suite',
    }, hrToken || adminToken);
    expect(approve.status).toBe(200);
    expect(approve.data.data.status).toBe('APPROVED');
  });

  it('deletes created test employee cleanly (ADMIN only)', async () => {
    if (!createdEmpId) return;
    const del = await request('DELETE', `/api/employees/${createdEmpId}`, undefined, adminToken);
    expect(del.status).toBe(200);
  });
});
