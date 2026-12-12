import { Router } from 'express';
import { db } from '../db.ts';
import { logAudit, requireAuth, requireRole, type AuthenticatedRequest } from '../auth.ts';

const router = Router();

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const { month = '', year = '', status = '', departmentId = '' } = req.query as Record<string, string>;
  const isPrivileged = req.user!.role === 'ADMIN' || req.user!.role === 'HR';

  const where: string[] = [];
  const params: (string | number)[] = [];

  if (!isPrivileged) {
    if (!req.user!.employee_id) {
      res.json({ data: [] });
      return;
    }
    where.push(`p.employee_id = ?`);
    params.push(req.user!.employee_id);
  } else if (departmentId) {
    where.push(`e.department_id = ?`);
    params.push(Number(departmentId));
  }

  if (month) {
    where.push(`p.pay_month = ?`);
    params.push(Number(month));
  }
  if (year) {
    where.push(`p.pay_year = ?`);
    params.push(Number(year));
  }
  if (status) {
    where.push(`p.status = ?`);
    params.push(status);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db.prepare(`
    SELECT p.*, e.employee_code, e.full_name, e.email, d.name AS department_name, g.title AS designation_title
    FROM payroll p
    JOIN employees e ON e.id = p.employee_id
    JOIN departments d ON d.id = e.department_id
    JOIN designations g ON g.id = e.designation_id
    ${whereSql}
    ORDER BY p.pay_year DESC, p.pay_month DESC, e.full_name ASC
  `).all(...params);

  res.json({ data: rows });
});

router.get('/:id/slip', requireAuth, (req: AuthenticatedRequest, res) => {
  const payrollId = Number(req.params.id);
  const slip = db.prepare(`
    SELECT p.*, e.employee_code, e.full_name, e.email, e.phone, e.joining_date, e.employment_type,
           d.name AS department_name, d.code AS department_code, g.title AS designation_title
    FROM payroll p
    JOIN employees e ON e.id = p.employee_id
    JOIN departments d ON d.id = e.department_id
    JOIN designations g ON g.id = e.designation_id
    WHERE p.id = ?
  `).get(payrollId) as { employee_id: number } | undefined;

  if (!slip) {
    res.status(404).json({ error: 'Payroll record not found.' });
    return;
  }

  const isPrivileged = req.user!.role === 'ADMIN' || req.user!.role === 'HR';
  if (!isPrivileged && slip.employee_id !== req.user!.employee_id) {
    res.status(403).json({ error: 'You do not have permission to view this salary slip.' });
    return;
  }

  res.json({ data: slip });
});

router.post('/', requireAuth, requireRole('ADMIN', 'HR'), (req: AuthenticatedRequest, res) => {
  const {
    employee_id,
    pay_month,
    pay_year,
    basic_salary = 0,
    allowances = 0,
    bonus = 0,
    deductions = 0,
    tax_deduction = 0,
    status = 'DRAFT',
    notes = '',
  } = req.body as Record<string, unknown>;

  if (!employee_id || !pay_month || !pay_year) {
    res.status(400).json({ error: 'Employee, month, and year are required.' });
    return;
  }

  const basic = Number(basic_salary) || 0;
  const allow = Number(allowances) || 0;
  const bon = Number(bonus) || 0;
  const ded = Number(deductions) || 0;
  const tax = Number(tax_deduction) || 0;
  const net = Math.round((basic + allow + bon - ded - tax) * 100) / 100;
  const paidAt = status === 'PAID' ? new Date().toISOString().slice(0, 10) : null;

  db.prepare(`
    INSERT INTO payroll (
      employee_id, pay_month, pay_year, basic_salary, allowances, bonus, deductions, tax_deduction,
      net_salary, status, paid_at, notes, generated_by_user_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(employee_id, pay_month, pay_year) DO UPDATE SET
      basic_salary = excluded.basic_salary,
      allowances = excluded.allowances,
      bonus = excluded.bonus,
      deductions = excluded.deductions,
      tax_deduction = excluded.tax_deduction,
      net_salary = excluded.net_salary,
      status = excluded.status,
      paid_at = COALESCE(excluded.paid_at, payroll.paid_at),
      notes = excluded.notes,
      updated_at = datetime('now')
  `).run(
    Number(employee_id), Number(pay_month), Number(pay_year),
    basic, allow, bon, ded, tax, net, String(status), paidAt, String(notes || ''), req.user!.id
  );

  const saved = db.prepare(`SELECT * FROM payroll WHERE employee_id = ? AND pay_month = ? AND pay_year = ?`).get(
    Number(employee_id), Number(pay_month), Number(pay_year)
  );
  logAudit(req.user!, 'UPSERT_PAYROLL', 'PAYROLL', Number(employee_id), `Saved payroll for ${pay_year}-${pay_month} (Net: $${net.toFixed(2)}).`, req);
  res.status(201).json({ data: saved });
});

router.post('/generate-monthly', requireAuth, requireRole('ADMIN', 'HR'), (req: AuthenticatedRequest, res) => {
  const { pay_month, pay_year } = req.body as { pay_month?: number; pay_year?: number };
  if (!pay_month || !pay_year) {
    res.status(400).json({ error: 'Pay month and year are required.' });
    return;
  }

  const activeEmployees = db.prepare(`
    SELECT id, base_salary FROM employees WHERE status != 'TERMINATED'
  `).all() as { id: number; base_salary: number }[];

  let generatedCount = 0;
  const tx = db.transaction(() => {
    const insertStmt = db.prepare(`
      INSERT OR IGNORE INTO payroll (
        employee_id, pay_month, pay_year, basic_salary, allowances, bonus, deductions, tax_deduction,
        net_salary, status, notes, generated_by_user_id
      ) VALUES (?, ?, ?, ?, ?, 0, 220, ?, ?, 'DRAFT', 'Auto-generated monthly payroll cycle', ?)
    `);

    for (const emp of activeEmployees) {
      const basic = Math.round((emp.base_salary / 12) * 100) / 100;
      const allowances = Math.round(basic * 0.12 * 100) / 100;
      const deductions = 220;
      const tax = Math.round((basic + allowances) * 0.21 * 100) / 100;
      const net = Math.round((basic + allowances - deductions - tax) * 100) / 100;
      const info = insertStmt.run(emp.id, Number(pay_month), Number(pay_year), basic, allowances, tax, net, req.user!.id);
      if (info.changes > 0) generatedCount += 1;
    }
  });

  tx();
  logAudit(req.user!, 'GENERATE_PAYROLL_BATCH', 'PAYROLL', `${pay_year}-${pay_month}`, `Generated ${generatedCount} draft payroll records for ${pay_month}/${pay_year}.`, req);
  res.json({ generatedCount, message: `Generated ${generatedCount} payroll record(s) for ${pay_month}/${pay_year}.` });
});

router.patch('/:id/status', requireAuth, requireRole('ADMIN', 'HR'), (req: AuthenticatedRequest, res) => {
  const payrollId = Number(req.params.id);
  const { status } = req.body as { status?: 'DRAFT' | 'PROCESSED' | 'PAID' };
  if (!status || !['DRAFT', 'PROCESSED', 'PAID'].includes(status)) {
    res.status(400).json({ error: 'Invalid payroll status.' });
    return;
  }

  const paidAt = status === 'PAID' ? new Date().toISOString().slice(0, 10) : null;
  const info = db.prepare(`
    UPDATE payroll SET status = ?, paid_at = COALESCE(?, paid_at), updated_at = datetime('now') WHERE id = ?
  `).run(status, paidAt, payrollId);

  if (info.changes === 0) {
    res.status(404).json({ error: 'Payroll record not found.' });
    return;
  }

  const updated = db.prepare(`SELECT * FROM payroll WHERE id = ?`).get(payrollId);
  logAudit(req.user!, 'UPDATE_PAYROLL_STATUS', 'PAYROLL', payrollId, `Marked payroll #${payrollId} as ${status}.`, req);
  res.json({ data: updated });
});

export default router;
