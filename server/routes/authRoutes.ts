import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router } from 'express';
import { db } from '../db.ts';
import { logAudit, requireAuth, signAccessToken, type AuthenticatedRequest, type AuthUser } from '../auth.ts';

const router = Router();

function getUserPayload(user: AuthUser) {
  let employee = null;
  if (user.employee_id) {
    employee = db.prepare(`
      SELECT e.id, e.employee_code, e.full_name, e.email, e.phone, e.address,
             e.date_of_birth, e.gender, e.department_id, e.designation_id,
             e.joining_date, e.employment_type, e.status, e.avatar_url,
             d.name AS department_name, g.title AS designation_title
      FROM employees e
      LEFT JOIN departments d ON d.id = e.department_id
      LEFT JOIN designations g ON g.id = e.designation_id
      WHERE e.id = ?
    `).get(user.employee_id) ?? null;
  }

  return {
    id: user.id,
    email: user.email,
    role: user.role,
    isActive: Boolean(user.is_active),
    employeeId: user.employee_id,
    employee,
  };
}

router.get('/setup-status', (_req, res) => {
  const adminExists = Boolean(
    db.prepare(`SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1`).get()
  );
  const envOverrideActive = Boolean(process.env.ADMIN_INITIAL_PASSWORD?.trim());
  res.json({ initialized: adminExists, envOverrideActive });
});

router.post('/bootstrap', (req, res) => {
  const adminExists = Boolean(
    db.prepare(`SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1`).get()
  );
  if (adminExists) {
    res.status(409).json({ error: 'System administrator has already been initialized.' });
    return;
  }

  const { adminPassword, includeDemoRoles } = req.body as {
    adminPassword?: string;
    includeDemoRoles?: boolean;
  };

  if (!adminPassword || typeof adminPassword !== 'string' || adminPassword.trim().length < 8) {
    res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
    return;
  }

  const tx = db.transaction(() => {
    const stillMissing = !db.prepare(`SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1`).get();
    if (!stillMissing) {
      throw new Error('ALREADY_INITIALIZED');
    }

    const passwordHash = bcrypt.hashSync(adminPassword.trim(), 10);
    const adminEmp = db.prepare(`SELECT id FROM employees WHERE email = 'admin@meridianhr.io' LIMIT 1`).get() as { id: number } | undefined;

    const adminRes = db.prepare(`
      INSERT INTO users (email, password_hash, role, is_active, employee_id)
      VALUES ('admin@meridianhr.io', ?, 'ADMIN', 1, ?)
    `).run(passwordHash, adminEmp?.id ?? null);

    if (includeDemoRoles !== false) {
      const hrEmp = db.prepare(`SELECT id FROM employees WHERE email = 'hr@meridianhr.io' LIMIT 1`).get() as { id: number } | undefined;
      const empEmp = db.prepare(`SELECT id FROM employees WHERE email = 'employee@meridianhr.io' LIMIT 1`).get() as { id: number } | undefined;

      if (hrEmp) {
        db.prepare(`
          INSERT OR IGNORE INTO users (email, password_hash, role, is_active, employee_id)
          VALUES ('hr@meridianhr.io', ?, 'HR', 1, ?)
        `).run(passwordHash, hrEmp.id);
      }
      if (empEmp) {
        db.prepare(`
          INSERT OR IGNORE INTO users (email, password_hash, role, is_active, employee_id)
          VALUES ('employee@meridianhr.io', ?, 'EMPLOYEE', 1, ?)
        `).run(passwordHash, empEmp.id);
      }
    }

    const createdAdmin = db.prepare(`
      SELECT id, email, role, is_active, employee_id FROM users WHERE id = ?
    `).get(Number(adminRes.lastInsertRowid)) as AuthUser;

    return createdAdmin;
  });

  try {
    const createdAdmin = tx();
    const token = signAccessToken(createdAdmin);
    logAudit(createdAdmin, 'BOOTSTRAP_ADMIN', 'USER', createdAdmin.id, 'Initialized system administrator and workspace accounts.', req);
    res.status(201).json({
      token,
      user: getUserPayload(createdAdmin),
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'ALREADY_INITIALIZED') {
      res.status(409).json({ error: 'System administrator has already been initialized.' });
      return;
    }
    res.status(500).json({ error: 'Failed to initialize administrator account.' });
  }
});

router.post('/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = db.prepare(`
    SELECT id, email, password_hash, role, is_active, employee_id
    FROM users
    WHERE lower(email) = ?
  `).get(normalizedEmail) as (AuthUser & { password_hash: string }) | undefined;

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (!user.is_active) {
    res.status(403).json({ error: 'Your user account has been deactivated. Contact your administrator.' });
    return;
  }

  db.prepare(`UPDATE users SET last_login_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`).run(user.id);

  const safeUser: AuthUser = {
    id: user.id,
    email: user.email,
    role: user.role,
    is_active: user.is_active,
    employee_id: user.employee_id,
  };

  const token = signAccessToken(safeUser);
  logAudit(safeUser, 'LOGIN', 'USER', safeUser.id, `Signed in (${safeUser.role})`, req);

  res.json({
    token,
    user: getUserPayload(safeUser),
  });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  res.json({ user: getUserPayload(req.user) });
});

router.post('/forgot-password', (req, res) => {
  const { email } = req.body as { email?: string };
  if (!email || typeof email !== 'string') {
    res.status(400).json({ error: 'Valid email address is required.' });
    return;
  }

  const user = db.prepare(`SELECT id, email, role, is_active, employee_id FROM users WHERE lower(email) = ?`).get(
    email.trim().toLowerCase()
  ) as AuthUser | undefined;

  if (!user) {
    // Return uniform response so user enumeration is not leaked, without generating a token
    res.json({
      message: 'If an account matches that email, a password reset code has been issued.',
    });
    return;
  }

  const rawToken = crypto.randomBytes(16).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  db.prepare(`
    INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
    VALUES (?, ?, ?)
  `).run(user.id, tokenHash, expiresAt);

  logAudit(user, 'REQUEST_PASSWORD_RESET', 'USER', user.id, 'Requested password reset token.', req);

  res.json({
    message: 'Password reset token generated (valid for 15 minutes).',
    resetToken: process.env.NODE_ENV === 'production' ? undefined : rawToken,
    expiresAt,
  });
});

router.post('/reset-password', (req, res) => {
  const { token, newPassword } = req.body as { token?: string; newPassword?: string };
  if (!token || !newPassword || typeof token !== 'string' || typeof newPassword !== 'string') {
    res.status(400).json({ error: 'Reset token and new password are required.' });
    return;
  }
  if (newPassword.trim().length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters.' });
    return;
  }

  const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
  const record = db.prepare(`
    SELECT prt.id, prt.user_id, prt.expires_at, prt.used_at, u.email, u.role, u.is_active, u.employee_id
    FROM password_reset_tokens prt
    JOIN users u ON u.id = prt.user_id
    WHERE prt.token_hash = ?
    ORDER BY prt.id DESC LIMIT 1
  `).get(tokenHash) as (AuthUser & { id: number; user_id: number; expires_at: string; used_at: string | null }) | undefined;

  if (!record || record.used_at || new Date(record.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'Invalid or expired reset token.' });
    return;
  }

  const newHash = bcrypt.hashSync(newPassword.trim(), 10);
  db.transaction(() => {
    db.prepare(`UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = datetime('now') WHERE id = ?`).run(
      newHash,
      record.user_id
    );
    db.prepare(`UPDATE password_reset_tokens SET used_at = datetime('now') WHERE id = ?`).run(record.id);
  })();

  logAudit(
    { id: record.user_id, email: record.email, role: record.role, is_active: record.is_active, employee_id: record.employee_id },
    'RESET_PASSWORD',
    'USER',
    record.user_id,
    'Completed password reset via token.',
    req
  );

  res.json({ message: 'Password updated successfully. You may now sign in.' });
});

router.post('/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };
  if (!currentPassword || !newPassword || newPassword.trim().length < 8) {
    res.status(400).json({ error: 'Current password and a new password (min 8 characters) are required.' });
    return;
  }

  const user = db.prepare(`SELECT id, password_hash FROM users WHERE id = ?`).get(req.user!.id) as {
    id: number;
    password_hash: string;
  };
  if (!bcrypt.compareSync(currentPassword, user.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }

  const newHash = bcrypt.hashSync(newPassword.trim(), 10);
  db.prepare(`UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = datetime('now') WHERE id = ?`).run(
    newHash,
    req.user!.id
  );
  logAudit(req.user!, 'CHANGE_PASSWORD', 'USER', req.user!.id, 'Changed account password.', req);
  res.json({ message: 'Password updated successfully.' });
});

export default router;
