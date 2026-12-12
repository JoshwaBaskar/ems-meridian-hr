import bcrypt from 'bcryptjs';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { Router } from 'express';
import { db, UPLOADS_DIR } from '../db.ts';
import { logAudit, requireAuth, requireRole, type AuthenticatedRequest } from '../auth.ts';

const router = Router();

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = ALLOWED_MIME[file.mimetype] || '.jpg';
    const safeId = String(req.params.id || 'emp').replace(/[^a-zA-Z0-9_-]/g, '');
    cb(null, `avatar_${safeId}_${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME[file.mimetype]) {
      cb(new Error('Only JPG, PNG, and WEBP images under 2MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function generateEmployeeCode(): string {
  const year = new Date().getFullYear();
  const row = db.prepare(`SELECT COUNT(*) AS c FROM employees`).get() as { c: number };
  let seq = row.c + 1;
  while (true) {
    const candidate = `EMP-${year}-${String(seq).padStart(4, '0')}`;
    const exists = db.prepare(`SELECT 1 FROM employees WHERE employee_code = ?`).get(candidate);
    if (!exists) return candidate;
    seq += 1;
  }
}

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const {
    search = '',
    departmentId = '',
    designationId = '',
    status = '',
    sortBy = 'employee_code',
    sortDir = 'asc',
    page = '1',
    limit = '10',
  } = req.query as Record<string, string>;

  const isPrivileged = req.user!.role === 'ADMIN' || req.user!.role === 'HR';
  const whereClauses: string[] = [];
  const params: (string | number)[] = [];

  if (search.trim()) {
    const q = `%${search.trim()}%`;
    whereClauses.push(`(e.full_name LIKE ? OR e.employee_code LIKE ? OR e.email LIKE ?)`);
    params.push(q, q, q);
  }
  if (departmentId) {
    whereClauses.push(`e.department_id = ?`);
    params.push(Number(departmentId));
  }
  if (designationId) {
    whereClauses.push(`e.designation_id = ?`);
    params.push(Number(designationId));
  }
  if (status) {
    whereClauses.push(`e.status = ?`);
    params.push(status);
  }

  const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const allowedSortCols: Record<string, string> = {
    employee_code: 'e.employee_code',
    full_name: 'e.full_name',
    joining_date: 'e.joining_date',
    base_salary: isPrivileged ? 'e.base_salary' : 'e.full_name',
    status: 'e.status',
    department: 'd.name',
  };
  const orderCol = allowedSortCols[sortBy] || 'e.employee_code';
  const orderDirection = sortDir.toLowerCase() === 'desc' ? 'DESC' : 'ASC';

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));
  const offset = (pageNum - 1) * pageSize;

  const totalRow = db.prepare(`
    SELECT COUNT(*) AS total
    FROM employees e
    JOIN departments d ON d.id = e.department_id
    ${whereSql}
  `).get(...params) as { total: number };

  const rows = db.prepare(`
    SELECT e.id, e.employee_code, e.full_name, e.email,
           ${isPrivileged ? 'e.phone, e.address, e.date_of_birth, e.base_salary,' : ''}
           e.gender, e.department_id, e.designation_id, e.joining_date,
           e.employment_type, e.reporting_manager_id, e.status, e.avatar_url,
           d.name AS department_name, g.title AS designation_title,
           m.full_name AS manager_name
    FROM employees e
    JOIN departments d ON d.id = e.department_id
    JOIN designations g ON g.id = e.designation_id
    LEFT JOIN employees m ON m.id = e.reporting_manager_id
    ${whereSql}
    ORDER BY ${orderCol} ${orderDirection}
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

router.get('/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const empId = Number(req.params.id);
  const isPrivileged = req.user!.role === 'ADMIN' || req.user!.role === 'HR';
  const isSelf = req.user!.employee_id === empId;

  const row = db.prepare(`
    SELECT e.id, e.employee_code, e.full_name, e.email,
           ${isPrivileged || isSelf ? 'e.phone, e.address, e.date_of_birth, e.base_salary,' : ''}
           e.gender, e.department_id, e.designation_id, e.joining_date,
           e.employment_type, e.reporting_manager_id, e.status, e.avatar_url,
           e.created_at, e.updated_at,
           d.name AS department_name, g.title AS designation_title,
           m.full_name AS manager_name
    FROM employees e
    JOIN departments d ON d.id = e.department_id
    JOIN designations g ON g.id = e.designation_id
    LEFT JOIN employees m ON m.id = e.reporting_manager_id
    WHERE e.id = ?
  `).get(empId);

  if (!row) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  res.json({ data: row });
});

router.post('/', requireAuth, requireRole('ADMIN', 'HR'), (req: AuthenticatedRequest, res) => {
  const {
    employee_code,
    full_name,
    email,
    phone = '',
    address = '',
    date_of_birth = '',
    gender = 'Prefer not to say',
    department_id,
    designation_id,
    joining_date,
    employment_type = 'FULL_TIME',
    base_salary = 0,
    reporting_manager_id = null,
    status = 'ACTIVE',
    createUserAccount = false,
    userRole = 'EMPLOYEE',
    initialPassword = '',
  } = req.body as Record<string, unknown>;

  if (!full_name || !email || !department_id || !designation_id || !joining_date) {
    res.status(400).json({ error: 'Full name, email, department, designation, and joining date are required.' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const duplicateEmail = db.prepare(`SELECT id FROM employees WHERE lower(email) = ?`).get(normalizedEmail);
  if (duplicateEmail) {
    res.status(409).json({ error: 'An employee with this email already exists.' });
    return;
  }

  if (createUserAccount && (!initialPassword || String(initialPassword).trim().length < 8)) {
    res.status(400).json({ error: 'Initial login password must be at least 8 characters when creating a user account.' });
    return;
  }

  const assignedCode = typeof employee_code === 'string' && employee_code.trim()
    ? employee_code.trim().toUpperCase()
    : generateEmployeeCode();

  const tx = db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO employees (
        employee_code, full_name, email, phone, address, date_of_birth, gender,
        department_id, designation_id, joining_date, employment_type, base_salary,
        reporting_manager_id, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      assignedCode,
      String(full_name).trim(),
      normalizedEmail,
      String(phone || '').trim(),
      String(address || '').trim(),
      String(date_of_birth || '').trim(),
      String(gender || 'Prefer not to say').trim(),
      Number(department_id),
      Number(designation_id),
      String(joining_date),
      String(employment_type || 'FULL_TIME'),
      Number(base_salary) || 0,
      reporting_manager_id ? Number(reporting_manager_id) : null,
      String(status || 'ACTIVE')
    );

    const newEmpId = Number(result.lastInsertRowid);
    const currentYear = new Date().getFullYear();

    db.prepare(`
      INSERT INTO leave_balances (employee_id, year, casual_total, casual_used, sick_total, sick_used, earned_total, earned_used, unpaid_used)
      VALUES (?, ?, 12, 0, 10, 0, 18, 0, 0)
    `).run(newEmpId, currentYear);

    if (createUserAccount) {
      const allowedRole = req.user!.role === 'ADMIN' ? String(userRole || 'EMPLOYEE') : 'EMPLOYEE';
      const passHash = bcrypt.hashSync(String(initialPassword).trim(), 10);
      db.prepare(`
        INSERT INTO users (email, password_hash, role, is_active, employee_id)
        VALUES (?, ?, ?, 1, ?)
      `).run(normalizedEmail, passHash, allowedRole, newEmpId);
    }

    return db.prepare(`SELECT * FROM employees WHERE id = ?`).get(newEmpId);
  });

  try {
    const created = tx() as { id: number; full_name: string; employee_code: string };
    logAudit(req.user!, 'CREATE_EMPLOYEE', 'EMPLOYEE', created.id, `Created employee ${created.full_name} (${created.employee_code}).`, req);
    res.status(201).json({ data: created });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create employee.' });
  }
});

router.put('/:id', requireAuth, requireRole('ADMIN', 'HR'), (req: AuthenticatedRequest, res) => {
  const empId = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM employees WHERE id = ?`).get(empId) as { id: number; full_name: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  const {
    full_name,
    email,
    phone,
    address,
    date_of_birth,
    gender,
    department_id,
    designation_id,
    joining_date,
    employment_type,
    base_salary,
    reporting_manager_id,
    status,
  } = req.body as Record<string, unknown>;

  if (!full_name || !email || !department_id || !designation_id || !joining_date) {
    res.status(400).json({ error: 'Full name, email, department, designation, and joining date are required.' });
    return;
  }

  try {
    db.prepare(`
      UPDATE employees
      SET full_name = ?, email = ?, phone = ?, address = ?, date_of_birth = ?, gender = ?,
          department_id = ?, designation_id = ?, joining_date = ?, employment_type = ?,
          base_salary = ?, reporting_manager_id = ?, status = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      String(full_name).trim(),
      String(email).trim().toLowerCase(),
      String(phone ?? '').trim(),
      String(address ?? '').trim(),
      String(date_of_birth ?? '').trim(),
      String(gender ?? 'Prefer not to say').trim(),
      Number(department_id),
      Number(designation_id),
      String(joining_date),
      String(employment_type ?? 'FULL_TIME'),
      Number(base_salary) || 0,
      reporting_manager_id ? Number(reporting_manager_id) : null,
      String(status ?? 'ACTIVE'),
      empId
    );

    const updated = db.prepare(`SELECT * FROM employees WHERE id = ?`).get(empId);
    logAudit(req.user!, 'UPDATE_EMPLOYEE', 'EMPLOYEE', empId, `Updated employee record for ${String(full_name).trim()}.`, req);
    res.json({ data: updated });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update employee.' });
  }
});

router.delete('/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
  const empId = Number(req.params.id);
  if (req.user!.employee_id === empId) {
    res.status(400).json({ error: 'You cannot delete your own active administrator profile.' });
    return;
  }

  const existing = db.prepare(`SELECT id, full_name, employee_code FROM employees WHERE id = ?`).get(empId) as {
    id: number;
    full_name: string;
    employee_code: string;
  } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Employee not found.' });
    return;
  }

  db.transaction(() => {
    db.prepare(`UPDATE departments SET manager_employee_id = NULL WHERE manager_employee_id = ?`).run(empId);
    db.prepare(`DELETE FROM users WHERE employee_id = ?`).run(empId);
    db.prepare(`DELETE FROM employees WHERE id = ?`).run(empId);
  })();

  logAudit(req.user!, 'DELETE_EMPLOYEE', 'EMPLOYEE', empId, `Deleted employee ${existing.full_name} (${existing.employee_code}).`, req);
  res.json({ message: 'Employee deleted successfully.' });
});

router.post('/:id/avatar', requireAuth, (req: AuthenticatedRequest, res) => {
  const empId = Number(req.params.id);
  const isPrivileged = req.user!.role === 'ADMIN' || req.user!.role === 'HR';
  const isSelf = req.user!.employee_id === empId;
  if (!isPrivileged && !isSelf) {
    res.status(403).json({ error: 'You do not have permission to upload an avatar for this employee.' });
    return;
  }

  upload.single('avatar')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Image upload failed.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No image file provided.' });
      return;
    }

    const resolvedFile = path.resolve(UPLOADS_DIR, req.file.filename);
    if (!resolvedFile.startsWith(UPLOADS_DIR + path.sep)) {
      fs.unlinkSync(resolvedFile);
      res.status(400).json({ error: 'Invalid upload file path.' });
      return;
    }

    const publicUrl = `/uploads/${req.file.filename}`;
    db.prepare(`UPDATE employees SET avatar_url = ?, updated_at = datetime('now') WHERE id = ?`).run(publicUrl, empId);
    logAudit(req.user!, 'UPLOAD_AVATAR', 'EMPLOYEE', empId, `Updated profile portrait for employee #${empId}.`, req);
    res.json({ avatar_url: publicUrl });
  });
});

export default router;
