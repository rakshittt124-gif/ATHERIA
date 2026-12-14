import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, BadgeCheck, CalendarPlus, Clock, Globe2, MapPin, Trash2, Wallet } from 'lucide-react';
import { api, del, post, put } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import type { SessionMode, Slot, TherapistPrivate } from '../../lib/types';
import { dayKey, fmtDay, fmtTime, inr, relativeDay, timezoneLabel } from '../../lib/format';
import { Button, Field, Input, Spinner, StatusPill, Textarea, cx } from '../../components/ui';
import { Counter } from '../../components/motion';
import { BookingRow } from './BookingRow';
import { useBookings } from './ClientHome';

function VerificationBanner({ p }: { p: TherapistPrivate }) {
  if (p.verificationStatus === 'verified')
    return (
      <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900 dark:bg-emerald-400/10 dark:border-emerald-400/25 dark:text-emerald-200">
        <BadgeCheck className="size-4" /> Your profile is verified and visible to clients.{' '}
        <Link to={`/therapists/${p.slug}`} className="underline font-semibold">View public profile</Link>
      </div>
    );
  return (
    <div className="flex items-start gap-2 rounded-2xl bg-amber/10 border border-amber/30 px-4 py-3 text-sm">
      <AlertTriangle className="size-4 text-amber-deep shrink-0 mt-0.5" />
      <div>
        {p.verificationStatus === 'pending' ? (
          <>
            <strong>Under review.</strong> Complete your profile with your registration body and number. Our team verifies credentials before your profile goes live.
          </>
        ) : (
          <>
            <strong>Not approved.</strong> {p.verificationNote ?? 'Please update your credentials and save to resubmit.'}
          </>
        )}
      </div>
    </div>
  );
}

export function TherapistHome() {
  const { therapistProfile } = useAuth();
  const { data, isLoading } = useBookings();
  const earnings = useQuery({
    queryKey: ['earnings'],
    queryFn: () => api<{ earnedPaise: number; upcomingPaise: number; completed: number; upcoming: number; cancelled: number }>('/therapist/earnings')
  });
  if (isLoading || !therapistProfile) return <Spinner />;
  const upcoming = (data?.bookings ?? []).filter((b) => b.status === 'confirmed' && new Date(b.endsAt) > new Date()).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const recent = (data?.bookings ?? []).filter((b) => !upcoming.includes(b)).slice(0, 10);
  const e = earnings.data;

  return (
    <div className="space-y-10">
      <VerificationBanner p={therapistProfile} />
      <div className="grid sm:grid-cols-3 gap-4">
        <Stat icon={<Wallet className="size-4" />} label="Earned (completed sessions)" value={<Counter to={(e?.earnedPaise ?? 0) / 100} prefix="₹" />} sub={`${e?.completed ?? 0} sessions`} dark />
        <Stat icon={<Clock className="size-4" />} label="Booked, not yet held" value={<Counter to={(e?.upcomingPaise ?? 0) / 100} prefix="₹" />} sub={`${e?.upcoming ?? 0} upcoming`} />
        <Stat icon={<CalendarPlus className="size-4" />} label="Your fee" value={inr(therapistProfile.feePaise)} sub={`You receive 90% · ${therapistProfile.sessionMinutes} min`} />
      </div>
      <section>
        <h2 className="text-xl font-semibold">Upcoming sessions</h2>
        {upcoming.length === 0 ? (
          <p className="mt-4 text-ink-soft">
            Nothing booked yet. <Link to="/dashboard/availability" className="underline">Open some slots</Link> so clients can find you.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">{upcoming.map((b, i) => <BookingRow key={b.id} b={b} perspective="therapist" index={i} />)}</ul>
        )}
      </section>
      {recent.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold">Recent</h2>
          <ul className="mt-4 space-y-3">{recent.map((b, i) => <BookingRow key={b.id} b={b} perspective="therapist" index={i} />)}</ul>
        </section>
      )}
      <p className="text-xs text-ink-soft">
        Payouts: when your Razorpay linked account ID is on your profile, your 90% share is routed to it automatically and released 24 hours after each session.
      </p>
    </div>
  );
}

function Stat({ icon, label, value, sub, dark }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub: string; dark?: boolean }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className={cx('rounded-3xl p-6', dark ? 'keep-dark panel-lift bg-ink text-cream' : 'bg-surface/60 border border-ink/8')}>
      <div className={cx('flex items-center gap-2 text-xs', dark ? 'text-cream/60' : 'text-ink-soft')}>
        <span className="text-amber">{icon}</span> {label}
      </div>
      <div className="mt-4 text-3xl font-semibold tracking-tight">{value}</div>
      <div className={cx('mt-1 text-xs', dark ? 'text-cream/50' : 'text-ink-soft')}>{sub}</div>
    </motion.div>
  );
}

const TIMES = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'];

export function TherapistAvailability() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['my-slots'], queryFn: () => api<{ slots: Slot[] }>('/therapist/slots') });
  const days = useMemo(
    () =>
      Array.from({ length: 21 }, (_, i) => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() + i);
        return d;
      }),
    []
  );
  const [selDays, setSelDays] = useState<Set<number>>(new Set());
  const [selTimes, setSelTimes] = useState<Set<string>>(new Set(['18:00', '19:00']));
  const toggle = <T,>(set: Set<T>, v: T) => {
    const n = new Set(set);
    n.has(v) ? n.delete(v) : n.add(v);
    return n;
  };
  const starts = useMemo(() => {
    const out: string[] = [];
    for (const di of selDays) {
      for (const t of selTimes) {
        const [h, m] = t.split(':').map(Number);
        const d = new Date(days[di]);
        d.setHours(h, m, 0, 0);
        if (d.getTime() > Date.now() + 30 * 60000) out.push(d.toISOString());
      }
    }
    return out;
  }, [selDays, selTimes, days]);

  const create = useMutation({
    mutationFn: () => post<{ created: number; skipped: number }>('/therapist/slots', { startsAt: starts }),
    onSuccess: (r) => {
      toast('success', `Opened ${r.created} slot${r.created === 1 ? '' : 's'}${r.skipped ? ` (${r.skipped} overlapped and were skipped)` : ''}.`);
      setSelDays(new Set());
      qc.invalidateQueries({ queryKey: ['my-slots'] });
    },
    onError: (e) => toast('error', (e as Error).message)
  });
  const remove = useMutation({
    mutationFn: (id: string) => del(`/therapist/slots/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-slots'] }),
    onError: (e) => toast('error', (e as Error).message)
  });

  const grouped = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of data?.slots ?? []) m.set(dayKey(s.startsAt), [...(m.get(dayKey(s.startsAt)) ?? []), s]);
    return [...m.entries()];
  }, [data]);

  return (
    <div className="grid lg:grid-cols-[1fr_1fr] gap-10">
      <section className="rounded-3xl bg-surface/60 border border-ink/8 p-6">
        <h2 className="text-xl font-semibold">Open new slots</h2>
        <p className="text-sm text-ink-soft mt-1">Pick days and times ({timezoneLabel()}). Each slot uses your session length.</p>
        <div className="mt-5 text-xs font-semibold">Days</div>
        <div className="mt-2 grid grid-cols-7 gap-1.5">
          {days.map((d, i) => (
            <button
              key={i}
              onClick={() => setSelDays(toggle(selDays, i))}
              className={cx('rounded-xl py-2 text-center transition-colors cursor-pointer', selDays.has(i) ? 'bg-ink text-cream' : 'bg-sand hover:bg-linen')}
            >
              <div className="text-[10px] opacity-60">{d.toLocaleDateString('en-IN', { weekday: 'short' })}</div>
              <div className="text-sm font-semibold">{d.getDate()}</div>
            </button>
          ))}
        </div>
        <div className="mt-5 text-xs font-semibold">Start times</div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {TIMES.map((t) => (
            <button key={t} onClick={() => setSelTimes(toggle(selTimes, t))} className={cx('rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer', selTimes.has(t) ? 'bg-amber text-white' : 'bg-sand hover:bg-linen')}>
              {t}
            </button>
          ))}
        </div>
        <Button className="mt-6 w-full" disabled={!starts.length} loading={create.isPending} onClick={() => create.mutate()}>
          Open {starts.length} slot{starts.length === 1 ? '' : 's'}
        </Button>
      </section>
      <section>
        <h2 className="text-xl font-semibold">Your schedule</h2>
        {isLoading ? (
          <Spinner />
        ) : grouped.length === 0 ? (
          <p className="mt-4 text-ink-soft">No slots yet.</p>
        ) : (
          <div className="mt-4 space-y-5">
            {grouped.map(([k, slots]) => (
              <div key={k}>
                <div className="text-xs font-semibold text-ink-soft">{relativeDay(slots[0].startsAt)} · {fmtDay(slots[0].startsAt)}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <AnimatePresence>
                    {slots.map((s) => (
                      <motion.div key={s.id} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="group flex items-center gap-2 rounded-full border border-ink/10 bg-surface/70 pl-3 pr-1.5 py-1.5 text-sm">
                        <span className="font-semibold">{fmtTime(s.startsAt)}</span>
                        <StatusPill status={s.booking ? 'booked' : s.status} />
                        {s.booking ? (
                          <span className="text-xs text-ink-soft pr-2">{s.booking.clientName}</span>
                        ) : (
                          <button onClick={() => remove.mutate(s.id)} className="size-6 grid place-items-center rounded-full hover:bg-red-50 dark:hover:bg-red-400/10 text-ink-soft hover:text-red-700 dark:text-red-400 cursor-pointer" aria-label="Remove slot">
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

const csv = (a: string[]) => a.join(', ');
const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

export function TherapistProfileEditor() {
  const { therapistProfile: p, refresh } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [form, setForm] = useState(() =>
    p
      ? {
          displayName: p.displayName, title: p.title, bio: p.bio, focusAreas: csv(p.focusAreas), languages: csv(p.languages), approaches: csv(p.approaches),
          experienceYears: String(p.experienceYears), fee: String(p.feePaise / 100), sessionMinutes: String(p.sessionMinutes),
          licenseBody: p.licenseBody, licenseNumber: p.licenseNumber, photoUrl: p.photoUrl ?? '', razorpayAccountId: p.razorpayAccountId ?? '',
          city: p.city ?? '', locality: p.locality ?? '', pincode: p.pincode ?? '', clinicAddress: p.clinicAddress ?? '',
          sessionModes: (p.sessionModes ?? ['online']) as SessionMode[]
        }
      : null
  );
  const save = useMutation({
    mutationFn: () =>
      put('/therapist/profile', {
        displayName: form!.displayName, title: form!.title, bio: form!.bio,
        focusAreas: list(form!.focusAreas), languages: list(form!.languages), approaches: list(form!.approaches),
        experienceYears: Number(form!.experienceYears), feePaise: Math.round(Number(form!.fee) * 100), sessionMinutes: Number(form!.sessionMinutes),
        licenseBody: form!.licenseBody, licenseNumber: form!.licenseNumber, photoUrl: form!.photoUrl, razorpayAccountId: form!.razorpayAccountId,
        city: form!.city, locality: form!.locality, pincode: form!.pincode, clinicAddress: form!.clinicAddress, sessionModes: form!.sessionModes
      }),
    onSuccess: () => {
      toast('success', 'Profile saved.');
      refresh();
      qc.invalidateQueries({ queryKey: ['therapists'] });
    },
    onError: (e) => toast('error', (e as Error).message)
  });
  if (!p || !form) return <Spinner />;
  const f = (k: Exclude<keyof typeof form, 'sessionModes'>) => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="max-w-3xl space-y-8"
    >
      <VerificationBanner p={p} />
      <div className="flex items-center gap-3">
        <span className="text-sm text-ink-soft">Status:</span> <StatusPill status={p.verificationStatus} />
      </div>
      <fieldset className="grid sm:grid-cols-2 gap-4">
        <Field label="Display name"><Input {...f('displayName')} required /></Field>
        <Field label="Professional title" hint="e.g. Clinical Psychologist"><Input {...f('title')} required /></Field>
        <div className="sm:col-span-2">
          <Field label="About you" hint="Write to a future client: who you help and how you work."><Textarea {...f('bio')} rows={6} maxLength={2000} /></Field>
        </div>
        <Field label="Focus areas" hint="Comma separated, e.g. Anxiety & Overthinking, Burnout & Overwhelm"><Input {...f('focusAreas')} /></Field>
        <Field label="Approaches" hint="e.g. CBT, EMDR, IFS"><Input {...f('approaches')} /></Field>
        <Field label="Languages" hint="Comma separated"><Input {...f('languages')} /></Field>
        <Field label="Photo URL" hint="An https link to a professional headshot"><Input {...f('photoUrl')} type="url" /></Field>
      </fieldset>
      <fieldset className="grid sm:grid-cols-3 gap-4">
        <Field label="Fee per session (₹)" hint={form.fee ? `You receive ${inr(Math.round(Number(form.fee) * 90))}` : undefined}><Input {...f('fee')} type="number" min={100} step={50} required /></Field>
        <Field label="Session length (min)"><Input {...f('sessionMinutes')} type="number" min={20} max={120} required /></Field>
        <Field label="Years of experience"><Input {...f('experienceYears')} type="number" min={0} max={70} required /></Field>
      </fieldset>
      <fieldset className="grid sm:grid-cols-2 gap-4 rounded-3xl bg-sand/70 p-5">
        <legend className="px-2 text-xs font-semibold">Where you practise</legend>
        <div className="sm:col-span-2">
          <div className="text-sm font-medium">How do you see clients?</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {([
              ['online', 'Online video', Globe2],
              ['in_person', 'In person at my clinic', MapPin]
            ] as const).map(([m, label, Icon]) => {
              const on = form.sessionModes.includes(m);
              return (
                <button
                  type="button"
                  key={m}
                  aria-pressed={on}
                  onClick={() => {
                    const next = on ? form.sessionModes.filter((x) => x !== m) : [...form.sessionModes, m];
                    if (next.length) setForm({ ...form, sessionModes: next });
                  }}
                  className={cx('focus-ring inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold cursor-pointer transition-colors', on ? 'bg-ink text-cream border-ink' : 'border-ink/15 hover:border-ink/40')}
                >
                  <Icon className="size-4" /> {label}
                </button>
              );
            })}
          </div>
        </div>
        <Field label="City" hint="Clients searching near this city will find you."><Input {...f('city')} placeholder="e.g. Bengaluru" /></Field>
        <Field label="Area / locality"><Input {...f('locality')} placeholder="e.g. Indiranagar" /></Field>
        <Field label="PIN code"><Input {...f('pincode')} inputMode="numeric" maxLength={6} pattern="[1-9][0-9]{5}" placeholder="560038" /></Field>
        <Field
          label={form.sessionModes.includes('in_person') ? 'Clinic address' : 'Clinic address (only shown if you see people in person)'}
          hint="Shared with clients on your profile and their booking."
        >
          <Input {...f('clinicAddress')} required={form.sessionModes.includes('in_person')} placeholder="Building, street" />
        </Field>
        <p className="sm:col-span-2 text-xs text-ink-soft flex items-center gap-1.5">
          <MapPin className="size-3.5 text-amber" />
          {p.hasCoordinates ? `On the map near ${[p.locality, p.city].filter(Boolean).join(', ')}.` : 'Not on the map yet. Add your city or PIN code so nearby clients can find you.'}
        </p>
      </fieldset>
      <fieldset className="grid sm:grid-cols-2 gap-4 rounded-3xl bg-sand/70 p-5">
        <legend className="px-2 text-xs font-semibold">Credentials & payouts</legend>
        <Field label="Registration body" hint="e.g. Rehabilitation Council of India"><Input {...f('licenseBody')} /></Field>
        <Field label="Registration number" hint="Changing this sends your profile back for review."><Input {...f('licenseNumber')} /></Field>
        <div className="sm:col-span-2">
          <Field label="Razorpay linked account ID (optional)" hint="acc_XXXXXXXX — from Razorpay Route. Your 90% share is paid here automatically."><Input {...f('razorpayAccountId')} placeholder="acc_" /></Field>
        </div>
      </fieldset>
      <Button type="submit" size="lg" loading={save.isPending}>Save profile</Button>
    </form>
  );
}
