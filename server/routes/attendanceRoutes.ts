import { Router } from 'express';
import { db } from '../db.ts';
import { logAudit, requireAuth, requireRole, type AuthenticatedRequest } from '../auth.ts';

const router = Router();

function computeHours(checkIn: string, checkOut: string): number {
  const [inH, inM] = checkIn.split(':').map(Number);
  const [outH, outM] = checkOut.split(':').map(Number);
  const diffMins = (outH * 60 + outM) - (inH * 60 + inM);
  return Math.max(0, Math.round((diffMins / 60) * 100) / 100);
}

router.get('/today', requireAuth, (req: AuthenticatedRequest, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const empId = req.user!.employee_id;

  const myRecord = empId
    ? db.prepare(`SELECT * FROM attendance WHERE employee_id = ? AND work_date = ?`).get(empId, today) ?? null
    : null;

  let summary = null;
  if (req.user!.role === 'ADMIN' || req.user!.role === 'HR') {
    summary = db.prepare(`
      SELECT
        COUNT(e.id) AS totalActive,
        SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END) AS present,
        SUM(CASE WHEN a.status = 'LATE' THEN 1 ELSE 0 END) AS late,
        SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent,
        SUM(CASE WHEN a.status = 'ON_LEAVE' THEN 1 ELSE 0 END) AS onLeave
      FROM employees e
      LEFT JOIN attendance a ON a.employee_id = e.id AND a.work_date = ?
      WHERE e.status IN ('ACTIVE', 'PROBATION', 'ON_LEAVE')
    `).get(today);
  }

  res.json({ date: today, myRecord, summary });
});

router.post('/check-in', requireAuth, (req: AuthenticatedRequest, res) => {
  const empId = req.user!.employee_id;
  if (!empId) {
    res.status(400).json({ error: 'Your user account is not linked to an employee record.' });
    return;
  }

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const existing = db.prepare(`SELECT * FROM attendance WHERE employee_id = ? AND work_date = ?`).get(empId, today) as { id: number; check_in: string | null } | undefined;

  if (existing?.check_in) {
    res.status(409).json({ error: `Already checked in today at ${existing.check_in}.` });
    return;
  }

  // Late threshold: 09:30
  const isLate = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 30);
  const status = isLate ? 'LATE' : 'PRESENT';

  if (existing) {
    db.prepare(`
      UPDATE attendance SET check_in = ?, status = ?, updated_at = datetime('now') WHERE id = ?
    `).run(hhmm, status, existing.id);
  } else {
    db.prepare(`
      INSERT INTO attendance (employee_id, work_date, check_in, status, notes)
      VALUES (?, ?, ?, ?, ?)
    `).run(empId, today, hhmm, status, isLate ? 'Checked in after 09:30' : '');
  }

  const record = db.prepare(`SELECT * FROM attendance WHERE employee_id = ? AND work_date = ?`).get(empId, today);
  logAudit(req.user!, 'CHECK_IN', 'ATTENDANCE', empId, `Checked in at ${hhmm} (${status}).`, req);
  res.json({ data: record });
});

router.post('/check-out', requireAuth, (req: AuthenticatedRequest, res) => {
  const empId = req.user!.employee_id;
  if (!empId) {
    res.status(400).json({ error: 'Your user account is not linked to an employee record.' });
    return;
  }

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const existing = db.prepare(`SELECT * FROM attendance WHERE employee_id = ? AND work_date = ?`).get(empId, today) as {
    id: number;
    check_in: string | null;
    check_out: string | null;
  } | undefined;

  if (!existing || !existing.check_in) {
    res.status(400).json({ error: 'You must check in before checking out.' });
    return;
  }
  if (existing.check_out) {
    res.status(409).json({ error: `Already checked out today at ${existing.check_out}.` });
    return;
  }

  const hours = computeHours(existing.check_in, hhmm);
  db.prepare(`
    UPDATE attendance SET check_out = ?, working_hours = ?, updated_at = datetime('now') WHERE id = ?
  `).run(hhmm, hours, existing.id);

  const record = db.prepare(`SELECT * FROM attendance WHERE id = ?`).get(existing.id);
  logAudit(req.user!, 'CHECK_OUT', 'ATTENDANCE', empId, `Checked out at ${hhmm} (${hours}h logged).`, req);
  res.json({ data: record });
});

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const {
    employeeId = '',
    departmentId = '',
    status = '',
    startDate = '',
    endDate = '',
    page = '1',
    limit = '25',
  } = req.query as Record<string, string>;

  const isPrivileged = req.user!.role === 'ADMIN' || req.user!.role === 'HR';
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (!isPrivileged) {
    if (!req.user!.employee_id) {
      res.json({ data: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 1 } });
      return;
    }
    where.push(`a.employee_id = ?`);
    params.push(req.user!.employee_id);
  } else {
    if (employeeId) {
      where.push(`a.employee_id = ?`);
      params.push(Number(employeeId));
    }
    if (departmentId) {
      where.push(`e.department_id = ?`);
      params.push(Number(departmentId));
    }
  }

  if (status) {
    where.push(`a.status = ?`);
    params.push(status);
  }
  if (startDate) {
    where.push(`a.work_date >= ?`);
    params.push(startDate);
  }
  if (endDate) {
    where.push(`a.work_date <= ?`);
    params.push(endDate);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 25));
  const offset = (pageNum - 1) * pageSize;

  const totalRow = db.prepare(`
    SELECT COUNT(*) AS total
    FROM attendance a
    JOIN employees e ON e.id = a.employee_id
    ${whereSql}
  `).get(...params) as { total: number };

  const rows = db.prepare(`
    SELECT a.*, e.employee_code, e.full_name, e.avatar_url, d.name AS department_name
    FROM attendance a
    JOIN employees e ON e.id = a.employee_id
    JOIN departments d ON d.id = e.department_id
    ${whereSql}
    ORDER BY a.work_date DESC, e.full_name ASC
    LIMIT ? OFFSET ?
  `).all(...params, pageSize, offset);

  res.json({
    data: rows,
    pagination: {
      page: pageNum,
      limit: pageSize,
      total: totalRow.total,
      totalPages: Math.max(1, Math.ceil(totalRow.total / pageSize)),
    },
  });
});

router.post('/mark', requireAuth, requireRole('ADMIN', 'HR'), (req: AuthenticatedRequest, res) => {
  const {
    employee_id,
    work_date,
    check_in = null,
    check_out = null,
    status = 'PRESENT',
    notes = '',
  } = req.body as Record<string, unknown>;

  if (!employee_id || !work_date) {
    res.status(400).json({ error: 'Employee and work date are required.' });
    return;
  }

  const hours = check_in && check_out ? computeHours(String(check_in), String(check_out)) : 0;

  db.prepare(`
    INSERT INTO attendance (employee_id, work_date, check_in, check_out, working_hours, status, notes, marked_by_user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(employee_id, work_date) DO UPDATE SET
      check_in = excluded.check_in,
      check_out = excluded.check_out,
      working_hours = excluded.working_hours,
      status = excluded.status,
      notes = excluded.notes,
      marked_by_user_id = excluded.marked_by_user_id,
      updated_at = datetime('now')
  `).run(
    Number(employee_id),
    String(work_date),
    check_in ? String(check_in) : null,
    check_out ? String(check_out) : null,
    hours,
    String(status),
    String(notes || ''),
    req.user!.id
  );

  const saved = db.prepare(`SELECT * FROM attendance WHERE employee_id = ? AND work_date = ?`).get(Number(employee_id), String(work_date));
  logAudit(req.user!, 'MARK_ATTENDANCE', 'ATTENDANCE', Number(employee_id), `Marked ${status} on ${work_date}.`, req);
  res.json({ data: saved });
});

router.get('/monthly-report', requireAuth, requireRole('ADMIN', 'HR'), (req, res) => {
  const now = new Date();
  const year = Number(req.query.year) || now.getFullYear();
  const month = Number(req.query.month) || now.getMonth() + 1;
  const prefix = `${year}-${String(month).padStart(2, '0')}`;

  const rows = db.prepare(`
    SELECT e.id AS employee_id, e.employee_code, e.full_name, d.name AS department_name,
           SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END) AS present_days,
           SUM(CASE WHEN a.status = 'LATE' THEN 1 ELSE 0 END) AS late_days,
           SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent_days,
           SUM(CASE WHEN a.status = 'ON_LEAVE' THEN 1 ELSE 0 END) AS leave_days,
           COALESCE(ROUND(SUM(a.working_hours), 2), 0) AS total_hours
    FROM employees e
    JOIN departments d ON d.id = e.department_id
    LEFT JOIN attendance a ON a.employee_id = e.id AND a.work_date LIKE ?
    GROUP BY e.id
    ORDER BY e.full_name ASC
  `).all(`${prefix}%`);

  res.json({ year, month, data: rows });
});

export default router;
