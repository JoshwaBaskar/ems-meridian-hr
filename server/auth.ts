import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

export type UserRole = 'ADMIN' | 'HR' | 'EMPLOYEE';

export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
  is_active: number;
  employee_id: number | null;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  return process.env.JWT_SECRET?.trim() || EPHEMERAL_JWT_SECRET;
}

export function signAccessToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: String(user.id),
      email: user.email,
      role: user.role,
      employeeId: user.employee_id,
    },
    getJwtSecret(),
    { expiresIn: '8h' }
  );
}

export function verifyAccessToken(token: string): { sub: string; email: string; role: UserRole; employeeId: number | null } {
  return jwt.verify(token, getJwtSecret()) as { sub: string; email: string; role: UserRole; employeeId: number | null };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const payload = verifyAccessToken(token);
    const user = db.prepare(`
      SELECT id, email, role, is_active, employee_id
      FROM users
      WHERE id = ?
    `).get(Number(payload.sub)) as AuthUser | undefined;

    if (!user || !user.is_active) {
      res.status(401).json({ error: 'Account is inactive or no longer exists.' });
      return;
    }

    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

export function logAudit(
  actor: AuthUser | null,
  action: string,
  entityType: string,
  entityId: string | number,
  summary: string,
  req?: Request
): void {
  try {
    const ip = req?.ip || req?.socket?.remoteAddress || '';
    db.prepare(`
      INSERT INTO audit_logs (actor_user_id, actor_email, actor_role, action, entity_type, entity_id, summary, ip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      actor?.id ?? null,
      actor?.email ?? 'anonymous',
      actor?.role ?? 'SYSTEM',
      action,
      entityType,
      String(entityId),
      summary,
      ip
    );
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}
