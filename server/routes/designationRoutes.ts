import { Router } from 'express';
import { db } from '../db.ts';
import { logAudit, requireAuth, requireRole, type AuthenticatedRequest } from '../auth.ts';

const router = Router();

router.get('/', requireAuth, (req, res) => {
  const { departmentId = '' } = req.query as Record<string, string>;
  const where = departmentId ? `WHERE g.department_id = ?` : '';
  const params = departmentId ? [Number(departmentId)] : [];

  const rows = db.prepare(`
    SELECT g.*, d.name AS department_name,
           COUNT(e.id) AS employee_count
    FROM designations g
    JOIN departments d ON d.id = g.department_id
    LEFT JOIN employees e ON e.designation_id = g.id
    ${where}
    GROUP BY g.id
    ORDER BY d.name ASC, g.title ASC
  `).all(...params);

  res.json({ data: rows });
});

router.post('/', requireAuth, requireRole('ADMIN', 'HR'), (req: AuthenticatedRequest, res) => {
  const { title, department_id, level = 'Mid-Level', min_salary = 0, max_salary = 0 } = req.body as Record<string, unknown>;
  if (!title || !department_id) {
    res.status(400).json({ error: 'Designation title and department are required.' });
    return;
  }

  try {
    const result = db.prepare(`
      INSERT INTO designations (title, department_id, level, min_salary, max_salary)
      VALUES (?, ?, ?, ?, ?)
    `).run(String(title).trim(), Number(department_id), String(level || 'Mid-Level'), Number(min_salary) || 0, Number(max_salary) || 0);

    const created = db.prepare(`SELECT * FROM designations WHERE id = ?`).get(Number(result.lastInsertRowid));
    logAudit(req.user!, 'CREATE_DESIGNATION', 'DESIGNATION', Number(result.lastInsertRowid), `Created designation ${String(title).trim()}.`, req);
    res.status(201).json({ data: created });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Designation already exists in this department.' });
  }
});

router.put('/:id', requireAuth, requireRole('ADMIN', 'HR'), (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { title, department_id, level = 'Mid-Level', min_salary = 0, max_salary = 0 } = req.body as Record<string, unknown>;
  if (!title || !department_id) {
    res.status(400).json({ error: 'Designation title and department are required.' });
    return;
  }

  db.prepare(`
    UPDATE designations
    SET title = ?, department_id = ?, level = ?, min_salary = ?, max_salary = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(String(title).trim(), Number(department_id), String(level), Number(min_salary) || 0, Number(max_salary) || 0, id);

  const updated = db.prepare(`SELECT * FROM designations WHERE id = ?`).get(id);
  if (!updated) {
    res.status(404).json({ error: 'Designation not found.' });
    return;
  }
  logAudit(req.user!, 'UPDATE_DESIGNATION', 'DESIGNATION', id, `Updated designation ${String(title).trim()}.`, req);
  res.json({ data: updated });
});

router.delete('/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const assigned = (db.prepare(`SELECT COUNT(*) AS c FROM employees WHERE designation_id = ?`).get(id) as { c: number }).c;
  if (assigned > 0) {
    res.status(400).json({ error: `Cannot delete designation assigned to ${assigned} employee(s).` });
    return;
  }
  db.prepare(`DELETE FROM designations WHERE id = ?`).run(id);
  logAudit(req.user!, 'DELETE_DESIGNATION', 'DESIGNATION', id, `Deleted designation #${id}.`, req);
  res.json({ message: 'Designation deleted.' });
});

export default router;
