import type { NextFunction, Request, Response } from 'express';
import { COOKIE_NAME, readSession, type Role } from '../lib/auth.js';
import { query } from '../db/pool.js';
import { forbidden, unauthorized } from '../lib/errors.js';

export interface AuthedUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  wellnessGoal: string | null;
  tokenVersion: number;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthedUser;
    }
  }
}

export async function loadUserFromToken(token: string | undefined): Promise<AuthedUser | null> {
  if (!token) return null;
  const session = readSession(token);
  if (!session) return null;
  const { rows } = await query(
    'select id, email, full_name, role, wellness_goal, token_version from users where id = $1',
    [session.id]
  );
  const u = rows[0];
  if (!u || u.token_version !== session.tv) return null;
  return {
    id: u.id,
    email: u.email,
    fullName: u.full_name,
    role: u.role,
    wellnessGoal: u.wellness_goal,
    tokenVersion: u.token_version
  };
}

/** Attaches req.user when a valid session cookie is present; never rejects. */
export async function attachUser(req: Request, _res: Response, next: NextFunction) {
  try {
    const user = await loadUserFromToken(req.cookies?.[COOKIE_NAME]);
    if (user) req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(unauthorized());
  next();
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    next();
  };
