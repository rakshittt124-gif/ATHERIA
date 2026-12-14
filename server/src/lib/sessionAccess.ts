import { query } from '../db/pool.js';

export const JOIN_EARLY_MINUTES = 10;
export const STAY_LATE_MINUTES = 30;

export interface SessionAccess {
  allowed: boolean;
  reason?: 'not_found' | 'not_participant' | 'not_confirmed' | 'in_person' | 'too_early' | 'ended';
  booking?: any;
  role?: 'client' | 'therapist';
  opensAt?: Date;
  closesAt?: Date;
}

/** Decide whether a user may enter the video room for a booking right now. */
export async function checkSessionAccess(userId: string, bookingId: string, now = new Date()): Promise<SessionAccess> {
  const { rows } = await query(
    `select b.*, t.user_id as therapist_user_id, t.display_name as therapist_name, u.full_name as client_name
     from bookings b join therapist_profiles t on t.id = b.therapist_id join users u on u.id = b.client_id
     where b.id = $1`,
    [bookingId]
  );
  const b = rows[0];
  if (!b) return { allowed: false, reason: 'not_found' };
  const role = b.client_id === userId ? 'client' : b.therapist_user_id === userId ? 'therapist' : null;
  if (!role) return { allowed: false, reason: 'not_participant' };
  const opensAt = new Date(new Date(b.starts_at).getTime() - JOIN_EARLY_MINUTES * 60_000);
  const closesAt = new Date(new Date(b.ends_at).getTime() + STAY_LATE_MINUTES * 60_000);
  const base = { booking: b, role, opensAt, closesAt } as const;
  if (!['confirmed', 'completed'].includes(b.status)) return { ...base, allowed: false, reason: 'not_confirmed' };
  if (b.session_mode === 'in_person') return { ...base, allowed: false, reason: 'in_person' };
  if (now < opensAt) return { ...base, allowed: false, reason: 'too_early' };
  if (now > closesAt) return { ...base, allowed: false, reason: 'ended' };
  return { ...base, allowed: true };
}
