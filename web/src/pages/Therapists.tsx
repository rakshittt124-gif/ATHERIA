import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { Globe2, MapPin, Search, SlidersHorizontal, Users, X } from 'lucide-react';
import { api } from '../lib/api';
import { useMeta } from '../lib/meta';
import type { Origin, Therapist } from '../lib/types';
import { Eyebrow, Input, cx } from '../components/ui';
import { SplitText } from '../components/motion';
import { TherapistCard, TherapistCardSkeleton } from '../components/TherapistCard';
import { LocationSearch } from '../components/LocationSearch';
import { NearbyRadar } from '../components/NearbyRadar';
import { ApiError } from '../lib/api';
import { fmtDistance } from '../lib/format';

const RADII = ['5', '10', '25', '50', ''];
const MODES = [
  { value: '', label: 'Any', icon: Users },
  { value: 'in_person', label: 'In person', icon: MapPin },
  { value: 'online', label: 'Online', icon: Globe2 }
];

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
  const near = params.get('near') ?? '';
  const lat = params.get('lat');
  const lng = params.get('lng');
  const hasLocation = !!near || !!(lat && lng);
  const radius = params.get('radius') ?? (hasLocation ? '25' : '');
  const mode = params.get('mode') ?? '';
  const [place, setPlace] = useState(near);
  const [hovered, setHovered] = useState<string | null>(null);
  useEffect(() => setPlace(near), [near]);

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (!v || v === 'All') next.delete(k);
    else next.set(k, v);
    setParams(next, { replace: true });
  };
  const setMany = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === '') next.delete(k);
      else next.set(k, v);
    }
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
  if (near) query.set('near', near);
  if (lat && lng) {
    query.set('lat', lat);
    query.set('lng', lng);
  }
  if (hasLocation && radius && radius !== 'any') query.set('radiusKm', radius);
  if (mode) query.set('mode', mode);
  if (params.get('sort') || !hasLocation) query.set('sort', sort);

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ['therapists', query.toString()],
    queryFn: () => api<{ therapists: Therapist[]; origin: Origin | null }>(`/therapists?${query}`),
    placeholderData: keepPreviousData,
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2
  });
  const placeError = error instanceof ApiError && error.code === 'place_not_found' ? error.message : null;
  const list = placeError ? [] : (data?.therapists ?? []);
  const origin = placeError ? null : (data?.origin ?? null);
  const activeFilters = [focus !== 'All', language !== 'All', !!maxFee, !!dq, hasLocation, !!mode].filter(Boolean).length;
  const sortValue = params.get('sort') ?? (hasLocation ? 'distance' : 'soonest');

  return (
    <div className="max-w-[1220px] mx-auto px-5 sm:px-10 pt-32 pb-10">
      <Eyebrow>Directory</Eyebrow>
      <SplitText text="Find someone who gets it." className="mt-4 text-4xl sm:text-6xl font-medium tracking-[-0.045em]" />
      <p className="mt-4 text-ink-soft max-w-xl">
        Every therapist here has been credential-checked. Search near you to meet in person, or see anyone in India online. Fees are set by them and shown in full.
      </p>

      <section className="mt-10 rounded-[32px] border border-ink/8 bg-surface/60 p-4 sm:p-6" aria-label="Search by location">
        <div className="grid gap-6 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_300px] lg:items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <MapPin className="size-4 text-amber" /> Find therapists near you
            </div>
            <LocationSearch
              className="mt-3"
              value={place}
              onChange={setPlace}
              onSubmit={(v) => setMany({ near: v, lat: null, lng: null, sort: null })}
              onLocate={(loc) => setMany({ lat: String(loc.lat), lng: String(loc.lng), near: null, sort: null })}
              onClear={() => {
                setPlace('');
                setMany({ near: null, lat: null, lng: null, radius: null, sort: null });
              }}
            />
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Segmented
                label="Distance"
                value={hasLocation && radius !== 'any' ? radius : ''}
                disabled={!hasLocation}
                onChange={(v) => set('radius', v === '' ? 'any' : v)}
                options={RADII.map((r) => ({ value: r, label: r ? `${r} km` : 'Any' }))}
                id="radius"
              />
              <Segmented label="How you'll meet" value={mode} onChange={(v) => set('mode', v)} options={MODES} id="mode" />
            </div>
            <AnimatePresence mode="wait">
              {placeError ? (
                <motion.p key="err" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="alert" className="mt-4 text-sm text-red-700 dark:text-red-400">
                  {placeError}
                </motion.p>
              ) : origin ? (
                <motion.p key={origin.label + radius} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 text-sm text-ink-soft">
                  <span className="font-semibold text-ink">{list.length}</span> therapist{list.length === 1 ? '' : 's'}{' '}
                  {radius && radius !== 'any' ? `within ${radius} km of ` : 'nearest to '}
                  <span className="font-semibold text-ink">{origin.precision === 'device' ? 'your location' : origin.label}</span>
                  {origin.precision === 'pin-area' && ' (approximate area)'}
                  {list[0]?.distanceKm != null && <> · closest is {fmtDistance(list[0].distanceKm)} away</>}
                </motion.p>
              ) : (
                <motion.div key="cities" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-ink-soft">Popular:</span>
                  {(meta?.cities ?? []).slice(0, 8).map((c) => (
                    <button
                      key={c.city}
                      onClick={() => setMany({ near: c.city, lat: null, lng: null })}
                      className="focus-ring rounded-full border border-ink/10 px-3 py-1.5 font-medium hover:border-amber hover:text-amber-deep transition cursor-pointer"
                    >
                      {c.city} <span className="text-ink-soft">{c.count}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="hidden sm:block">
            <AnimatePresence mode="wait">
              {origin ? (
                <motion.div key="radar" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
                  <NearbyRadar origin={origin} therapists={list} radiusKm={radius && radius !== 'any' ? Number(radius) : null} hovered={hovered} onHover={setHovered} className="max-w-[300px] mx-auto" />
                </motion.div>
              ) : (
                <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative mx-auto max-w-[300px] aspect-square grid place-items-center">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="absolute rounded-full border border-dashed border-ink/12" style={{ inset: `${8 + i * 14}%` }} />
                  ))}
                  <span className="absolute inset-[8%] rounded-full animate-[spin_9s_linear_infinite] bg-[conic-gradient(from_0deg,transparent_0deg,transparent_300deg,rgba(230,107,31,.18)_360deg)]" />
                  <p className="relative max-w-[170px] text-center text-xs text-ink-soft">Add your area to see who practises close by.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>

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
              value={sortValue}
              onChange={(v) => set('sort', v)}
              options={[...(hasLocation ? ['distance'] : []), 'soonest', 'fee_asc', 'fee_desc', 'experience']}
              label="Sort"
              render={(v) => ({ distance: 'Nearest first', soonest: 'Soonest available', fee_asc: 'Fee: low to high', fee_desc: 'Fee: high to low', experience: 'Most experienced' })[v] ?? v}
            />
          </div>
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {['All', ...(meta?.focusAreas ?? [])].map((f) => (
            <button
              key={f}
              onClick={() => set('focus', f)}
              className={cx('focus-ring relative shrink-0 rounded-full px-4 py-2 text-sm font-medium cursor-pointer', focus === f ? 'text-cream' : 'bg-surface/60 border border-ink/10 hover:border-ink/30')}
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
              setPlace('');
              setParams({}, { replace: true });
            }}
          >
            <X className="size-3.5" /> Clear filters
          </button>
        )}
      </div>

      {error && !placeError ? (
        <p className="mt-10 text-red-700 dark:text-red-400">{(error as Error).message}</p>
      ) : (
        <motion.div layout className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {isLoading ? (
            Array.from({ length: 6 }, (_, i) => <TherapistCardSkeleton key={i} />)
          ) : (
            <AnimatePresence mode="popLayout">
              {list.map((t, i) => (
                <TherapistCard key={t.id} t={t} index={i} highlighted={hovered === t.id} onHover={(on) => setHovered(on ? t.id : null)} />
              ))}
            </AnimatePresence>
          )}
        </motion.div>
      )}
      {!isLoading && list.length === 0 && (!error || placeError) && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-10 rounded-3xl border border-dashed border-ink/20 p-12 text-center">
          <div className="text-lg font-semibold">{origin ? 'No one matches close enough yet.' : 'No therapists match those filters yet.'}</div>
          <p className="text-ink-soft mt-2">
            {origin
              ? 'Try a wider distance, or switch to online sessions to see therapists anywhere in India.'
              : 'Try a different language or concern — or clear filters to see everyone.'}
          </p>
          {origin && (
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {radius !== 'any' && <button onClick={() => set('radius', 'any')} className="focus-ring rounded-full bg-ink text-cream px-4 py-2 text-sm font-semibold cursor-pointer">Any distance</button>}
              <button onClick={() => setMany({ near: null, lat: null, lng: null, radius: null, mode: 'online' })} className="focus-ring rounded-full border border-ink/15 px-4 py-2 text-sm font-semibold cursor-pointer">See online therapists</button>
            </div>
          )}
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
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        className="focus-ring appearance-none h-[46px] rounded-full border border-ink/12 bg-surface/70 pl-4 pr-9 text-sm font-medium cursor-pointer"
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

function Segmented({
  value,
  onChange,
  options,
  label,
  id,
  disabled
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string; icon?: typeof MapPin }[];
  label: string;
  id: string;
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('flex min-w-0 max-w-full flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-2', disabled && 'opacity-45 pointer-events-none')}>
      <span className="text-xs text-ink-soft">{label}</span>
      <div className="flex max-w-full overflow-x-auto rounded-full bg-ink/5 p-1 [scrollbar-width:none]">
        {options.map((o) => {
          const on = value === o.value;
          return (
            <button
              key={o.value || 'any'}
              role="radio"
              aria-checked={on}
              disabled={disabled}
              onClick={() => onChange(o.value)}
              className={cx('focus-ring relative inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors', on ? 'text-cream' : 'text-ink-soft hover:text-ink')}
            >
              {on && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              {o.icon && <o.icon className="relative size-3.5" />}
              <span className="relative whitespace-nowrap">{o.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
