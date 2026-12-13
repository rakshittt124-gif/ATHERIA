import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { api } from '../lib/api';
import { useMeta } from '../lib/meta';
import type { Therapist } from '../lib/types';
import { Eyebrow, Input, cx } from '../components/ui';
import { SplitText } from '../components/motion';
import { TherapistCard, TherapistCardSkeleton } from '../components/TherapistCard';

const FEES = [
  { label: 'Any fee', value: '' },
  { label: 'Up to ₹1,500', value: '150000' },
  { label: 'Up to ₹2,000', value: '200000' },
  { label: 'Up to ₹3,000', value: '300000' }
];

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function Therapists() {
  const [params, setParams] = useSearchParams();
  const { data: meta } = useMeta();
  const focus = params.get('focus') ?? 'All';
  const language = params.get('language') ?? 'All';
  const maxFee = params.get('maxFee') ?? '';
  const sort = params.get('sort') ?? 'soonest';
  const [q, setQ] = useState(params.get('q') ?? '');
  const dq = useDebounced(q);

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (!v || v === 'All') next.delete(k);
    else next.set(k, v);
    setParams(next, { replace: true });
  };
  useEffect(() => {
    set('q', dq);
  }, [dq]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = new URLSearchParams();
  if (focus !== 'All') query.set('focus', focus);
  if (language !== 'All') query.set('language', language);
  if (maxFee) query.set('maxFeePaise', maxFee);
  if (dq) query.set('q', dq);
  query.set('sort', sort);

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ['therapists', query.toString()],
    queryFn: () => api<{ therapists: Therapist[] }>(`/therapists?${query}`),
    placeholderData: keepPreviousData
  });
  const list = data?.therapists ?? [];
  const activeFilters = [focus !== 'All', language !== 'All', !!maxFee, !!dq].filter(Boolean).length;

  return (
    <div className="max-w-[1220px] mx-auto px-5 sm:px-10 pt-32 pb-10">
      <Eyebrow>Directory</Eyebrow>
      <SplitText text="Find someone who gets it." className="mt-4 text-4xl sm:text-6xl font-medium tracking-[-0.045em]" />
      <p className="mt-4 text-ink-soft max-w-xl">Every therapist here has been credential-checked. Fees are set by them and shown in full.</p>

      <div className="sticky top-20 z-30 mt-10 -mx-2 px-2 py-3 bg-cream/80 backdrop-blur-xl rounded-3xl">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-ink-soft" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, approach (e.g. EMDR) or concern" className="pl-11 rounded-full" aria-label="Search therapists" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Select value={language} onChange={(v) => set('language', v)} options={['All', ...(meta?.languages ?? [])]} label="Language" render={(v) => (v === 'All' ? 'Any language' : v)} />
            <Select value={maxFee} onChange={(v) => set('maxFee', v)} options={FEES.map((f) => f.value)} label="Fee" render={(v) => FEES.find((f) => f.value === v)?.label ?? 'Any fee'} />
            <Select
              value={sort}
              onChange={(v) => set('sort', v)}
              options={['soonest', 'fee_asc', 'fee_desc', 'experience']}
              label="Sort"
              render={(v) => ({ soonest: 'Soonest available', fee_asc: 'Fee: low to high', fee_desc: 'Fee: high to low', experience: 'Most experienced' })[v] ?? v}
            />
          </div>
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {['All', ...(meta?.focusAreas ?? [])].map((f) => (
            <button
              key={f}
              onClick={() => set('focus', f)}
              className={cx('focus-ring relative shrink-0 rounded-full px-4 py-2 text-sm font-medium cursor-pointer', focus === f ? 'text-cream' : 'bg-white/60 border border-ink/10 hover:border-ink/30')}
            >
              {focus === f && <motion.span layoutId="focus-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <span className="relative">{f === 'All' ? 'All concerns' : f}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between text-sm text-ink-soft">
        <span className="flex items-center gap-2">
          <SlidersHorizontal className="size-4" />
          {isLoading ? 'Loading…' : `${list.length} therapist${list.length === 1 ? '' : 's'}`}
          {isFetching && !isLoading && <span className="size-1.5 rounded-full bg-amber animate-pulse" />}
        </span>
        {activeFilters > 0 && (
          <button
            className="inline-flex items-center gap-1 font-semibold text-ink hover:text-amber-deep cursor-pointer"
            onClick={() => {
              setQ('');
              setParams({}, { replace: true });
            }}
          >
            <X className="size-3.5" /> Clear filters
          </button>
        )}
      </div>

      {error ? (
        <p className="mt-10 text-red-700">{(error as Error).message}</p>
      ) : (
        <motion.div layout className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {isLoading ? (
            Array.from({ length: 6 }, (_, i) => <TherapistCardSkeleton key={i} />)
          ) : (
            <AnimatePresence mode="popLayout">
              {list.map((t, i) => (
                <TherapistCard key={t.id} t={t} index={i} />
              ))}
            </AnimatePresence>
          )}
        </motion.div>
      )}
      {!isLoading && list.length === 0 && !error && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-10 rounded-3xl border border-dashed border-ink/20 p-12 text-center">
          <div className="text-lg font-semibold">No therapists match those filters yet.</div>
          <p className="text-ink-soft mt-2">Try a different language or concern — or clear filters to see everyone.</p>
        </motion.div>
      )}
    </div>
  );
}

function Select({ value, onChange, options, label, render }: { value: string; onChange: (v: string) => void; options: string[]; label: string; render: (v: string) => string }) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="focus-ring appearance-none h-[46px] rounded-full border border-ink/12 bg-white/70 pl-4 pr-9 text-sm font-medium cursor-pointer"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {render(o)}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft text-xs">▾</span>
    </label>
  );
}
