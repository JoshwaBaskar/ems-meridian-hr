import { Router } from 'express';
import { db } from '../db.ts';
import { requireAuth, type AuthenticatedRequest } from '../auth.ts';

const router = Router();

router.get('/summary', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const today = new Date().toISOString().slice(0, 10);

  if (user.role === 'EMPLOYEE' && user.employee_id) {
    const empId = user.employee_id;
    const monthPrefix = today.slice(0, 7);
    const currentYear = new Date().getFullYear();

    const todayAttendance = db.prepare(`
      SELECT * FROM attendance WHERE employee_id = ? AND work_date = ?
    `).get(empId, today) ?? null;

    const monthStats = db.prepare(`
      SELECT
        COUNT(*) AS totalLoggedDays,
        SUM(CASE WHEN status IN ('PRESENT', 'LATE') THEN 1 ELSE 0 END) AS presentDays,
        SUM(CASE WHEN status = 'LATE' THEN 1 ELSE 0 END) AS lateDays,
        COALESCE(ROUND(SUM(working_hours), 2), 0) AS totalHours
      FROM attendance
      WHERE employee_id = ? AND work_date LIKE ?
    `).get(empId, `${monthPrefix}%`) as {
      totalLoggedDays: number;
      presentDays: number;
      lateDays: number;
      totalHours: number;
    };

    const leaveBalance = db.prepare(`
      SELECT * FROM leave_balances WHERE employee_id = ? AND year = ?
    `).get(empId, currentYear) ?? null;

    const recentLeaves = db.prepare(`
      SELECT * FROM leaves WHERE employee_id = ? ORDER BY created_at DESC LIMIT 5
    `).all(empId);

    const latestPayroll = db.prepare(`
      SELECT * FROM payroll WHERE employee_id = ? ORDER BY pay_year DESC, pay_month DESC LIMIT 1
    `).get(empId) ?? null;

    const recentAttendance = db.prepare(`
      SELECT * FROM attendance WHERE employee_id = ? ORDER BY work_date DESC LIMIT 7
    `).all(empId);

    res.json({
      scope: 'EMPLOYEE',
      todayAttendance,
      monthStats,
      leaveBalance,
      recentLeaves,
      latestPayroll,
      recentAttendance,
    });
    return;
  }

  const totalEmployees = (db.prepare(`SELECT COUNT(*) AS c FROM employees`).get() as { c: number }).c;
  const activeEmployees = (db.prepare(`SELECT COUNT(*) AS c FROM employees WHERE status = 'ACTIVE'`).get() as { c: number }).c;
  const departmentCount = (db.prepare(`SELECT COUNT(*) AS c FROM departments`).get() as { c: number }).c;
  const pendingLeaves = (db.prepare(`SELECT COUNT(*) AS c FROM leaves WHERE status = 'PENDING'`).get() as { c: number }).c;

  const todayStats = db.prepare(`
    SELECT
      SUM(CASE WHEN status IN ('PRESENT', 'LATE') THEN 1 ELSE 0 END) AS presentToday,
      SUM(CASE WHEN status = 'LATE' THEN 1 ELSE 0 END) AS lateToday,
      SUM(CASE WHEN status = 'ABSENT' THEN 1 ELSE 0 END) AS absentToday,
      SUM(CASE WHEN status = 'ON_LEAVE' THEN 1 ELSE 0 END) AS onLeaveToday
    FROM attendance
    WHERE work_date = ?
  `).get(today) as {
    presentToday: number | null;
    lateToday: number | null;
    absentToday: number | null;
    onLeaveToday: number | null;
  };

  const presentToday = todayStats.presentToday ?? 0;
  const absentToday = todayStats.absentToday ?? 0;
  const lateToday = todayStats.lateToday ?? 0;
  const onLeaveToday = todayStats.onLeaveToday ?? 0;
  const attendancePercentage = activeEmployees > 0
    ? Math.round((presentToday / activeEmployees) * 1000) / 10
    : 0;

  const recentAdditions = db.prepare(`
    SELECT e.id, e.employee_code, e.full_name, e.email, e.joining_date, e.status, e.avatar_url,
           d.name AS department_name, g.title AS designation_title
    FROM employees e
    JOIN departments d ON d.id = e.department_id
    JOIN designations g ON g.id = e.designation_id
    ORDER BY e.joining_date DESC, e.id DESC
    LIMIT 5
  `).all();

  const departmentDistribution = db.prepare(`
    SELECT d.id, d.code, d.name, d.budget,
           COUNT(e.id) AS headcount,
           SUM(CASE WHEN e.status = 'ACTIVE' THEN 1 ELSE 0 END) AS activeCount
    FROM departments d
    LEFT JOIN employees e ON e.department_id = d.id
    GROUP BY d.id
    ORDER BY headcount DESC
  `).all();

  const monthlyHiring = db.prepare(`
    SELECT substr(joining_date, 1, 7) AS month, COUNT(*) AS hires
    FROM employees
    GROUP BY substr(joining_date, 1, 7)
    ORDER BY month ASC
    LIMIT 12
  `).all();

  const attendanceTrend = db.prepare(`
    SELECT work_date AS date,
           SUM(CASE WHEN status = 'PRESENT' THEN 1 ELSE 0 END) AS present,
           SUM(CASE WHEN status = 'LATE' THEN 1 ELSE 0 END) AS late,
           SUM(CASE WHEN status IN ('ABSENT', 'ON_LEAVE') THEN 1 ELSE 0 END) AS away
    FROM attendance
    GROUP BY work_date
    ORDER BY work_date DESC
    LIMIT 10
  `).all().reverse();

  const recentAuditLogs = db.prepare(`
    SELECT id, actor_email, actor_role, action, entity_type, summary, created_at
    FROM audit_logs
    ORDER BY id DESC
    LIMIT 6
  `).all();

  res.json({
    scope: 'ORG',
    metrics: {
      totalEmployees,
      activeEmployees,
      departmentCount,
      presentToday,
      lateToday,
      absentToday,
      onLeaveToday,
      pendingLeaves,
      attendancePercentage,
    },
    recentAdditions,
    departmentDistribution,
    monthlyHiring,
    attendanceTrend,
    recentAuditLogs,
  });
});

export default router;
