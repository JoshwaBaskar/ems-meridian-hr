import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { db } from '../db.ts';
import { logAudit, requireAuth, requireRole, type AuthenticatedRequest } from '../auth.ts';

const router = Router();

// --- User Accounts (ADMIN only) ---
router.get('/users', requireAuth, requireRole('ADMIN'), (_req, res) => {
  const rows = db.prepare(`
    SELECT u.id, u.email, u.role, u.is_active, u.employee_id, u.last_login_at, u.created_at,
           e.employee_code, e.full_name, e.avatar_url, d.name AS department_name
    FROM users u
    LEFT JOIN employees e ON e.id = u.employee_id
    LEFT JOIN departments d ON d.id = e.department_id
    ORDER BY u.id ASC
  `).all();
  res.json({ data: rows });
});

router.post('/users', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
  const { email, password, role = 'EMPLOYEE', employee_id = null } = req.body as {
    email?: string;
    password?: string;
    role?: 'ADMIN' | 'HR' | 'EMPLOYEE';
    employee_id?: number | null;
  };

  if (!email || !password || password.trim().length < 8) {
    res.status(400).json({ error: 'Valid email and password (min 8 characters) are required.' });
    return;
  }
  if (!['ADMIN', 'HR', 'EMPLOYEE'].includes(role)) {
    res.status(400).json({ error: 'Invalid role.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const exists = db.prepare(`SELECT id FROM users WHERE lower(email) = ?`).get(normalizedEmail);
  if (exists) {
    res.status(409).json({ error: 'User account with this email already exists.' });
    return;
  }

  const hash = bcrypt.hashSync(password.trim(), 10);
  try {
    const resInsert = db.prepare(`
      INSERT INTO users (email, password_hash, role, is_active, employee_id)
      VALUES (?, ?, ?, 1, ?)
    `).run(normalizedEmail, hash, role, employee_id ? Number(employee_id) : null);

    const created = db.prepare(`
      SELECT id, email, role, is_active, employee_id, created_at FROM users WHERE id = ?
    `).get(Number(resInsert.lastInsertRowid));

    logAudit(req.user!, 'CREATE_USER', 'USER', Number(resInsert.lastInsertRowid), `Created ${role} user account for ${normalizedEmail}.`, req);
    res.status(201).json({ data: created });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create user account.' });
  }
});

router.patch('/users/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
  const userId = Number(req.params.id);
  const { role, is_active, newPassword } = req.body as {
    role?: 'ADMIN' | 'HR' | 'EMPLOYEE';
    is_active?: boolean;
    newPassword?: string;
  };

  const existing = db.prepare(`SELECT id, email, role, is_active FROM users WHERE id = ?`).get(userId) as {
    id: number;
    email: string;
    role: string;
    is_active: number;
  } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }
  if (userId === req.user!.id && is_active === false) {
    res.status(400).json({ error: 'You cannot deactivate your own active administrator session.' });
    return;
  }

  const nextRole = role && ['ADMIN', 'HR', 'EMPLOYEE'].includes(role) ? role : existing.role;
  const nextActive = typeof is_active === 'boolean' ? (is_active ? 1 : 0) : existing.is_active;

  if (newPassword && newPassword.trim().length >= 8) {
    const hash = bcrypt.hashSync(newPassword.trim(), 10);
    db.prepare(`UPDATE users SET role = ?, is_active = ?, password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
      nextRole, nextActive, hash, userId
    );
  } else {
    db.prepare(`UPDATE users SET role = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?`).run(
      nextRole, nextActive, userId
    );
  }

  const updated = db.prepare(`
    SELECT id, email, role, is_active, employee_id, last_login_at, created_at FROM users WHERE id = ?
  `).get(userId);
  logAudit(req.user!, 'UPDATE_USER', 'USER', userId, `Updated account ${existing.email} (role: ${nextRole}, active: ${Boolean(nextActive)}).`, req);
  res.json({ data: updated });
});

// --- Audit Logs (ADMIN & HR) ---
router.get('/audit-logs', requireAuth, requireRole('ADMIN', 'HR'), (req, res) => {
  const { action = '', entityType = '', limit = '100' } = req.query as Record<string, string>;
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (action) {
    where.push(`action = ?`);
    params.push(action);
  }
  if (entityType) {
    where.push(`entity_type = ?`);
    params.push(entityType);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const maxRows = Math.min(250, Math.max(10, Number(limit) || 100));

  const rows = db.prepare(`
    SELECT * FROM audit_logs ${whereSql} ORDER BY id DESC LIMIT ?
  `).all(...params, maxRows);

  res.json({ data: rows });
});

// --- Reports & Analytics (ADMIN & HR) ---
router.get('/reports/summary', requireAuth, requireRole('ADMIN', 'HR'), (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();

  const employeeReport = db.prepare(`
    SELECT e.employee_code, e.full_name, e.email, d.name AS department_name, g.title AS designation_title,
           e.employment_type, e.status, e.joining_date, e.base_salary
    FROM employees e
    JOIN departments d ON d.id = e.department_id
    JOIN designations g ON g.id = e.designation_id
    ORDER BY d.name ASC, e.full_name ASC
  `).all();

  const departmentReport = db.prepare(`
    SELECT d.code, d.name, d.budget, m.full_name AS manager_name,
           COUNT(e.id) AS headcount,
           COALESCE(ROUND(AVG(e.base_salary), 2), 0) AS avg_salary,
           COALESCE(ROUND(SUM(e.base_salary), 2), 0) AS total_annual_salary
    FROM departments d
    LEFT JOIN employees e ON e.department_id = d.id
    LEFT JOIN employees m ON m.id = d.manager_employee_id
    GROUP BY d.id
    ORDER BY headcount DESC
  `).all();

  const attendanceReport = db.prepare(`
    SELECT e.employee_code, e.full_name, d.name AS department_name,
           SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END) AS present_days,
           SUM(CASE WHEN a.status = 'LATE' THEN 1 ELSE 0 END) AS late_days,
           SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent_days,
           SUM(CASE WHEN a.status = 'ON_LEAVE' THEN 1 ELSE 0 END) AS leave_days,
           COALESCE(ROUND(SUM(a.working_hours), 2), 0) AS total_hours
    FROM employees e
    JOIN departments d ON d.id = e.department_id
    LEFT JOIN attendance a ON a.employee_id = e.id AND a.work_date LIKE ?
    GROUP BY e.id
    ORDER BY total_hours DESC
  `).all(`${year}-%`);

  const leaveReport = db.prepare(`
    SELECT l.category, l.status, COUNT(*) AS request_count, COALESCE(SUM(l.total_days), 0) AS total_days
    FROM leaves l
    WHERE l.start_date LIKE ?
    GROUP BY l.category, l.status
    ORDER BY l.category ASC
  `).all(`${year}-%`);

  const payrollMonthlyTrend = db.prepare(`
    SELECT pay_year, pay_month,
           COUNT(*) AS employee_count,
           ROUND(SUM(basic_salary), 2) AS total_basic,
           ROUND(SUM(allowances + bonus), 2) AS total_additions,
           ROUND(SUM(deductions + tax_deduction), 2) AS total_deductions,
           ROUND(SUM(net_salary), 2) AS total_net
    FROM payroll
    WHERE pay_year = ?
    GROUP BY pay_year, pay_month
    ORDER BY pay_year ASC, pay_month ASC
  `).all(year);

  res.json({
    year,
    employeeReport,
    departmentReport,
    attendanceReport,
    leaveReport,
    payrollMonthlyTrend,
  });
});

// --- Personal Profile Management (Any authenticated user) ---
router.get('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  if (!user.employee_id) {
    res.json({ user, employee: null });
    return;
  }

  const employee = db.prepare(`
    SELECT e.*, d.name AS department_name, g.title AS designation_title, m.full_name AS manager_name
    FROM employees e
    JOIN departments d ON d.id = e.department_id
    JOIN designations g ON g.id = e.designation_id
    LEFT JOIN employees m ON m.id = e.reporting_manager_id
    WHERE e.id = ?
  `).get(user.employee_id);

  res.json({ user, employee });
});

router.put('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const empId = req.user!.employee_id;
  if (!empId) {
    res.status(400).json({ error: 'No employee profile is linked to this account.' });
    return;
  }

  // Only permitted personal fields can be edited by the employee themselves
  const { phone = '', address = '', date_of_birth = '', gender = '' } = req.body as Record<string, string>;

  db.prepare(`
    UPDATE employees
    SET phone = ?, address = ?, date_of_birth = ?, gender = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(String(phone).trim(), String(address).trim(), String(date_of_birth).trim(), String(gender).trim(), empId);

  const updated = db.prepare(`
    SELECT e.*, d.name AS department_name, g.title AS designation_title, m.full_name AS manager_name
    FROM employees e
    JOIN departments d ON d.id = e.department_id
    JOIN designations g ON g.id = e.designation_id
    LEFT JOIN employees m ON m.id = e.reporting_manager_id
    WHERE e.id = ?
  `).get(empId);

  logAudit(req.user!, 'UPDATE_PROFILE', 'EMPLOYEE', empId, 'Updated personal contact information.', req);
  res.json({ employee: updated });
});

export default router;
