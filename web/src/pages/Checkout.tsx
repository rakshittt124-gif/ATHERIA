import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarPlus, Check, FlaskConical, Lock, ShieldCheck, Timer } from 'lucide-react';
import { api, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { loadRazorpay } from '../lib/razorpay';
import { downloadIcs } from '../lib/ics';
import type { Booking, Checkout as CheckoutT } from '../lib/types';
import { fmtDateTime, inr } from '../lib/format';
import { Avatar, Button, ButtonLink, CloverMark, Spinner } from '../components/ui';

function useCountdown(until?: string | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!until) return null;
  const ms = Math.max(0, new Date(until).getTime() - now);
  return { ms, label: `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}` };
}

export default function Checkout() {
  const { bookingId } = useParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const state = useLocation().state as { booking: Booking; checkout: CheckoutT } | null;
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['checkout', bookingId],
    queryFn: () => api<{ booking: Booking; checkout: CheckoutT | null }>(`/bookings/${bookingId}/checkout`),
    initialData: state ?? undefined,
    enabled: !!user
  });
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');
  const [confirmed, setConfirmed] = useState<Booking | null>(null);
  const booking = confirmed ?? data?.booking;
  const checkout = data?.checkout;
  const countdown = useCountdown(checkout?.holdExpiresAt);

  useEffect(() => {
    if (!authLoading && !user) navigate(`/auth?mode=signin&next=/checkout/${bookingId}`, { replace: true });
  }, [authLoading, user, bookingId, navigate]);

  const done = (b: Booking) => {
    setConfirmed(b);
    qc.invalidateQueries({ queryKey: ['bookings'] });
  };

  const pay = async () => {
    if (!checkout || !booking) return;
    setPayError('');
    setPaying(true);
    try {
      if (checkout.provider === 'mock') {
        const r = await post<{ booking: Booking; outcome: string }>('/payments/mock/complete', { bookingId: booking.id });
        if (r.booking.status !== 'confirmed') throw new Error('That slot was taken while you were paying. You have been refunded.');
        done(r.booking);
        return;
      }
      await loadRazorpay();
      await new Promise<void>((resolve, reject) => {
        const rzp = new window.Razorpay!({
          key: checkout.keyId,
          order_id: checkout.orderId,
          amount: checkout.amountPaise,
          currency: 'INR',
          name: 'Aetheria',
          description: `Session with ${booking.therapist.displayName}`,
          prefill: checkout.prefill,
          notes: { booking: booking.reference },
          theme: { color: '#E66B1F' },
          handler: async (resp: Record<string, string>) => {
            try {
              const r = await post<{ booking: Booking }>('/payments/verify', { bookingId: booking.id, ...resp });
              if (r.booking.status !== 'confirmed') throw new Error('That slot was taken while you were paying. You will be refunded automatically.');
              done(r.booking);
              resolve();
            } catch (e) {
              reject(e);
            }
          },
          modal: { ondismiss: () => reject(new Error('Payment was cancelled. Your slot is still held.')) }
        });
        rzp.on('payment.failed', (r: any) => reject(new Error(r?.error?.description ?? 'Payment failed. Please try another method.')));
        rzp.open();
      });
    } catch (e) {
      setPayError((e as Error).message);
      refetch();
    } finally {
      setPaying(false);
    }
  };

  if (isLoading || !booking)
    return (
      <div className="min-h-[70vh] grid place-items-center">
        {error ? <p className="text-red-700 dark:text-red-400">{(error as Error).message}</p> : <Spinner className="size-6" />}
      </div>
    );

  const expired = booking.status === 'pending_payment' && (!checkout || countdown?.ms === 0);

  return (
    <div className="max-w-[1000px] mx-auto px-5 sm:px-10 pt-32 pb-10">
      <AnimatePresence mode="wait">
        {booking.status === 'confirmed' ? (
          <Success key="ok" booking={booking} />
        ) : (
          <motion.div key="pay" exit={{ opacity: 0, scale: 0.97 }} className="grid md:grid-cols-[1fr_1.1fr] gap-8 items-start">
            <div>
              <h1 className="text-4xl font-medium tracking-[-0.04em]">Confirm your session</h1>
              <div className="mt-8 rounded-3xl bg-surface/70 border border-ink/10 p-6">
                <div className="flex items-center gap-4">
                  <Avatar src={booking.therapist.photoUrl} name={booking.therapist.displayName} className="size-14" />
                  <div>
                    <div className="font-semibold">{booking.therapist.displayName}</div>
                    <div className="text-xs text-ink-soft">{booking.therapist.title}</div>
                  </div>
                </div>
                <div className="mt-6 space-y-3 text-sm">
                  <Row label="When" value={fmtDateTime(booking.startsAt)} />
                  <Row label="Format" value={booking.sessionMode === 'in_person' ? `In person · ${booking.clinicAddress ?? 'at their practice'}` : '1:1 private video, in your browser'} />
                  <Row label="Reference" value={<span className="font-mono">{booking.reference}</span>} />
                </div>
                <div className="mt-6 pt-5 border-t border-ink/10 space-y-2 text-sm">
                  <Row label="Session fee" value={inr(booking.amountPaise)} />
                  <Row label="Booking fee" value="₹0" />
                  <div className="flex justify-between text-lg font-semibold pt-2">
                    <span>Total</span>
                    <span>{inr(booking.amountPaise)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="keep-dark panel-lift rounded-[32px] bg-ink text-cream p-7 sm:p-9 md:mt-16">
              {booking.status === 'pending_payment' && !expired ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm text-cream/70">
                      <Timer className="size-4 text-amber" /> Slot held for you
                    </div>
                    <motion.div key={countdown?.label} initial={{ opacity: 0.6 }} animate={{ opacity: 1 }} className="font-mono text-2xl tabular-nums">
                      {countdown?.label}
                    </motion.div>
                  </div>
                  <div className="mt-3 h-1 rounded-full bg-white/10 overflow-hidden">
                    <motion.div className="h-full bg-amber" style={{ width: `${Math.min(100, ((countdown?.ms ?? 0) / (10 * 60000)) * 100)}%` }} />
                  </div>
                  {checkout?.provider === 'mock' && (
                    <div className="mt-6 flex gap-3 rounded-2xl border border-amber/40 bg-amber/10 p-4 text-xs text-cream/80">
                      <FlaskConical className="size-4 text-amber shrink-0" />
                      <span>
                        <strong className="text-cream">Test mode.</strong> Payments are simulated because no Razorpay keys are configured on the server. No money will move.
                      </span>
                    </div>
                  )}
                  <Button variant="amber" size="lg" className="mt-8 w-full" onClick={pay} loading={paying}>
                    <Lock className="size-4" /> Pay {inr(booking.amountPaise)}
                  </Button>
                  <AnimatePresence>
                    {payError && (
                      <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 text-sm text-red-300" role="alert">
                        {payError}
                      </motion.p>
                    )}
                  </AnimatePresence>
                  <div className="mt-6 flex items-center gap-2 text-[11px] text-cream/50">
                    <ShieldCheck className="size-3.5" /> UPI, cards, netbanking & wallets via Razorpay. We never see your card details.
                  </div>
                </>
              ) : (
                <div>
                  <h2 className="text-2xl font-medium">This hold has ended.</h2>
                  <p className="mt-2 text-cream/60 text-sm">
                    {booking.status === 'cancelled'
                      ? 'This booking was cancelled. If you were charged, a full refund is on its way.'
                      : 'The slot was released because payment was not completed in time. It may still be free.'}
                  </p>
                  <ButtonLink to={`/therapists/${booking.therapist.slug}`} variant="amber" className="mt-6">
                    Pick a time again
                  </ButtonLink>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-ink-soft">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}

function Success({ booking }: { booking: Booking }) {
  const petals = Array.from({ length: 14 });
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-xl mx-auto text-center">
      <div className="relative mx-auto size-32 grid place-items-center">
        {petals.map((_, i) => {
          const a = (i / petals.length) * Math.PI * 2;
          return (
            <motion.span
              key={i}
              className="absolute size-2.5 rounded-full bg-amber"
              initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
              animate={{ x: Math.cos(a) * 110, y: Math.sin(a) * 110, opacity: 0, scale: 0.4 }}
              transition={{ duration: 1.2, delay: 0.25, ease: 'easeOut' }}
            />
          );
        })}
        <motion.div initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 180, damping: 12 }} className="text-amber">
          <CloverMark className="size-24" />
        </motion.div>
        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.5, type: 'spring' }} className="absolute -right-1 -bottom-1 size-10 rounded-full bg-ink text-cream grid place-items-center">
          <Check className="size-5" />
        </motion.span>
      </div>
      <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-8 text-4xl sm:text-5xl font-medium tracking-[-0.04em]">
        You're booked.
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }} className="mt-4 text-ink-soft">
        {booking.therapist.displayName} · {fmtDateTime(booking.startsAt)}
        <br />
        {booking.sessionMode === 'in_person' ? <>See you at {booking.clinicAddress ?? 'their practice'}.</> : 'Your room opens 10 minutes before the session.'} Reference <span className="font-mono">{booking.reference}</span>.
      </motion.p>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink to="/dashboard">Go to my sessions</ButtonLink>
        <Button
          variant="ghost"
          icon={<CalendarPlus className="size-4" />}
          onClick={() =>
            downloadIcs({
              title: `Therapy session with ${booking.therapist.displayName}`,
              start: booking.startsAt,
              end: booking.endsAt,
              description: booking.sessionMode === 'in_person' ? `In person. Reference ${booking.reference}.` : `Join from your Aetheria dashboard. Reference ${booking.reference}.`,
              url: booking.sessionMode === 'in_person' ? `${location.origin}/dashboard` : `${location.origin}/session/${booking.id}`,
              uid: booking.id,
              location: booking.sessionMode === 'in_person' ? (booking.clinicAddress ?? undefined) : 'Aetheria video room'
            })
          }
        >
          Add to calendar
        </Button>
      </motion.div>
      <p className="mt-8 text-xs text-ink-soft">
        Need to change plans? <Link to="/dashboard" className="underline">Cancel free</Link> up to 24 hours before.
      </p>
    </motion.div>
  );
}
