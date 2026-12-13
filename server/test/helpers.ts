import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';
import { hashPassword } from '../src/lib/auth.js';

export const app = createApp();

export async function resetDb() {
  await pool.query('drop schema public cascade; create schema public;');
  await migrate(() => {});
}

let n = 0;
/** Sign up a user through the API and return a cookie-carrying agent. */
export async function signup(role: 'client' | 'therapist' = 'client', name = `User ${++n}`) {
  const agent = request.agent(app);
  const email = `u${Date.now()}_${++n}@test.local`;
  const res = await agent.post('/api/auth/signup').send({ email, password: 'correct-horse-battery', fullName: name, role });
  if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, user: res.body.user as { id: string; email: string }, email };
}

export async function makeAdmin() {
  const email = `admin${++n}@test.local`;
  await pool.query(`insert into users(email, password_hash, full_name, role) values ($1,$2,'Admin','admin')`, [
    email,
    await hashPassword('admin-password-123')
  ]);
  const agent = request.agent(app);
  await agent.post('/api/auth/signin').send({ email, password: 'admin-password-123' }).expect(200);
  return agent;
}

/** A verified therapist with one slot `hoursAhead` from now. */
export async function verifiedTherapist(opts: { feePaise?: number; hoursAhead?: number[] } = {}) {
  const t = await signup('therapist', 'Dr. Test Therapist');
  const { rows } = await pool.query(
    `update therapist_profiles set verification_status = 'verified', fee_paise = $2, focus_areas = '{Anxiety}', languages = '{English}'
     where user_id = $1 returning *`,
    [t.user.id, opts.feePaise ?? 180000]
  );
  const profile = rows[0];
  const slots: string[] = [];
  for (const h of opts.hoursAhead ?? [48]) {
    const start = new Date(Date.now() + h * 3600 * 1000);
    const { rows: s } = await pool.query(
      `insert into availability_slots(therapist_id, starts_at, ends_at) values ($1,$2,$3) returning id`,
      [profile.id, start, new Date(start.getTime() + 50 * 60 * 1000)]
    );
    slots.push(s[0].id);
  }
  return { ...t, profile, slots };
}

export { pool };
