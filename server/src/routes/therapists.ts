import { Router } from 'express';
import { z } from 'zod';
import { ah } from '../middleware/http.js';
import { query } from '../db/pool.js';
import { notFound } from '../lib/errors.js';
import { slot, therapistPublic } from '../lib/serialize.js';

export const therapistsRouter = Router();

/** Aggregates appended to every public therapist row. */
export const THERAPIST_STATS = `
  (select avg(rating) from reviews r where r.therapist_id = t.id) as rating_avg,
  (select count(*) from reviews r where r.therapist_id = t.id) as review_count,
  (select count(*) from bookings b where b.therapist_id = t.id and b.status = 'completed') as sessions_completed,
  (select min(s.starts_at) from availability_slots s
     where s.therapist_id = t.id and s.starts_at > now() + interval '1 hour'
       and (s.status = 'open' or (s.status = 'held' and s.held_until < now()))) as next_available_at`;

const listSchema = z.object({
  focus: z.string().trim().max(60).optional(),
  language: z.string().trim().max(40).optional(),
  q: z.string().trim().max(80).optional(),
  maxFeePaise: z.coerce.number().int().positive().optional(),
  sort: z.enum(['soonest', 'fee_asc', 'fee_desc', 'experience']).default('soonest')
});

therapistsRouter.get(
  '/',
  ah(async (req, res) => {
    const f = listSchema.parse(req.query);
    const where = [`t.verification_status = 'verified'`];
    const params: unknown[] = [];
    if (f.focus && f.focus !== 'All') {
      params.push(f.focus);
      where.push(`$${params.length} = any(t.focus_areas)`);
    }
    if (f.language && f.language !== 'All') {
      params.push(f.language);
      where.push(`$${params.length} = any(t.languages)`);
    }
    if (f.q) {
      params.push(`%${f.q.replace(/[%_\\]/g, (m) => '\\' + m)}%`);
      const p = `$${params.length}`;
      where.push(`(t.display_name ilike ${p} or t.title ilike ${p} or t.bio ilike ${p}
        or exists (select 1 from unnest(t.focus_areas || t.approaches) a where a ilike ${p}))`);
    }
    if (f.maxFeePaise) {
      params.push(f.maxFeePaise);
      where.push(`t.fee_paise <= $${params.length}`);
    }
    const order = {
      soonest: 'next_available_at asc nulls last, t.display_name',
      fee_asc: 't.fee_paise asc',
      fee_desc: 't.fee_paise desc',
      experience: 't.experience_years desc'
    }[f.sort];
    const { rows } = await query(
      `select * from (select t.*, ${THERAPIST_STATS} from therapist_profiles t where ${where.join(' and ')}) x
       order by ${order.replace(/t\./g, 'x.')}`,
      params
    );
    res.json({ therapists: rows.map(therapistPublic) });
  })
);

therapistsRouter.get(
  '/:slug',
  ah(async (req, res) => {
    const { rows } = await query(
      `select t.*, ${THERAPIST_STATS} from therapist_profiles t
       where t.slug = $1 and t.verification_status = 'verified'`,
      [req.params.slug]
    );
    const t = rows[0];
    if (!t) throw notFound('This therapist is not available.');
    const [slots, reviews] = await Promise.all([
      query(
        `select * from availability_slots
         where therapist_id = $1 and starts_at > now() + interval '1 hour'
           and starts_at < now() + interval '30 days'
           and (status = 'open' or (status = 'held' and held_until < now()))
         order by starts_at limit 120`,
        [t.id]
      ),
      query(
        `select r.rating, r.comment, r.created_at, split_part(u.full_name, ' ', 1) as first_name
         from reviews r join users u on u.id = r.client_id
         where r.therapist_id = $1 and r.comment is not null and r.comment <> ''
         order by r.created_at desc limit 6`,
        [t.id]
      )
    ]);
    res.json({
      therapist: therapistPublic(t),
      slots: slots.rows.map(slot),
      reviews: reviews.rows.map((r) => ({
        rating: r.rating,
        comment: r.comment,
        createdAt: r.created_at,
        author: r.first_name
      }))
    });
  })
);
