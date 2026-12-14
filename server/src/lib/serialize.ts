/* Row -> API shape mappers. The API speaks camelCase and paise integers. */

/** "3rd floor, Hill Road, Bandra West, Mumbai 400050": skips parts the street address already contains. */
export function practiceAddress(street: string | null, locality: string | null, city: string | null, pincode: string | null) {
  if (!street) return null;
  const has = (x: string) => street.toLowerCase().includes(x.toLowerCase());
  const area = [locality, city].filter((x): x is string => !!x && !has(x));
  return [street, ...area].join(', ') + (pincode && !has(pincode) ? ` ${pincode}` : '');
}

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
  nextAvailableAt: r.next_available_at ?? null,
  city: r.city ?? null,
  locality: r.locality ?? null,
  pincode: r.pincode ?? null,
  sessionModes: r.session_modes ?? ['online'],
  // The street address is only useful (and only shown) when they actually see people in person.
  clinicAddress: r.session_modes?.includes('in_person') ? r.clinic_address : null,
  distanceKm: r.distance_km != null ? Math.round(Number(r.distance_km) * 10) / 10 : null,
  // Area-level only (about 1 km), enough to draw the nearby map without pinpointing anyone.
  coords: r.latitude != null ? { lat: Math.round(r.latitude * 100) / 100, lng: Math.round(r.longitude * 100) / 100 } : null
});

export const therapistPrivate = (r: any) => ({
  ...therapistPublic(r),
  userId: r.user_id,
  verificationStatus: r.verification_status,
  verificationNote: r.verification_note,
  razorpayAccountId: r.razorpay_account_id,
  clinicAddress: r.clinic_address ?? null,
  hasCoordinates: r.latitude != null,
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
  sessionMode: r.session_mode ?? 'online',
  clinicAddress: r.session_mode === 'in_person' ? practiceAddress(r.therapist_clinic_address, r.therapist_locality, r.therapist_city, r.therapist_pincode) : null,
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
         t.title as therapist_title, t.user_id as therapist_user_id, t.clinic_address as therapist_clinic_address, t.locality as therapist_locality,
         t.city as therapist_city, t.pincode as therapist_pincode,
         p.status as payment_status, p.provider as payment_provider, p.payment_id,
         r.rating as review_rating
  from bookings b
  join users u on u.id = b.client_id
  join therapist_profiles t on t.id = b.therapist_id
  left join lateral (
    select status, provider, payment_id from payments where booking_id = b.id order by created_at desc limit 1
  ) p on true
  left join reviews r on r.booking_id = b.id`;
