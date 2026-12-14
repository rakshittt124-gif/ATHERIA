import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarPlus, MapPin, Navigation, Star, Video } from 'lucide-react';
import { post } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { downloadIcs } from '../../lib/ics';
import type { Booking } from '../../lib/types';
import { fmtDateTime, inr } from '../../lib/format';
import { Avatar, Button, ButtonLink, StatusPill, Textarea, cx } from '../../components/ui';

export function canJoinSoon(b: Booking) {
  const now = Date.now();
  return b.status === 'confirmed' && b.sessionMode !== 'in_person' && now >= new Date(b.startsAt).getTime() - 10 * 60000 && now <= new Date(b.endsAt).getTime() + 30 * 60000;
}

export function BookingRow({ b, perspective, index = 0 }: { b: Booking; perspective: 'client' | 'therapist'; index?: number }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const upcoming = new Date(b.endsAt) > new Date();
  const cancel = useMutation({
    mutationFn: () => post<{ refunded: boolean }>(`/bookings/${b.id}/cancel`),
    onSuccess: (r) => {
      toast('success', r.refunded ? 'Cancelled. Your refund is on its way.' : 'Booking cancelled.');
      qc.invalidateQueries({ queryKey: ['bookings'] });
    },
    onError: (e) => toast('error', (e as Error).message),
    onSettled: () => setConfirming(false)
  });
  const joinable = canJoinSoon(b);
  const name = perspective === 'client' ? b.therapist.displayName : b.client.fullName ?? 'Client';
  const inPerson = b.sessionMode === 'in_person';

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={cx('rounded-3xl border p-5 sm:p-6 bg-surface/60', joinable ? 'border-amber shadow-[0_0_0_4px_rgba(230,107,31,.12)]' : 'border-ink/8')}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          {perspective === 'client' ? <Avatar src={b.therapist.photoUrl} name={name} className="size-12" /> : <Avatar name={name} className="size-12" />}
          <div className="min-w-0">
            <div className="font-semibold truncate">{name}</div>
            <div className="text-sm text-ink-soft flex flex-wrap items-center gap-x-2">
              {fmtDateTime(b.startsAt)}
              <span className="inline-flex items-center gap-1 text-xs font-medium text-ink">
                {inPerson ? <MapPin className="size-3.5 text-amber" /> : <Video className="size-3.5 text-ink-soft" />}
                {inPerson ? 'In person' : 'Video'}
              </span>
            </div>
            {inPerson && b.clinicAddress && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.clinicAddress)}`}
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 inline-flex items-center gap-1 text-xs text-amber-deep hover:underline"
              >
                <Navigation className="size-3" /> {b.clinicAddress}
              </a>
            )}
            <div className="mt-1 flex items-center gap-2 text-[11px] text-ink-soft">
              <StatusPill status={b.status} />
              <span className="font-mono">{b.reference}</span>
              <span>· {perspective === 'therapist' ? `you receive ${inr(b.therapistPayoutPaise)}` : inr(b.amountPaise)}</span>
              {b.payment?.status === 'refunded' && <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Refunded</span>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {joinable && (
            <ButtonLink to={`/session/${b.id}`} variant="amber" size="sm">
              <Video className="size-4" /> Join now
            </ButtonLink>
          )}
          {b.status === 'confirmed' && upcoming && !joinable && (
            <>
              {!inPerson && (
                <ButtonLink to={`/session/${b.id}`} variant="soft" size="sm">
                  Room
                </ButtonLink>
              )}
              <Button
                size="sm"
                variant="ghost"
                icon={<CalendarPlus className="size-3.5" />}
                onClick={() =>
                  downloadIcs({ title: `Session with ${name}`, start: b.startsAt, end: b.endsAt, description: `Reference ${b.reference}`, url: inPerson ? `${location.origin}/dashboard` : `${location.origin}/session/${b.id}`, uid: b.id, location: inPerson ? (b.clinicAddress ?? undefined) : 'Aetheria video room' })
                }
              >
                Calendar
              </Button>
            </>
          )}
          {b.status === 'pending_payment' && perspective === 'client' && (
            <ButtonLink to={`/checkout/${b.id}`} size="sm">
              Complete payment
            </ButtonLink>
          )}
          {(b.status === 'confirmed' || b.status === 'pending_payment') && upcoming && (
            <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>
              Cancel
            </Button>
          )}
          {b.status === 'completed' && perspective === 'client' && !b.reviewed && (
            <Button size="sm" variant="soft" icon={<Star className="size-3.5" />} onClick={() => setReviewing(!reviewing)}>
              Leave a review
            </Button>
          )}
          {b.status === 'completed' && perspective === 'client' && (
            <ButtonLink to={`/therapists/${b.therapist.slug}`} size="sm" variant="ghost">
              Book again
            </ButtonLink>
          )}
        </div>
      </div>
      <AnimatePresence>
        {confirming && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-4 rounded-2xl bg-sand p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <span>
                Cancel this session?{' '}
                {perspective === 'client' && b.status === 'confirmed' && 'If it is more than 24 hours away you will get a full refund automatically.'}
                {perspective === 'therapist' && 'Your client will be refunded in full.'}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                  Keep it
                </Button>
                <Button size="sm" onClick={() => cancel.mutate()} loading={cancel.isPending}>
                  Yes, cancel
                </Button>
              </div>
            </div>
          </motion.div>
        )}
        {reviewing && <ReviewForm bookingId={b.id} onDone={() => setReviewing(false)} />}
      </AnimatePresence>
    </motion.li>
  );
}

function ReviewForm({ bookingId, onDone }: { bookingId: string; onDone: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const m = useMutation({
    mutationFn: () => post(`/bookings/${bookingId}/review`, { rating, comment: comment || undefined }),
    onSuccess: () => {
      toast('success', 'Thank you for your review.');
      qc.invalidateQueries({ queryKey: ['bookings'] });
      onDone();
    },
    onError: (e) => toast('error', (e as Error).message)
  });
  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
      <div className="mt-4 rounded-2xl bg-sand p-4 space-y-3">
        <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <motion.button key={n} whileHover={{ scale: 1.2 }} whileTap={{ scale: 0.9 }} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)} aria-label={`${n} stars`} className="cursor-pointer">
              <Star className={cx('size-6', n <= (hover || rating) ? 'fill-amber text-amber' : 'text-ink/20')} />
            </motion.button>
          ))}
        </div>
        <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What was helpful? (optional, shown publicly with your first name)" maxLength={1000} />
        <Button size="sm" onClick={() => m.mutate()} loading={m.isPending}>
          Submit review
        </Button>
      </div>
    </motion.div>
  );
}
