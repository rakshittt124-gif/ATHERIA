import { Router } from 'express';
import { z } from 'zod';
import { ah } from '../middleware/http.js';
import { query } from '../db/pool.js';
import { HttpError, notFound } from '../lib/errors.js';
import { resolvePlace, type Place } from '../lib/places.js';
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
  /** A city, area or 6-digit PIN code typed by the person. */
  near: z.string().trim().max(80).optional(),
  /** Or the device's own coordinates ("use my location"). */
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().int().min(1).max(2000).optional(),
  mode: z.enum(['online', 'in_person']).optional(),
  sort: z.enum(['soonest', 'distance', 'fee_asc', 'fee_desc', 'experience']).optional()
});

/** Turn the request's location into coordinates. Device coordinates win over typed text. */
export function geocode(f: { near?: string; lat?: number; lng?: number }): Place | null {
  if (f.lat != null && f.lng != null) return { label: 'Your location', city: '', lat: f.lat, lng: f.lng, precision: 'device' };
  if (!f.near) return null;
  const place = resolvePlace(f.near);
  if (!place) {
    throw new HttpError(404, `We couldn't find "${f.near}". Try a city, an area like "Koramangala", or a 6-digit PIN code.`, 'place_not_found');
  }
  return place;
}

/** Haversine distance in km from ($lat, $lng) to the therapist's practice, in SQL. */
const distanceSql = (latP: string, lngP: string) => `(2 * 6371 * asin(least(1, sqrt(
  power(sin(radians(t.latitude - ${latP}) / 2), 2) +
  cos(radians(${latP})) * cos(radians(t.latitude)) * power(sin(radians(t.longitude - ${lngP}) / 2), 2)))))`;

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
    if (f.mode) {
      params.push(f.mode);
      where.push(`$${params.length} = any(t.session_modes)`);
    }
    const origin = geocode(f);
    let distance = 'null::float8';
    if (origin) {
      params.push(origin.lat, origin.lng);
      distance = distanceSql(`$${params.length - 1}`, `$${params.length}`);
      where.push('t.latitude is not null');
      if (f.radiusKm) {
        params.push(f.radiusKm);
        where.push(`${distance} <= $${params.length}`);
      }
    }
    const sort = f.sort ?? (origin ? 'distance' : 'soonest');
    const order = {
      soonest: 'next_available_at asc nulls last, t.display_name',
      distance: origin ? 'distance_km asc, t.display_name' : 'next_available_at asc nulls last, t.display_name',
      fee_asc: 't.fee_paise asc',
      fee_desc: 't.fee_paise desc',
      experience: 't.experience_years desc'
    }[sort];
    const { rows } = await query(
      `select * from (select t.*, ${distance} as distance_km, ${THERAPIST_STATS}
         from therapist_profiles t where ${where.join(' and ')}) x
       order by ${order.replace(/t\./g, 'x.')}`,
      params
    );
    res.json({
      therapists: rows.map(therapistPublic),
      origin: origin ? { label: origin.label, city: origin.city, lat: origin.lat, lng: origin.lng, precision: origin.precision } : null
    });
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
