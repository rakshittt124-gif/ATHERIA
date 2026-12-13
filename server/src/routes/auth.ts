import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { ah } from '../middleware/http.js';
import { requireAuth } from '../middleware/auth.js';
import { query, tx } from '../db/pool.js';
import {
  clearSessionCookie,
  hashPassword,
  setSessionCookie,
  signSession,
  verifyPassword
} from '../lib/auth.js';
import { conflict, unauthorized } from '../lib/errors.js';
import { slugify } from '../lib/ids.js';
import { therapistPrivate } from '../lib/serialize.js';
import { config } from '../config.js';

export const authRouter = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.NODE_ENV === 'test' ? 1000 : 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'rate_limited', message: 'Too many attempts. Please wait a few minutes.' } }
});

const signupSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(254),
  password: z.string().min(10, 'Use at least 10 characters for your password.').max(200),
  fullName: z.string().trim().min(2, 'Tell us your name.').max(120),
  role: z.enum(['client', 'therapist']).default('client'),
  wellnessGoal: z.string().trim().max(300).optional()
});

const signinSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(200)
});

const publicUser = (u: any) => ({
  id: u.id,
  email: u.email,
  fullName: u.full_name ?? u.fullName,
  role: u.role,
  wellnessGoal: u.wellness_goal ?? u.wellnessGoal ?? null
});

async function uniqueSlug(base: string, db: any) {
  const root = slugify(base) || 'therapist';
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const { rowCount } = await db.query('select 1 from therapist_profiles where slug = $1', [candidate]);
    if (!rowCount) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

authRouter.post(
  '/signup',
  limiter,
  ah(async (req, res) => {
    const input = signupSchema.parse(req.body);
    const existing = await query('select 1 from users where lower(email) = lower($1)', [input.email]);
    if (existing.rowCount) throw conflict('An account with this email already exists. Try signing in.');
    const hash = await hashPassword(input.password);

    const user = await tx(async (db) => {
      const { rows } = await db.query(
        `insert into users(email, password_hash, full_name, role, wellness_goal)
         values ($1,$2,$3,$4,$5) returning *`,
        [input.email, hash, input.fullName, input.role, input.wellnessGoal ?? null]
      );
      const u = rows[0];
      if (input.role === 'therapist') {
        await db.query(
          `insert into therapist_profiles(user_id, slug, display_name, title, fee_paise)
           values ($1,$2,$3,'Psychotherapist',150000)`,
          [u.id, await uniqueSlug(input.fullName, db), input.fullName]
        );
      }
      return u;
    });

    setSessionCookie(res, signSession({ id: user.id, role: user.role, tv: user.token_version }));
    res.status(201).json({ user: publicUser(user) });
  })
);

authRouter.post(
  '/signin',
  limiter,
  ah(async (req, res) => {
    const input = signinSchema.parse(req.body);
    const { rows } = await query('select * from users where lower(email) = lower($1)', [input.email]);
    const u = rows[0];
    // Always run bcrypt so response time does not reveal whether the email exists.
    const ok = await verifyPassword(input.password, u?.password_hash ?? '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva');
    if (!u || !ok) throw unauthorized('That email and password do not match.');
    setSessionCookie(res, signSession({ id: u.id, role: u.role, tv: u.token_version }));
    res.json({ user: publicUser(u) });
  })
);

authRouter.post('/signout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

/** Revoke every session for this account (all devices). */
authRouter.post(
  '/signout-all',
  requireAuth,
  ah(async (req, res) => {
    await query('update users set token_version = token_version + 1 where id = $1', [req.user!.id]);
    clearSessionCookie(res);
    res.json({ ok: true });
  })
);

authRouter.get(
  '/me',
  ah(async (req, res) => {
    if (!req.user) return res.json({ user: null });
    let therapistProfile = null;
    if (req.user.role === 'therapist') {
      const { rows } = await query('select * from therapist_profiles where user_id = $1', [req.user.id]);
      therapistProfile = rows[0] ? therapistPrivate(rows[0]) : null;
    }
    res.json({ user: publicUser(req.user), therapistProfile });
  })
);

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  wellnessGoal: z.string().trim().max(300).nullable().optional()
});

authRouter.patch(
  '/me',
  requireAuth,
  ah(async (req, res) => {
    const input = profileSchema.parse(req.body);
    const { rows } = await query(
      `update users set full_name = coalesce($2, full_name),
         wellness_goal = case when $3::boolean then $4 else wellness_goal end
       where id = $1 returning *`,
      [req.user!.id, input.fullName ?? null, input.wellnessGoal !== undefined, input.wellnessGoal ?? null]
    );
    res.json({ user: publicUser(rows[0]) });
  })
);
