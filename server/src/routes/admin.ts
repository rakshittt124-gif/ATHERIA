import { Router } from 'express';
import { z } from 'zod';
import { ah } from '../middleware/http.js';
import { requireRole } from '../middleware/auth.js';
import { query } from '../db/pool.js';
import { notFound } from '../lib/errors.js';
import { BOOKING_SELECT, booking as serializeBooking, therapistPrivate } from '../lib/serialize.js';
import { THERAPIST_STATS } from './therapists.js';
import { audit } from '../lib/audit.js';
import { rupees } from '../lib/money.js';

export const adminRouter = Router();
adminRouter.use(requireRole('admin'));

adminRouter.get(
  '/overview',
  ah(async (_req, res) => {
    const { rows } = await query(`
      select
        coalesce(sum(amount_paise) filter (where status in ('confirmed','completed')), 0) as gross_paise,
        coalesce(sum(platform_fee_paise) filter (where status in ('confirmed','completed')), 0) as platform_fee_paise,
        coalesce(sum(therapist_payout_paise) filter (where status in ('confirmed','completed')), 0) as therapist_payout_paise,
        count(*) filter (where status = 'confirmed') as upcoming,
        count(*) filter (where status = 'completed') as completed,
        count(*) filter (where status = 'cancelled') as cancelled,
        (select count(*) from users where role = 'client') as clients,
        (select count(*) from therapist_profiles where verification_status = 'verified') as verified_therapists,
        (select count(*) from therapist_profiles where verification_status = 'pending') as pending_therapists
      from bookings`);
    const daily = await query(`
      select to_char(d, 'YYYY-MM-DD') as day,
             coalesce(sum(b.amount_paise), 0) as gross_paise,
             coalesce(sum(b.platform_fee_paise), 0) as platform_fee_paise
      from generate_series(current_date - interval '29 days', current_date, interval '1 day') d
      left join bookings b on b.created_at::date = d::date and b.status in ('confirmed','completed')
      group by d order by d`);
    const r = rows[0];
    res.json({
      grossPaise: r.gross_paise,
      platformFeePaise: r.platform_fee_paise,
      therapistPayoutPaise: r.therapist_payout_paise,
      upcoming: r.upcoming,
      completed: r.completed,
      cancelled: r.cancelled,
      clients: r.clients,
      verifiedTherapists: r.verified_therapists,
      pendingTherapists: r.pending_therapists,
      daily: daily.rows.map((d) => ({ day: d.day, grossPaise: d.gross_paise, platformFeePaise: d.platform_fee_paise }))
    });
  })
);

adminRouter.get(
  '/therapists',
  ah(async (req, res) => {
    const status = z.enum(['pending', 'verified', 'rejected', 'all']).default('all').parse(req.query.status);
    const { rows } = await query(
      `select t.*, u.email, ${THERAPIST_STATS} from therapist_profiles t join users u on u.id = t.user_id
       ${status === 'all' ? '' : 'where t.verification_status = $1'}
       order by t.verification_status = 'pending' desc, t.created_at desc`,
      status === 'all' ? [] : [status]
    );
    res.json({ therapists: rows.map((r) => ({ ...therapistPrivate(r), email: r.email })) });
  })
);

adminRouter.post(
  '/therapists/:id/verification',
  ah(async (req, res) => {
    const input = z
      .object({ status: z.enum(['verified', 'rejected', 'pending']), note: z.string().trim().max(500).optional() })
      .parse(req.body);
    const { rows } = await query(
      `update therapist_profiles set verification_status = $2, verification_note = $3, updated_at = now()
       where id = $1 returning *`,
      [req.params.id, input.status, input.note ?? null]
    );
    if (!rows[0]) throw notFound();
    await audit(req.user!.id, `therapist.${input.status}`, 'therapist', rows[0].id, { note: input.note });
    res.json({ therapist: therapistPrivate(rows[0]) });
  })
);

adminRouter.get(
  '/bookings',
  ah(async (_req, res) => {
    const { rows } = await query(`${BOOKING_SELECT} order by b.created_at desc limit 300`);
    res.json({ bookings: rows.map(serializeBooking) });
  })
);

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  // Neutralise spreadsheet formula injection and quote everything.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

adminRouter.get(
  '/ledger.csv',
  ah(async (_req, res) => {
    const { rows } = await query(`${BOOKING_SELECT} where b.status in ('confirmed','completed','cancelled') order by b.created_at`);
    const header = ['reference', 'created_at', 'session_start', 'status', 'client', 'therapist', 'gross_inr',
      'therapist_payout_inr', 'platform_fee_inr', 'commission_bps', 'payment_status', 'payment_id'];
    const lines = rows.map((r) =>
      [r.reference, r.created_at.toISOString(), r.starts_at.toISOString(), r.status, r.client_name, r.therapist_name,
        rupees(r.amount_paise), rupees(r.therapist_payout_paise), rupees(r.platform_fee_paise), r.commission_bps,
        r.payment_status, r.payment_id].map(csvCell).join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="aetheria-ledger-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send([header.join(','), ...lines].join('\n'));
  })
);

adminRouter.get(
  '/audit',
  ah(async (_req, res) => {
    const { rows } = await query(
      `select a.*, u.full_name as actor_name from audit_log a left join users u on u.id = a.actor_id
       order by a.id desc limit 100`
    );
    res.json({
      events: rows.map((r) => ({
        id: r.id, action: r.action, entity: r.entity, entityId: r.entity_id, detail: r.detail,
        actor: r.actor_name ?? 'system', createdAt: r.created_at
      }))
    });
  })
);
