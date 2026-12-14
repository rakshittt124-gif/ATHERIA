import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Download, X } from 'lucide-react';
import { api, post } from '../../lib/api';
import { useToast } from '../../lib/toast';
import type { Booking, TherapistPrivate } from '../../lib/types';
import { fmtDateTime, inr } from '../../lib/format';
import { Avatar, Button, Input, Spinner, StatusPill, cx } from '../../components/ui';
import { Counter } from '../../components/motion';

interface Overview {
  grossPaise: number;
  platformFeePaise: number;
  therapistPayoutPaise: number;
  upcoming: number;
  completed: number;
  cancelled: number;
  clients: number;
  verifiedTherapists: number;
  pendingTherapists: number;
  daily: { day: string; grossPaise: number; platformFeePaise: number }[];
}

export function AdminOverview() {
  const { data, isLoading } = useQuery({ queryKey: ['admin-overview'], queryFn: () => api<Overview>('/admin/overview') });
  if (isLoading || !data) return <Spinner />;
  const max = Math.max(1, ...data.daily.map((d) => d.grossPaise));
  const tiles = [
    { label: 'Gross bookings', value: <Counter to={data.grossPaise / 100} prefix="₹" />, dark: true },
    { label: 'Platform revenue', value: <Counter to={data.platformFeePaise / 100} prefix="₹" /> },
    { label: 'Owed to therapists', value: <Counter to={data.therapistPayoutPaise / 100} prefix="₹" /> },
    { label: 'Clients', value: <Counter to={data.clients} /> },
    { label: 'Verified therapists', value: <Counter to={data.verifiedTherapists} /> },
    { label: 'Awaiting verification', value: <Counter to={data.pendingTherapists} />, alert: data.pendingTherapists > 0 },
    { label: 'Upcoming sessions', value: <Counter to={data.upcoming} /> },
    { label: 'Completed · Cancelled', value: <>{data.completed} · {data.cancelled}</> }
  ];
  return (
    <div className="space-y-8">
      <div className="flex justify-end">
        {!import.meta.env.VITE_PREVIEW && <a href="/api/admin/ledger.csv" className="inline-flex items-center gap-2 h-10 px-4 rounded-full border border-ink/15 text-sm font-semibold hover:bg-ink/5">
          <Download className="size-4" /> Export ledger (CSV)
        </a>}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {tiles.map((t, i) => (
          <motion.div key={t.label} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className={cx('rounded-3xl p-5', t.dark ? 'keep-dark panel-lift bg-ink text-cream' : 'bg-surface/60 border', t.alert ? 'border-amber' : 'border-ink/8')}>
            <div className={cx('text-xs', t.dark ? 'text-cream/60' : 'text-ink-soft')}>{t.label}</div>
            <div className="mt-3 text-2xl font-semibold tracking-tight">{t.value}</div>
          </motion.div>
        ))}
      </div>
      <section className="rounded-3xl bg-surface/60 border border-ink/8 p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Gross bookings, last 30 days</h2>
          <span className="text-xs text-ink-soft">Peak {inr(max)}/day</span>
        </div>
        <div className="mt-6 h-40 flex items-end gap-[3px]" role="img" aria-label="Daily gross bookings over the last 30 days">
          {data.daily.map((d, i) => (
            <div key={d.day} className="group relative flex-1 h-full flex items-end">
              <motion.div
                className="w-full rounded-t-[3px] bg-amber/80 group-hover:bg-amber min-h-[2px]"
                initial={{ height: 0 }}
                animate={{ height: `${(d.grossPaise / max) * 100}%` }}
                transition={{ delay: i * 0.015, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              />
              <div className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 whitespace-nowrap keep-dark rounded-lg bg-ink text-cream text-[11px] px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                {d.day.slice(5)} · {inr(d.grossPaise)}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-ink-soft font-mono">
          <span>{data.daily[0]?.day.slice(5)}</span>
          <span>today</span>
        </div>
      </section>
    </div>
  );
}

export function AdminTherapists() {
  const [status, setStatus] = useState<'pending' | 'verified' | 'rejected' | 'all'>('pending');
  const { data, isLoading } = useQuery({ queryKey: ['admin-therapists', status], queryFn: () => api<{ therapists: (TherapistPrivate & { email: string })[] }>(`/admin/therapists?status=${status}`) });
  return (
    <div>
      <div className="inline-flex rounded-full bg-sand p-1">
        {(['pending', 'verified', 'rejected', 'all'] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={cx('relative px-4 py-1.5 text-sm font-semibold rounded-full capitalize cursor-pointer', status === s ? 'text-cream' : 'text-ink-soft')}>
            {status === s && <motion.span layoutId="admin-filter" className="absolute inset-0 rounded-full bg-ink" />}
            <span className="relative">{s}</span>
          </button>
        ))}
      </div>
      {isLoading ? (
        <Spinner />
      ) : (
        <ul className="mt-6 space-y-3">
          <AnimatePresence>
            {data?.therapists.map((t) => <TherapistReview key={t.id} t={t} />)}
          </AnimatePresence>
          {data?.therapists.length === 0 && <p className="text-ink-soft">Nothing here.</p>}
        </ul>
      )}
    </div>
  );
}

function TherapistReview({ t }: { t: TherapistPrivate & { email: string } }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [note, setNote] = useState('');
  const m = useMutation({
    mutationFn: (status: 'verified' | 'rejected') => post(`/admin/therapists/${t.id}/verification`, { status, note: note || undefined }),
    onSuccess: (_r, s) => {
      toast('success', `${t.displayName} ${s === 'verified' ? 'verified' : 'rejected'}.`);
      qc.invalidateQueries({ queryKey: ['admin-therapists'] });
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (e) => toast('error', (e as Error).message)
  });
  return (
    <motion.li layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }} className="rounded-3xl bg-surface/60 border border-ink/8 p-5">
      <div className="flex flex-col md:flex-row gap-5">
        <div className="flex items-start gap-4 flex-1 min-w-0">
          <Avatar src={t.photoUrl} name={t.displayName} className="size-14" />
          <div className="min-w-0 text-sm">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-base">{t.displayName}</span> <StatusPill status={t.verificationStatus} />
            </div>
            <div className="text-ink-soft">{t.title} · {t.email}</div>
            <div className="mt-2 grid sm:grid-cols-2 gap-x-6 gap-y-1">
              <span><span className="text-ink-soft">Registration:</span> <strong>{t.licenseBody || '—'}</strong> <span className="font-mono">{t.licenseNumber || ''}</span></span>
              <span><span className="text-ink-soft">Fee:</span> {inr(t.feePaise)} · {t.experienceYears} yrs</span>
              <span><span className="text-ink-soft">Payout account:</span> <span className="font-mono">{t.razorpayAccountId || 'not set'}</span></span>
              <span><span className="text-ink-soft">Focus:</span> {t.focusAreas.join(', ') || '—'}</span>
            </div>
            {t.bio && <p className="mt-2 text-ink-soft line-clamp-2">{t.bio}</p>}
          </div>
        </div>
        <div className="md:w-72 space-y-2">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note to therapist (optional)" />
          <div className="flex gap-2">
            <Button size="sm" className="flex-1" icon={<Check className="size-3.5" />} disabled={t.verificationStatus === 'verified'} loading={m.isPending && m.variables === 'verified'} onClick={() => m.mutate('verified')}>
              Verify
            </Button>
            <Button size="sm" variant="ghost" className="flex-1" icon={<X className="size-3.5" />} disabled={t.verificationStatus === 'rejected'} loading={m.isPending && m.variables === 'rejected'} onClick={() => m.mutate('rejected')}>
              Reject
            </Button>
          </div>
        </div>
      </div>
    </motion.li>
  );
}

export function AdminBookings() {
  const { data, isLoading } = useQuery({ queryKey: ['admin-bookings'], queryFn: () => api<{ bookings: Booking[] }>('/admin/bookings') });
  if (isLoading) return <Spinner />;
  return (
    <div className="overflow-x-auto rounded-3xl border border-ink/8 bg-surface/60">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-ink-soft">
          <tr className="border-b border-ink/8">
            {['Reference', 'Session', 'Client', 'Therapist', 'Status', 'Gross', 'Therapist 90%', 'Platform'].map((h) => (
              <th key={h} className="px-4 py-3 font-semibold whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data?.bookings.map((b) => (
            <tr key={b.id} className="border-b border-ink/5 hover:bg-sand/50">
              <td className="px-4 py-3 font-mono text-xs">{b.reference}</td>
              <td className="px-4 py-3 whitespace-nowrap">{fmtDateTime(b.startsAt)}</td>
              <td className="px-4 py-3">{b.client.fullName}</td>
              <td className="px-4 py-3">{b.therapist.displayName}</td>
              <td className="px-4 py-3"><StatusPill status={b.status} /></td>
              <td className="px-4 py-3 tabular-nums">{inr(b.amountPaise)}</td>
              <td className="px-4 py-3 tabular-nums">{inr(b.therapistPayoutPaise)}</td>
              <td className="px-4 py-3 tabular-nums">{inr(b.platformFeePaise)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {data?.bookings.length === 0 && <p className="p-6 text-ink-soft">No bookings yet.</p>}
    </div>
  );
}

export function AdminAudit() {
  const { data, isLoading } = useQuery({ queryKey: ['admin-audit'], queryFn: () => api<{ events: { id: number; action: string; entity: string; entityId: string; actor: string; createdAt: string }[] }>('/admin/audit') });
  if (isLoading) return <Spinner />;
  return (
    <ul className="divide-y divide-ink/8 rounded-3xl border border-ink/8 bg-surface/60">
      {data?.events.map((e) => (
        <li key={e.id} className="px-5 py-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span className="font-mono text-xs text-ink-soft w-40">{new Date(e.createdAt).toLocaleString('en-IN')}</span>
          <span className="font-semibold">{e.action}</span>
          <span className="text-ink-soft">by {e.actor}</span>
          <span className="font-mono text-xs text-ink-soft truncate">{e.entity}:{e.entityId}</span>
        </li>
      ))}
      {data?.events.length === 0 && <li className="p-6 text-ink-soft">No events yet.</li>}
    </ul>
  );
}
