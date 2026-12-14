import { Router } from 'express';
import { ah } from '../middleware/http.js';
import { query } from '../db/pool.js';
import { config } from '../config.js';
import { placeSuggestions } from '../lib/places.js';

const PLACES = placeSuggestions();

export const metaRouter = Router();

/** Public configuration the web app needs at startup. */
metaRouter.get(
  '/',
  ah(async (_req, res) => {
    const { rows } = await query(`
      select
        (select coalesce(array_agg(distinct f order by f), '{}') from therapist_profiles t, unnest(t.focus_areas) f where t.verification_status = 'verified') as focus_areas,
        (select coalesce(array_agg(distinct l order by l), '{}') from therapist_profiles t, unnest(t.languages) l where t.verification_status = 'verified') as languages,
        (select count(*) from therapist_profiles where verification_status = 'verified') as therapist_count,
        (select coalesce(json_agg(c order by c.count desc, c.city), '[]') from (
           select city, count(*)::int as count from therapist_profiles
           where verification_status = 'verified' and city is not null group by city) c) as cities`);
    res.json({
      focusAreas: rows[0].focus_areas,
      languages: rows[0].languages,
      therapistCount: rows[0].therapist_count,
      cities: rows[0].cities,
      places: PLACES,
      commissionBps: config.PLATFORM_COMMISSION_BPS,
      paymentsMode: config.PAYMENTS_MODE,
      cancellationWindowHours: config.CANCELLATION_WINDOW_HOURS,
      slotHoldMinutes: config.SLOT_HOLD_MINUTES
    });
  })
);
