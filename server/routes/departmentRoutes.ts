import { Router } from 'express';
import { db } from '../db.ts';
import { logAudit, requireAuth, requireRole, type AuthenticatedRequest } from '../auth.ts';

const router = Router();

router.get('/', requireAuth, (_req, res) => {
  const rows = db.prepare(`
    SELECT d.id, d.code, d.name, d.description, d.manager_employee_id, d.budget,
           d.created_at, d.updated_at,
           m.full_name AS manager_name, m.avatar_url AS manager_avatar,
           COUNT(DISTINCT e.id) AS employee_count,
           SUM(CASE WHEN e.status = 'ACTIVE' THEN 1 ELSE 0 END) AS active_count
    FROM departments d
    LEFT JOIN employees m ON m.id = d.manager_employee_id
    LEFT JOIN employees e ON e.department_id = d.id
    GROUP BY d.id
    ORDER BY d.name ASC
  `).all();

  res.json({ data: rows });
});

router.get('/:id', requireAuth, (req, res) => {
  const deptId = Number(req.params.id);
  const dept = db.prepare(`
    SELECT d.*, m.full_name AS manager_name, m.email AS manager_email
    FROM departments d
    LEFT JOIN employees m ON m.id = d.manager_employee_id
    WHERE d.id = ?
  `).get(deptId);

  if (!dept) {
    res.status(404).json({ error: 'Department not found.' });
    return;
  }

  const employees = db.prepare(`
    SELECT e.id, e.employee_code, e.full_name, e.email, e.status, e.employment_type,
           e.joining_date, e.avatar_url, g.title AS designation_title
    FROM employees e
    JOIN designations g ON g.id = e.designation_id
    WHERE e.department_id = ?
    ORDER BY e.full_name ASC
  `).all(deptId);

  const designations = db.prepare(`
    SELECT * FROM designations WHERE department_id = ? ORDER BY title ASC
  `).all(deptId);

  res.json({ data: { ...dept, employees, designations } });
});

router.post('/', requireAuth, requireRole('ADMIN', 'HR'), (req: AuthenticatedRequest, res) => {
  const { code, name, description = '', manager_employee_id = null, budget = 0 } = req.body as Record<string, unknown>;
  if (!code || !name) {
    res.status(400).json({ error: 'Department code and name are required.' });
    return;
  }

  try {
    const result = db.prepare(`
      INSERT INTO departments (code, name, description, manager_employee_id, budget)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      String(code).trim().toUpperCase(),
      String(name).trim(),
      String(description || '').trim(),
      manager_employee_id ? Number(manager_employee_id) : null,
      Number(budget) || 0
    );

    const created = db.prepare(`SELECT * FROM departments WHERE id = ?`).get(Number(result.lastInsertRowid));
    logAudit(req.user!, 'CREATE_DEPARTMENT', 'DEPARTMENT', Number(result.lastInsertRowid), `Created department ${String(name).trim()}.`, req);
    res.status(201).json({ data: created });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Department code or name already exists.' });
  }
});

router.put('/:id', requireAuth, requireRole('ADMIN', 'HR'), (req: AuthenticatedRequest, res) => {
  const deptId = Number(req.params.id);
  const { code, name, description = '', manager_employee_id = null, budget = 0 } = req.body as Record<string, unknown>;
  if (!code || !name) {
    res.status(400).json({ error: 'Department code and name are required.' });
    return;
  }

  const existing = db.prepare(`SELECT id FROM departments WHERE id = ?`).get(deptId);
  if (!existing) {
    res.status(404).json({ error: 'Department not found.' });
    return;
  }

  try {
    db.prepare(`
      UPDATE departments
      SET code = ?, name = ?, description = ?, manager_employee_id = ?, budget = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      String(code).trim().toUpperCase(),
      String(name).trim(),
      String(description || '').trim(),
      manager_employee_id ? Number(manager_employee_id) : null,
      Number(budget) || 0,
      deptId
    );
    const updated = db.prepare(`SELECT * FROM departments WHERE id = ?`).get(deptId);
    logAudit(req.user!, 'UPDATE_DEPARTMENT', 'DEPARTMENT', deptId, `Updated department ${String(name).trim()}.`, req);
    res.json({ data: updated });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Unable to update department.' });
  }
});

router.delete('/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
  const deptId = Number(req.params.id);
  const assigned = (db.prepare(`SELECT COUNT(*) AS c FROM employees WHERE department_id = ?`).get(deptId) as { c: number }).c;
  if (assigned > 0) {
    res.status(400).json({ error: `Cannot delete department with ${assigned} assigned employees. Reassign employees first.` });
    return;
  }

  const dept = db.prepare(`SELECT name FROM departments WHERE id = ?`).get(deptId) as { name: string } | undefined;
  if (!dept) {
    res.status(404).json({ error: 'Department not found.' });
    return;
  }

  db.prepare(`DELETE FROM departments WHERE id = ?`).run(deptId);
  logAudit(req.user!, 'DELETE_DEPARTMENT', 'DEPARTMENT', deptId, `Deleted department ${dept.name}.`, req);
  res.json({ message: 'Department deleted successfully.' });
});

export default router;
