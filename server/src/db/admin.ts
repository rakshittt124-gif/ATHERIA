import { config } from '../config.js';
import { query } from './pool.js';
import { hashPassword } from '../lib/auth.js';

/** Create the first admin from ADMIN_EMAIL / ADMIN_PASSWORD if no admin exists yet. */
export async function ensureAdmin() {
  if (!config.ADMIN_EMAIL || !config.ADMIN_PASSWORD) return;
  const { rowCount } = await query(`select 1 from users where role = 'admin' limit 1`);
  if (rowCount) return;
  await query(
    `insert into users(email, password_hash, full_name, role) values ($1,$2,'Platform Admin','admin')
     on conflict do nothing`,
    [config.ADMIN_EMAIL, await hashPassword(config.ADMIN_PASSWORD)]
  );
  console.log(`Created admin account ${config.ADMIN_EMAIL}`);
}
