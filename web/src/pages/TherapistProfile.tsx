import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, BadgeCheck, CalendarX, Clock, Globe, Globe2, GraduationCap, Lock, MapPin, Navigation, Star, Video } from 'lucide-react';
import { api, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useMeta } from '../lib/meta';
import type { Booking, Checkout, SessionMode, Slot, Therapist } from '../lib/types';
import { dayKey, fmtTime, inr, practiceAddress, relativeDay, timezoneLabel } from '../lib/format';
import { Button, Eyebrow, Field, Photo, Spinner, Textarea, cx } from '../components/ui';
import { Reveal } from '../components/motion';

interface Detail {
  therapist: Therapist;
  slots: Slot[];
  reviews: { rating: number; comment: string; createdAt: string; author: string }[];
}

export default function TherapistProfile() {
  const { slug } = useParams();
  const { user } = useAuth();
  const { data: meta } = useMeta();
  const navigate = useNavigate();
  const location = useLocation();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['therapist', slug], queryFn: () => api<Detail>(`/therapists/${slug}`) });

  const days = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const s of data?.slots ?? []) {
      if (s.status !== 'open') continue;
      const k = dayKey(s.startsAt);
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.entries()];
  }, [data]);

  const [day, setDay] = useState<string | null>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [modeChoice, setMode] = useState<SessionMode | null>(null);
  const modes = data?.therapist.sessionModes ?? ['online'];
  const sessionMode: SessionMode = modeChoice && modes.includes(modeChoice) ? modeChoice : modes[0];
  const activeDay = day ?? days[0]?.[0] ?? null;
  const daySlots = days.find(([k]) => k === activeDay)?.[1] ?? [];
  const chosen = data?.slots.find((s) => s.id === slotId);

  const book = useMutation({
    mutationFn: () => post<{ booking: Booking; checkout: Checkout }>('/bookings', { slotId, note: note || undefined, sessionMode }),
    onSuccess: (r) => navigate(`/checkout/${r.booking.id}`, { state: r }),
    onError: () => {
      setSlotId(null);
      refetch();
    }
  });

  if (isLoading)
    return (
      <div className="min-h-[70vh] grid place-items-center">
        <Spinner className="size-6" />
      </div>
    );
  if (error || !data)
    return (
      <div className="max-w-xl mx-auto px-5 pt-40 text-center">
        <h1 className="text-3xl font-medium">This profile isn't available.</h1>
        <Link to="/therapists" className="mt-6 inline-block underline">
          Back to all therapists
        </Link>
      </div>
    );

  const t = data.therapist;
  const onContinue = () => {
    if (!user) return navigate(`/auth?mode=signup&next=${encodeURIComponent(location.pathname)}`);
    book.mutate();
  };

  return (
    <div className="max-w-[1220px] mx-auto px-5 sm:px-10 pt-28 pb-10">
      <Link to="/therapists" className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" /> All therapists
      </Link>
      <div className="mt-6 grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-10 items-start">
        <div>
          <div className="flex flex-col sm:flex-row gap-6 sm:items-end">
            <motion.div layoutId={`photo-${t.id}`} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="size-36 sm:size-44 shrink-0 rounded-[32px] overflow-hidden bg-sand shadow-xl">
              <Photo src={t.photoUrl} name={t.displayName} alt={t.displayName} className="size-full" />
            </motion.div>
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-400">
                <BadgeCheck className="size-4" /> Verified by Aetheria
              </div>
              <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="mt-2 text-4xl sm:text-5xl font-medium tracking-[-0.04em]">
                {t.displayName}
              </motion.h1>
              <p className="mt-2 text-ink-soft">{t.title}</p>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {t.rating != null && (
                  <span className="flex items-center gap-1">
                    <Star className="size-4 fill-amber text-amber" /> {t.rating.toFixed(1)} <span className="text-ink-soft">({t.reviewCount} reviews)</span>
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <GraduationCap className="size-4 text-ink-soft" /> {t.experienceYears} years
                </span>
                <span className="flex items-center gap-1.5">
                  <Globe className="size-4 text-ink-soft" /> {t.languages.join(', ')}
                </span>
                {(t.locality || t.city) && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="size-4 text-amber" /> {[t.locality, t.city].filter(Boolean).join(', ')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <Reveal className="mt-12">
            <Eyebrow>About</Eyebrow>
            <p className="mt-4 text-lg leading-relaxed whitespace-pre-line">{t.bio || 'This therapist has not written a bio yet.'}</p>
          </Reveal>
          <Reveal className="mt-10 grid sm:grid-cols-2 gap-4" delay={0.05}>
            <InfoBlock title="Focus areas" items={t.focusAreas} />
            <InfoBlock title="Approaches" items={t.approaches} />
          </Reveal>
          <Reveal className="mt-4" delay={0.08}>
            <div className="rounded-3xl bg-surface/60 border border-ink/8 p-5 text-sm">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-soft">Where you'll meet</div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {t.sessionModes.includes('in_person') && (
                  <div className="flex gap-3">
                    <span className="size-9 shrink-0 grid place-items-center rounded-2xl bg-amber/12 text-amber-deep">
                      <MapPin className="size-4" />
                    </span>
                    <div>
                      <div className="font-semibold">In person</div>
                      <div className="text-ink-soft">{practiceAddress(t)}</div>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(practiceAddress(t))}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-deep hover:underline"
                      >
                        <Navigation className="size-3" /> Directions
                      </a>
                    </div>
                  </div>
                )}
                {t.sessionModes.includes('online') && (
                  <div className="flex gap-3">
                    <span className="size-9 shrink-0 grid place-items-center rounded-2xl bg-sage/15 text-sage">
                      <Globe2 className="size-4" />
                    </span>
                    <div>
                      <div className="font-semibold">Online</div>
                      <div className="text-ink-soft">Encrypted video from anywhere in India.</div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Reveal>
          <Reveal className="mt-4" delay={0.1}>
            <div className="rounded-3xl bg-surface/60 border border-ink/8 p-5 text-sm">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-soft">Registration</div>
              <div className="mt-2 font-semibold">
                {t.licenseBody || '—'} {t.licenseNumber && <span className="font-mono font-normal text-ink-soft">· {t.licenseNumber}</span>}
              </div>
            </div>
          </Reveal>

          {data.reviews.length > 0 && (
            <Reveal className="mt-12">
              <Eyebrow>What clients say</Eyebrow>
              <div className="mt-5 grid sm:grid-cols-2 gap-4">
                {data.reviews.map((r, i) => (
                  <div key={i} className="rounded-3xl bg-surface/60 border border-ink/8 p-5">
                    <div className="flex gap-0.5">
                      {Array.from({ length: 5 }, (_, s) => (
                        <Star key={s} className={cx('size-3.5', s < r.rating ? 'fill-amber text-amber' : 'text-ink/20')} />
                      ))}
                    </div>
                    <p className="mt-3 text-sm leading-relaxed">“{r.comment}”</p>
                    <div className="mt-3 text-xs text-ink-soft">— {r.author}</div>
                  </div>
                ))}
              </div>
            </Reveal>
          )}
        </div>

        {/* Booking panel */}
        <motion.aside
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="min-w-0 lg:sticky lg:top-24 rounded-[32px] bg-surface/75 backdrop-blur-xl border border-ink/10 p-6 sm:p-7 shadow-[0_30px_80px_-40px_rgba(39,38,36,.45)]"
        >
          <div className="flex items-baseline justify-between">
            <div className="text-3xl font-semibold tracking-tight">{inr(t.feePaise)}</div>
            <div className="text-sm text-ink-soft flex items-center gap-1">
              <Clock className="size-3.5" /> {t.sessionMinutes} min · {sessionMode === 'in_person' ? 'in person' : 'video'}
            </div>
          </div>
          {modes.length > 1 && (
            <div className="mt-5 grid grid-cols-2 gap-1 rounded-2xl bg-ink/5 p-1" role="radiogroup" aria-label="How would you like to meet?">
              {(['in_person', 'online'] as const).map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={sessionMode === m}
                  onClick={() => setMode(m)}
                  className={cx('focus-ring relative flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold cursor-pointer', sessionMode === m ? 'text-cream' : 'text-ink-soft hover:text-ink')}
                >
                  {sessionMode === m && <motion.span layoutId="mode-pill" className="absolute inset-0 rounded-xl bg-ink" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                  {m === 'in_person' ? <MapPin className="relative size-4" /> : <Video className="relative size-4" />}
                  <span className="relative">{m === 'in_person' ? 'In person' : 'Video'}</span>
                </button>
              ))}
            </div>
          )}
          <AnimatePresence initial={false}>
            {sessionMode === 'in_person' && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="mt-3 flex gap-2 rounded-2xl bg-amber/10 p-3 text-xs">
                  <MapPin className="size-4 shrink-0 text-amber-deep" />
                  <span>
                    At their practice: <strong>{practiceAddress(t)}</strong>
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="mt-6 text-xs font-semibold flex justify-between">
            <span>Choose a time</span>
            <span className="text-ink-soft font-normal">Times in {timezoneLabel()}</span>
          </div>

          {days.length === 0 ? (
            <div className="mt-4 rounded-2xl bg-sand p-6 text-center text-sm text-ink-soft">
              <CalendarX className="size-5 mx-auto mb-2" />
              No open slots in the next 30 days. Please check back soon.
            </div>
          ) : (
            <>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:thin]">
                {days.map(([k, s]) => (
                  <button
                    key={k}
                    onClick={() => {
                      setDay(k);
                      setSlotId(null);
                    }}
                    className={cx(
                      'focus-ring relative shrink-0 rounded-2xl px-3.5 py-2.5 text-left cursor-pointer transition-colors',
                      activeDay === k ? 'text-cream' : 'bg-sand hover:bg-linen'
                    )}
                  >
                    {activeDay === k && <motion.span layoutId="day-pill" className="absolute inset-0 rounded-2xl bg-ink" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                    <span className="relative block text-xs font-semibold">{relativeDay(s[0].startsAt)}</span>
                    <span className={cx('relative block text-[10px]', activeDay === k ? 'text-cream/60' : 'text-ink-soft')}>{s.length} open</span>
                  </button>
                ))}
              </div>
              <AnimatePresence mode="wait">
                <motion.div key={activeDay} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-3 grid grid-cols-3 gap-2">
                  {daySlots.map((s, i) => (
                    <motion.button
                      key={s.id}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: i * 0.03 }}
                      onClick={() => setSlotId(s.id)}
                      className={cx(
                        'focus-ring rounded-xl border py-2.5 text-sm font-semibold transition-colors cursor-pointer',
                        slotId === s.id ? 'bg-amber border-amber text-white' : 'border-ink/12 hover:border-ink/40'
                      )}
                    >
                      {fmtTime(s.startsAt)}
                    </motion.button>
                  ))}
                </motion.div>
              </AnimatePresence>
            </>
          )}

          <AnimatePresence>
            {chosen && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="pt-5">
                  <Field label="Anything you'd like them to know? (optional)" hint="Only your therapist will see this.">
                    <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="e.g. I've been struggling with sleep since changing jobs." />
                  </Field>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {book.error && <p className="mt-4 text-sm text-red-700 dark:text-red-400">{(book.error as Error).message}</p>}
          {user?.role === 'therapist' || user?.role === 'admin' ? (
            <p className="mt-6 text-sm text-ink-soft">Booking is available from a client account.</p>
          ) : (
            <Button className="mt-6 w-full" size="lg" disabled={!slotId} loading={book.isPending} onClick={onContinue}>
              {chosen ? `Continue · ${relativeDay(chosen.startsAt)}, ${fmtTime(chosen.startsAt)}` : 'Select a time'}
            </Button>
          )}
          <div className="mt-4 flex items-start gap-2 text-[11px] text-ink-soft">
            <Lock className="size-3.5 shrink-0 mt-0.5" />
            <span>
              Secure payment via Razorpay. Your slot is held for {meta?.slotHoldMinutes ?? 10} minutes. Free cancellation up to {meta?.cancellationWindowHours ?? 24}h before.
            </span>
          </div>
        </motion.aside>
      </div>
    </div>
  );
}

function InfoBlock({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-3xl bg-surface/60 border border-ink/8 p-5">
      <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-soft">{title}</div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {items.length ? (
          items.map((i) => (
            <span key={i} className="rounded-full bg-sand px-3 py-1.5 text-xs font-medium">
              {i}
            </span>
          ))
        ) : (
          <span className="text-sm text-ink-soft">—</span>
        )}
      </div>
    </div>
  );
}
