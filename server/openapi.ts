import type { Express } from 'express';

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Meridian HR — Employee Management System API',
    version: '1.0.0',
    description: 'RESTful API with JWT Bearer authentication, role-based access control (ADMIN, HR, EMPLOYEE), payroll processing, attendance tracking, leave workflows, and audit logging.',
  },
  servers: [{ url: '/api', description: 'Application API Server' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/auth/setup-status': { get: { tags: ['Authentication'], summary: 'Check initial admin setup status', security: [] } },
    '/auth/bootstrap': { post: { tags: ['Authentication'], summary: 'Initialize default admin and demo accounts on first launch', security: [] } },
    '/auth/login': { post: { tags: ['Authentication'], summary: 'Authenticate with email & password and obtain JWT token', security: [] } },
    '/auth/forgot-password': { post: { tags: ['Authentication'], summary: 'Request password reset token', security: [] } },
    '/auth/reset-password': { post: { tags: ['Authentication'], summary: 'Complete password reset using token', security: [] } },
    '/auth/me': { get: { tags: ['Authentication'], summary: 'Get authenticated user & linked employee profile' } },
    '/auth/change-password': { post: { tags: ['Authentication'], summary: 'Change authenticated user password' } },
    '/dashboard/summary': { get: { tags: ['Dashboard'], summary: 'Role-scoped workforce KPIs, department distribution, and monthly hiring analytics' } },
    '/employees': {
      get: { tags: ['Employees'], summary: 'List employees with search, filters, sorting, and pagination' },
      post: { tags: ['Employees'], summary: 'Create new employee (ADMIN, HR)' },
    },
    '/employees/{id}': {
      get: { tags: ['Employees'], summary: 'Get employee details' },
      put: { tags: ['Employees'], summary: 'Update employee information (ADMIN, HR)' },
      delete: { tags: ['Employees'], summary: 'Delete employee (ADMIN)' },
    },
    '/employees/{id}/avatar': { post: { tags: ['Employees'], summary: 'Upload employee profile photo' } },
    '/departments': {
      get: { tags: ['Departments'], summary: 'List departments with headcount & manager metrics' },
      post: { tags: ['Departments'], summary: 'Create department (ADMIN, HR)' },
    },
    '/departments/{id}': {
      get: { tags: ['Departments'], summary: 'Get department detail & roster' },
      put: { tags: ['Departments'], summary: 'Update department (ADMIN, HR)' },
      delete: { tags: ['Departments'], summary: 'Delete department (ADMIN)' },
    },
    '/designations': {
      get: { tags: ['Designations'], summary: 'List job designations' },
      post: { tags: ['Designations'], summary: 'Create designation (ADMIN, HR)' },
    },
    '/attendance': { get: { tags: ['Attendance'], summary: 'List attendance records' } },
    '/attendance/today': { get: { tags: ['Attendance'], summary: 'Get today check-in/out status' } },
    '/attendance/check-in': { post: { tags: ['Attendance'], summary: 'Employee check-in' } },
    '/attendance/check-out': { post: { tags: ['Attendance'], summary: 'Employee check-out' } },
    '/attendance/mark': { post: { tags: ['Attendance'], summary: 'Admin/HR manual attendance entry' } },
    '/attendance/monthly-report': { get: { tags: ['Attendance'], summary: 'Monthly attendance roll-up report' } },
    '/leaves': {
      get: { tags: ['Leaves'], summary: 'List leave requests' },
      post: { tags: ['Leaves'], summary: 'Apply for leave' },
    },
    '/leaves/balances': { get: { tags: ['Leaves'], summary: 'Get annual leave balances' } },
    '/leaves/{id}/review': { patch: { tags: ['Leaves'], summary: 'Approve or reject leave request (ADMIN, HR)' } },
    '/leaves/{id}/cancel': { patch: { tags: ['Leaves'], summary: 'Cancel pending leave request' } },
    '/payroll': {
      get: { tags: ['Payroll'], summary: 'List payroll records' },
      post: { tags: ['Payroll'], summary: 'Create or update monthly payroll record (ADMIN, HR)' },
    },
    '/payroll/generate-monthly': { post: { tags: ['Payroll'], summary: 'Bulk generate monthly payroll (ADMIN, HR)' } },
    '/payroll/{id}/status': { patch: { tags: ['Payroll'], summary: 'Mark payroll processed or paid (ADMIN, HR)' } },
    '/payroll/{id}/slip': { get: { tags: ['Payroll'], summary: 'Get detailed salary slip' } },
    '/users': {
      get: { tags: ['User Accounts'], summary: 'List system user accounts (ADMIN)' },
      post: { tags: ['User Accounts'], summary: 'Create user account (ADMIN)' },
    },
    '/users/{id}': { patch: { tags: ['User Accounts'], summary: 'Update user role or active status (ADMIN)' } },
    '/audit-logs': { get: { tags: ['Audit Logs'], summary: 'List system security audit logs (ADMIN, HR)' } },
    '/reports/summary': { get: { tags: ['Reports'], summary: 'Cross-module workforce, attendance, leave, and payroll reports (ADMIN, HR)' } },
    '/profile': {
      get: { tags: ['Profile'], summary: 'View personal profile' },
      put: { tags: ['Profile'], summary: 'Update permitted personal profile details' },
    },
  },
};

export function mountSwaggerRoutes(app: Express): void {
  app.get('/api/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });

  app.get('/api/docs', (_req, res) => {
    const endpointRows = Object.entries(openApiSpec.paths)
      .flatMap(([pathKey, methods]) =>
        Object.entries(methods as Record<string, { tags?: string[]; summary?: string }>).map(([method, meta]) => ({
          method: method.toUpperCase(),
          path: `/api${pathKey}`,
          tag: meta.tags?.[0] ?? 'General',
          summary: meta.summary ?? '',
        }))
      );

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Meridian HR — OpenAPI 3.0 Documentation</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; background: #f8fafc; color: #0f172a; }
    .wrap { max-width: 1080px; margin: 0 auto; padding: 32px 24px; }
    header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 24px; }
    h1 { margin: 0; font-size: 22px; }
    .sub { color: #475569; font-size: 14px; margin-top: 6px; }
    .btn { background: #1e293b; color: #fff; text-decoration: none; padding: 8px 14px; border-radius: 6px; font-size: 13px; font-weight: 500; }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; }
    th, td { text-align: left; padding: 11px 14px; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
    th { background: #f8fafc; color: #475569; font-weight: 600; font-size: 12px; }
    .method { font-family: monospace; font-weight: 700; font-size: 12px; padding: 3px 8px; border-radius: 4px; display: inline-block; min-width: 58px; text-align: center; }
    .GET { background: #e0f2fe; color: #0369a1; }
    .POST { background: #dcfce7; color: #15803d; }
    .PUT, .PATCH { background: #fef3c7; color: #b45309; }
    .DELETE { background: #fee2e2; color: #b91c1c; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; color: #0f172a; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>Meridian HR — REST API Reference (OpenAPI 3.0)</h1>
        <div class="sub">JWT Bearer Authentication · Role-Based Access Control (ADMIN, HR, EMPLOYEE)</div>
      </div>
      <a class="btn" href="/api/openapi.json" target="_blank">Download openapi.json</a>
    </header>
    <table>
      <thead>
        <tr>
          <th>Method</th>
          <th>Endpoint</th>
          <th>Module</th>
          <th>Description</th>
        </tr>
      </thead>
      <tbody>
        ${endpointRows
          .map(
            (r) => `<tr>
              <td><span class="method ${r.method}">${r.method}</span></td>
              <td><code>${r.path}</code></td>
              <td>${r.tag}</td>
              <td>${r.summary}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>
</body>
</html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });
}
