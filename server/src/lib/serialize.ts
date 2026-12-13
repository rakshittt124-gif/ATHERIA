/* Row -> API shape mappers. The API speaks camelCase and paise integers. */

export const therapistPublic = (r: any) => ({
  id: r.id,
  slug: r.slug,
  displayName: r.display_name,
  title: r.title,
  bio: r.bio,
  focusAreas: r.focus_areas,
  languages: r.languages,
  approaches: r.approaches,
  experienceYears: r.experience_years,
  feePaise: r.fee_paise,
  sessionMinutes: r.session_minutes,
  licenseBody: r.license_body,
  licenseNumber: r.license_number,
  photoUrl: r.photo_url,
  verified: r.verification_status === 'verified',
  rating: r.rating_avg != null ? Number(Number(r.rating_avg).toFixed(2)) : null,
  reviewCount: r.review_count ?? 0,
  sessionsCompleted: r.sessions_completed ?? 0,
  nextAvailableAt: r.next_available_at ?? null
});

export const therapistPrivate = (r: any) => ({
  ...therapistPublic(r),
  userId: r.user_id,
  verificationStatus: r.verification_status,
  verificationNote: r.verification_note,
  razorpayAccountId: r.razorpay_account_id,
  createdAt: r.created_at
});

export const slot = (r: any) => ({
  id: r.id,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  status: r.status === 'held' && r.held_until && new Date(r.held_until) < new Date() ? 'open' : r.status
});

export const booking = (r: any) => ({
  id: r.id,
  reference: r.reference,
  status: r.status,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  note: r.note,
  amountPaise: r.amount_paise,
  therapistPayoutPaise: r.therapist_payout_paise,
  platformFeePaise: r.platform_fee_paise,
  commissionBps: r.commission_bps,
  createdAt: r.created_at,
  cancelledAt: r.cancelled_at,
  cancelReason: r.cancel_reason,
  client: r.client_name !== undefined ? { id: r.client_id, fullName: r.client_name } : { id: r.client_id },
  therapist: {
    id: r.therapist_id,
    displayName: r.therapist_name,
    slug: r.therapist_slug,
    photoUrl: r.therapist_photo,
    title: r.therapist_title
  },
  payment: r.payment_status
    ? { status: r.payment_status, provider: r.payment_provider, paymentId: r.payment_id }
    : null,
  reviewed: r.review_rating != null,
  reviewRating: r.review_rating ?? null
});

/** Shared SELECT for bookings joined to their people, latest payment and review. */
export const BOOKING_SELECT = `
  select b.*, u.full_name as client_name,
         t.display_name as therapist_name, t.slug as therapist_slug, t.photo_url as therapist_photo,
         t.title as therapist_title, t.user_id as therapist_user_id,
         p.status as payment_status, p.provider as payment_provider, p.payment_id,
         r.rating as review_rating
  from bookings b
  join users u on u.id = b.client_id
  join therapist_profiles t on t.id = b.therapist_id
  left join lateral (
    select status, provider, payment_id from payments where booking_id = b.id order by created_at desc limit 1
  ) p on true
  left join reviews r on r.booking_id = b.id`;
