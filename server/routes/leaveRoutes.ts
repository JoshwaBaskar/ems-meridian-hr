import { Router } from 'express';
import { db } from '../db.ts';
import { logAudit, requireAuth, requireRole, type AuthenticatedRequest } from '../auth.ts';

const router = Router();

function calculateLeaveDays(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }
  const diffMs = end.getTime() - start.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
}

router.get('/balances', requireAuth, (req: AuthenticatedRequest, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const isPrivileged = req.user!.role === 'ADMIN' || req.user!.role === 'HR';
  const requestedEmpId = req.query.employeeId ? Number(req.query.employeeId) : req.user!.employee_id;

  if (!isPrivileged && requestedEmpId !== req.user!.employee_id) {
    res.status(403).json({ error: 'Cannot view another employee leave balance.' });
    return;
  }

  if (isPrivileged && !req.query.employeeId) {
    const allBalances = db.prepare(`
      SELECT lb.*, e.employee_code, e.full_name, d.name AS department_name
      FROM leave_balances lb
      JOIN employees e ON e.id = lb.employee_id
      JOIN departments d ON d.id = e.department_id
      WHERE lb.year = ?
      ORDER BY e.full_name ASC
    `).all(year);
    res.json({ year, data: allBalances });
    return;
  }

  if (!requestedEmpId) {
    res.json({ year, data: null });
    return;
  }

  let balance = db.prepare(`SELECT * FROM leave_balances WHERE employee_id = ? AND year = ?`).get(requestedEmpId, year);
  if (!balance) {
    db.prepare(`
      INSERT INTO leave_balances (employee_id, year, casual_total, casual_used, sick_total, sick_used, earned_total, earned_used, unpaid_used)
      VALUES (?, ?, 12, 0, 10, 0, 18, 0, 0)
    `).run(requestedEmpId, year);
    balance = db.prepare(`SELECT * FROM leave_balances WHERE employee_id = ? AND year = ?`).get(requestedEmpId, year);
  }
  res.json({ year, data: balance });
});

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const { status = '', category = '', employeeId = '' } = req.query as Record<string, string>;
  const isPrivileged = req.user!.role === 'ADMIN' || req.user!.role === 'HR';

  const where: string[] = [];
  const params: (string | number)[] = [];

  if (!isPrivileged) {
    if (!req.user!.employee_id) {
      res.json({ data: [] });
      return;
    }
    where.push(`l.employee_id = ?`);
    params.push(req.user!.employee_id);
  } else if (employeeId) {
    where.push(`l.employee_id = ?`);
    params.push(Number(employeeId));
  }

  if (status) {
    where.push(`l.status = ?`);
    params.push(status);
  }
  if (category) {
    where.push(`l.category = ?`);
    params.push(category);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db.prepare(`
    SELECT l.*, e.employee_code, e.full_name, e.avatar_url, d.name AS department_name,
           u.email AS reviewed_by_email
    FROM leaves l
    JOIN employees e ON e.id = l.employee_id
    JOIN departments d ON d.id = e.department_id
    LEFT JOIN users u ON u.id = l.reviewed_by_user_id
    ${whereSql}
    ORDER BY
      CASE l.status WHEN 'PENDING' THEN 0 ELSE 1 END,
      l.created_at DESC
  `).all(...params);

  res.json({ data: rows });
});

router.post('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const empId = req.user!.employee_id;
  if (!empId) {
    res.status(400).json({ error: 'Your user account must be linked to an employee profile to apply for leave.' });
    return;
  }

  const { category, start_date, end_date, reason } = req.body as {
    category?: string;
    start_date?: string;
    end_date?: string;
    reason?: string;
  };

  if (!category || !start_date || !end_date || !reason || !reason.trim()) {
    res.status(400).json({ error: 'Leave category, start date, end date, and reason are required.' });
    return;
  }

  const allowedCategories = ['CASUAL', 'SICK', 'EARNED', 'UNPAID'];
  if (!allowedCategories.includes(category)) {
    res.status(400).json({ error: 'Invalid leave category.' });
    return;
  }

  const totalDays = calculateLeaveDays(start_date, end_date);
  if (totalDays <= 0 || totalDays > 60) {
    res.status(400).json({ error: 'Invalid date range. End date must be on or after start date.' });
    return;
  }

  const overlap = db.prepare(`
    SELECT id FROM leaves
    WHERE employee_id = ?
      AND status IN ('PENDING', 'APPROVED')
      AND NOT (end_date < ? OR start_date > ?)
  `).get(empId, start_date, end_date);

  if (overlap) {
    res.status(409).json({ error: 'You already have a pending or approved leave overlapping these dates.' });
    return;
  }

  const year = new Date(`${start_date}T00:00:00Z`).getUTCFullYear();
  let bal = db.prepare(`SELECT * FROM leave_balances WHERE employee_id = ? AND year = ?`).get(empId, year) as Record<string, number> | undefined;
  if (!bal) {
    db.prepare(`
      INSERT INTO leave_balances (employee_id, year, casual_total, casual_used, sick_total, sick_used, earned_total, earned_used, unpaid_used)
      VALUES (?, ?, 12, 0, 10, 0, 18, 0, 0)
    `).run(empId, year);
    bal = db.prepare(`SELECT * FROM leave_balances WHERE employee_id = ? AND year = ?`).get(empId, year) as Record<string, number>;
  }

  if (category === 'CASUAL' && bal.casual_total - bal.casual_used < totalDays) {
    res.status(400).json({ error: `Insufficient Casual Leave balance (${bal.casual_total - bal.casual_used} days remaining).` });
    return;
  }
  if (category === 'SICK' && bal.sick_total - bal.sick_used < totalDays) {
    res.status(400).json({ error: `Insufficient Sick Leave balance (${bal.sick_total - bal.sick_used} days remaining).` });
    return;
  }
  if (category === 'EARNED' && bal.earned_total - bal.earned_used < totalDays) {
    res.status(400).json({ error: `Insufficient Earned Leave balance (${bal.earned_total - bal.earned_used} days remaining).` });
    return;
  }

  const resInsert = db.prepare(`
    INSERT INTO leaves (employee_id, category, start_date, end_date, total_days, reason, status)
    VALUES (?, ?, ?, ?, ?, ?, 'PENDING')
  `).run(empId, category, start_date, end_date, totalDays, reason.trim());

  const created = db.prepare(`SELECT * FROM leaves WHERE id = ?`).get(Number(resInsert.lastInsertRowid));
  logAudit(req.user!, 'APPLY_LEAVE', 'LEAVE', Number(resInsert.lastInsertRowid), `Requested ${totalDays} day(s) of ${category} leave (${start_date} to ${end_date}).`, req);
  res.status(201).json({ data: created });
});

router.patch('/:id/review', requireAuth, requireRole('ADMIN', 'HR'), (req: AuthenticatedRequest, res) => {
  const leaveId = Number(req.params.id);
  const { decision, review_notes = '' } = req.body as { decision?: 'APPROVED' | 'REJECTED'; review_notes?: string };
  if (decision !== 'APPROVED' && decision !== 'REJECTED') {
    res.status(400).json({ error: 'Decision must be APPROVED or REJECTED.' });
    return;
  }

  const tx = db.transaction(() => {
    const leave = db.prepare(`SELECT * FROM leaves WHERE id = ?`).get(leaveId) as {
      id: number;
      employee_id: number;
      category: string;
      start_date: string;
      total_days: number;
      status: string;
    } | undefined;

    if (!leave) {
      throw new Error('NOT_FOUND');
    }
    if (leave.status !== 'PENDING') {
      throw new Error('ALREADY_REVIEWED');
    }

    db.prepare(`
      UPDATE leaves
      SET status = ?, reviewed_by_user_id = ?, review_notes = ?, reviewed_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `).run(decision, req.user!.id, review_notes.trim(), leaveId);

    if (decision === 'APPROVED') {
      const year = new Date(`${leave.start_date}T00:00:00Z`).getUTCFullYear();
      db.prepare(`
        INSERT OR IGNORE INTO leave_balances (employee_id, year, casual_total, casual_used, sick_total, sick_used, earned_total, earned_used, unpaid_used)
        VALUES (?, ?, 12, 0, 10, 0, 18, 0, 0)
      `).run(leave.employee_id, year);

      const colMap: Record<string, string> = {
        CASUAL: 'casual_used',
        SICK: 'sick_used',
        EARNED: 'earned_used',
        UNPAID: 'unpaid_used',
      };
      const usedCol = colMap[leave.category];
      db.prepare(`
        UPDATE leave_balances SET ${usedCol} = ${usedCol} + ?, updated_at = datetime('now')
        WHERE employee_id = ? AND year = ?
      `).run(leave.total_days, leave.employee_id, year);
    }

    return db.prepare(`SELECT * FROM leaves WHERE id = ?`).get(leaveId);
  });

  try {
    const updated = tx();
    logAudit(req.user!, `${decision === 'APPROVED' ? 'APPROVE' : 'REJECT'}_LEAVE`, 'LEAVE', leaveId, `${decision} leave request #${leaveId}.`, req);
    res.json({ data: updated });
  } catch (err) {
    if (err instanceof Error && err.message === 'NOT_FOUND') {
      res.status(404).json({ error: 'Leave request not found.' });
      return;
    }
    if (err instanceof Error && err.message === 'ALREADY_REVIEWED') {
      res.status(409).json({ error: 'This leave request has already been processed.' });
      return;
    }
    res.status(500).json({ error: 'Failed to process leave review.' });
  }
});

router.patch('/:id/cancel', requireAuth, (req: AuthenticatedRequest, res) => {
  const leaveId = Number(req.params.id);
  const leave = db.prepare(`SELECT * FROM leaves WHERE id = ?`).get(leaveId) as { id: number; employee_id: number; status: string } | undefined;
  if (!leave) {
    res.status(404).json({ error: 'Leave request not found.' });
    return;
  }
  if (leave.employee_id !== req.user!.employee_id && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'You cannot cancel another employee leave request.' });
    return;
  }
  if (leave.status !== 'PENDING') {
    res.status(400).json({ error: 'Only pending leave requests can be cancelled.' });
    return;
  }

  db.prepare(`UPDATE leaves SET status = 'CANCELLED', updated_at = datetime('now') WHERE id = ?`).run(leaveId);
  logAudit(req.user!, 'CANCEL_LEAVE', 'LEAVE', leaveId, `Cancelled leave request #${leaveId}.`, req);
  res.json({ message: 'Leave request cancelled.' });
});

export default router;
