import { Router } from 'express';
import { z } from 'zod';
import { ah } from '../middleware/http.js';
import { requireRole } from '../middleware/auth.js';
import { query, tx } from '../db/pool.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { slot as serializeSlot, therapistPrivate } from '../lib/serialize.js';
import { THERAPIST_STATS } from './therapists.js';
import { audit } from '../lib/audit.js';
import { resolvePlace } from '../lib/places.js';

/** Routes for a signed-in therapist managing their own practice. */
export const therapistRouter = Router();
therapistRouter.use(requireRole('therapist'));

async function myProfile(userId: string) {
  const { rows } = await query(`select t.*, ${THERAPIST_STATS} from therapist_profiles t where t.user_id = $1`, [userId]);
  if (!rows[0]) throw notFound('Therapist profile not found.');
  return rows[0];
}

therapistRouter.get(
  '/profile',
  ah(async (req, res) => {
    res.json({ profile: therapistPrivate(await myProfile(req.user!.id)) });
  })
);

const tags = z.array(z.string().trim().min(1).max(60)).max(12);
const profileSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  title: z.string().trim().min(2).max(120),
  bio: z.string().trim().max(2000),
  focusAreas: tags,
  languages: tags,
  approaches: tags,
  experienceYears: z.number().int().min(0).max(70),
  feePaise: z.number().int().min(10000, 'Minimum fee is ₹100.').max(5000000),
  sessionMinutes: z.number().int().min(20).max(120),
  licenseBody: z.string().trim().max(120),
  licenseNumber: z.string().trim().max(80),
  photoUrl: z.string().trim().url().startsWith('https://', 'Photo must be an https URL.').nullable().or(z.literal('')),
  razorpayAccountId: z
    .string()
    .trim()
    .regex(/^acc_[A-Za-z0-9]+$/, 'Razorpay linked account IDs look like acc_XXXXXXXX.')
    .nullable()
    .or(z.literal('')),
  city: z.string().trim().max(60).optional(),
  locality: z.string().trim().max(80).optional(),
  pincode: z.string().trim().regex(/^([1-9][0-9]{5})?$/, 'PIN codes have 6 digits.').optional(),
  clinicAddress: z.string().trim().max(240).optional(),
  sessionModes: z.array(z.enum(['online', 'in_person'])).min(1, 'Offer at least one way to meet.').max(2).optional()
});

/** Place the practice on the map from the most precise thing we were given. */
function locate(input: { city?: string; locality?: string; pincode?: string }) {
  const tries = [
    input.pincode,
    input.locality && input.city ? `${input.locality}, ${input.city}` : undefined,
    input.locality,
    input.city
  ].filter((x): x is string => !!x);
  const cityPlace = input.city ? resolvePlace(input.city) : null;
  for (const t of tries) {
    const p = resolvePlace(t);
    // Don't let a typo'd locality drag the pin into another city.
    if (p && (!cityPlace || p.city === cityPlace.city)) return p;
  }
  return null;
}

therapistRouter.put(
  '/profile',
  ah(async (req, res) => {
    const input = profileSchema.parse(req.body);
    const current = await myProfile(req.user!.id);
    // Changing credentials sends a verified profile back to review.
    const credentialsChanged =
      current.license_body !== input.licenseBody || current.license_number !== input.licenseNumber;
    const nextStatus =
      current.verification_status === 'verified' && credentialsChanged ? 'pending' : current.verification_status;

    const modes = [...new Set(input.sessionModes ?? current.session_modes ?? ['online'])];
    const where = {
      city: input.city ?? current.city ?? '',
      locality: input.locality ?? current.locality ?? '',
      pincode: input.pincode ?? current.pincode ?? '',
      clinicAddress: input.clinicAddress ?? current.clinic_address ?? ''
    };
    const place = locate(where);
    if (modes.includes('in_person')) {
      if (!where.clinicAddress) throw badRequest('Add your clinic address to offer in-person sessions.');
      if (!place) throw badRequest('We could not place that city, area or PIN code on the map. Check the spelling or try your PIN code.');
    }
    await query(
      `update therapist_profiles set display_name=$2, title=$3, bio=$4, focus_areas=$5, languages=$6, approaches=$7,
         experience_years=$8, fee_paise=$9, session_minutes=$10, license_body=$11, license_number=$12,
         photo_url=$13, razorpay_account_id=$14, verification_status=$15,
         city=$16, locality=$17, pincode=$18, clinic_address=$19, latitude=$20, longitude=$21, session_modes=$22,
         updated_at=now()
       where id=$1`,
      [
        current.id, input.displayName, input.title, input.bio, input.focusAreas, input.languages, input.approaches,
        input.experienceYears, input.feePaise, input.sessionMinutes, input.licenseBody, input.licenseNumber,
        input.photoUrl || null, input.razorpayAccountId || null,
        current.verification_status === 'rejected' ? 'pending' : nextStatus,
        where.city || place?.city || null, where.locality || null, where.pincode || null, where.clinicAddress || null,
        place?.lat ?? null, place?.lng ?? null, modes
      ]
    );
    await audit(req.user!.id, 'therapist.profile_updated', 'therapist', current.id, { credentialsChanged });
    res.json({ profile: therapistPrivate(await myProfile(req.user!.id)) });
  })
);

therapistRouter.get(
  '/slots',
  ah(async (req, res) => {
    const t = await myProfile(req.user!.id);
    const { rows } = await query(
      `select s.*, b.reference, b.id as booking_id, u.full_name as client_name
       from availability_slots s
       left join bookings b on b.slot_id = s.id and b.status in ('pending_payment','confirmed','completed')
       left join users u on u.id = b.client_id
       where s.therapist_id = $1 and s.starts_at > now() - interval '1 day'
       order by s.starts_at limit 400`,
      [t.id]
    );
    res.json({
      slots: rows.map((r) => ({
        ...serializeSlot(r),
        booking: r.booking_id ? { id: r.booking_id, reference: r.reference, clientName: r.client_name } : null
      }))
    });
  })
);

const createSlotsSchema = z.object({
  startsAt: z.array(z.string().datetime({ offset: true })).min(1).max(100)
});

therapistRouter.post(
  '/slots',
  ah(async (req, res) => {
    const input = createSlotsSchema.parse(req.body);
    const t = await myProfile(req.user!.id);
    const minutes = t.session_minutes;
    const starts = [...new Set(input.startsAt)].map((s) => new Date(s));
    if (starts.some((d) => d.getTime() < Date.now() + 30 * 60 * 1000)) {
      throw badRequest('Slots must start at least 30 minutes from now.');
    }
    if (starts.some((d) => d.getTime() > Date.now() + 120 * 24 * 3600 * 1000)) {
      throw badRequest('Slots can be opened up to 120 days ahead.');
    }
    const created = await tx(async (db) => {
      let count = 0;
      for (const start of starts) {
        const end = new Date(start.getTime() + minutes * 60 * 1000);
        // Skip anything that overlaps an existing slot.
        const { rowCount } = await db.query(
          `insert into availability_slots(therapist_id, starts_at, ends_at)
           select $1, $2, $3
           where not exists (select 1 from availability_slots
             where therapist_id = $1 and tstzrange(starts_at, ends_at) && tstzrange($2, $3))`,
          [t.id, start, end]
        );
        count += rowCount ?? 0;
      }
      return count;
    });
    res.status(201).json({ created, skipped: starts.length - created });
  })
);

therapistRouter.delete(
  '/slots/:id',
  ah(async (req, res) => {
    const t = await myProfile(req.user!.id);
    const { rowCount } = await query(
      `delete from availability_slots s where s.id = $1 and s.therapist_id = $2
         and (s.status = 'open' or (s.status = 'held' and s.held_until < now()))
         and not exists (select 1 from bookings b where b.slot_id = s.id and b.status in ('pending_payment','confirmed','completed'))`,
      [req.params.id, t.id]
    );
    if (!rowCount) throw conflict('Only open slots without bookings can be removed.');
    res.json({ ok: true });
  })
);

therapistRouter.get(
  '/earnings',
  ah(async (req, res) => {
    const t = await myProfile(req.user!.id);
    const { rows } = await query(
      `select
         coalesce(sum(therapist_payout_paise) filter (where status = 'completed'), 0) as earned_paise,
         coalesce(sum(therapist_payout_paise) filter (where status = 'confirmed'), 0) as upcoming_paise,
         count(*) filter (where status = 'completed') as completed,
         count(*) filter (where status = 'confirmed') as upcoming,
         count(*) filter (where status = 'cancelled') as cancelled
       from bookings where therapist_id = $1`,
      [t.id]
    );
    const r = rows[0];
    res.json({
      earnedPaise: r.earned_paise,
      upcomingPaise: r.upcoming_paise,
      completed: r.completed,
      upcoming: r.upcoming,
      cancelled: r.cancelled
    });
  })
);
