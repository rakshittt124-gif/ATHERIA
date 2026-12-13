import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Response } from 'express';
import { config, isProd } from '../config.js';

export type Role = 'client' | 'therapist' | 'admin';
export interface SessionUser {
  id: string;
  role: Role;
  tv: number; // token version; bumping it in the DB revokes every issued token
}

export const COOKIE_NAME = 'aeth_session';
const TTL_SECONDS = 60 * 60 * 24 * 7;

export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export function signSession(user: SessionUser) {
  return jwt.sign({ sub: user.id, role: user.role, tv: user.tv }, config.JWT_SECRET, {
    expiresIn: TTL_SECONDS,
    issuer: 'aetheria'
  });
}

export function readSession(token: string): SessionUser | null {
  try {
    const p = jwt.verify(token, config.JWT_SECRET, { issuer: 'aetheria' }) as jwt.JwtPayload;
    return { id: String(p.sub), role: p.role as Role, tv: Number(p.tv ?? 0) };
  } catch {
    return null;
  }
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: TTL_SECONDS * 1000,
    path: '/'
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}
