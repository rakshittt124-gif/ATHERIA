import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { api } from '../../lib/api';
import type { Booking } from '../../lib/types';
import { useAuth } from '../../lib/auth';
import { ButtonLink, Spinner } from '../../components/ui';
import { BookingRow } from './BookingRow';
import { CrisisNote } from '../../components/Layout';

export function useBookings() {
  return useQuery({ queryKey: ['bookings'], queryFn: () => api<{ bookings: Booking[] }>('/bookings'), refetchInterval: 60_000 });
}

export default function ClientHome() {
  const { user } = useAuth();
  const { data, isLoading } = useBookings();
  if (isLoading) return <Spinner />;
  const all = data?.bookings ?? [];
  const upcoming = all.filter((b) => ['confirmed', 'pending_payment'].includes(b.status) && new Date(b.endsAt) > new Date()).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = all.filter((b) => !upcoming.includes(b));

  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-10">
      <div className="space-y-10">
        <section>
          <h2 className="text-xl font-semibold">Upcoming</h2>
          {upcoming.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-dashed border-ink/20 p-10 text-center">
              <p className="text-ink-soft">No sessions booked yet.</p>
              <ButtonLink to="/therapists" className="mt-5">
                Find a therapist <ArrowRight className="size-4" />
              </ButtonLink>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {upcoming.map((b, i) => (
                <BookingRow key={b.id} b={b} perspective="client" index={i} />
              ))}
            </ul>
          )}
        </section>
        {past.length > 0 && (
          <section>
            <h2 className="text-xl font-semibold">History</h2>
            <ul className="mt-4 space-y-3">
              {past.map((b, i) => (
                <BookingRow key={b.id} b={b} perspective="client" index={i} />
              ))}
            </ul>
          </section>
        )}
      </div>
      <aside className="space-y-4">
        {user?.wellnessGoal && (
          <div className="keep-dark panel-lift rounded-3xl bg-ink text-cream p-6">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber">Why you started</div>
            <p className="mt-3 text-lg leading-snug">“{user.wellnessGoal}”</p>
          </div>
        )}
        <CrisisNote />
      </aside>
    </div>
  );
}
