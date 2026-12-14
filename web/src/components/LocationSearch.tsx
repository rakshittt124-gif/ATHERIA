import { useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Crosshair, MapPin, X } from 'lucide-react';
import { useMeta } from '../lib/meta';
import { cx, Spinner } from './ui';

export interface DeviceLocation {
  lat: number;
  lng: number;
}

/** Ask the browser for the device position, rounded to about 100 m so we never send more precision than search needs. */
export function getDeviceLocation(): Promise<DeviceLocation> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('Your browser does not share location.'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: Math.round(p.coords.latitude * 1000) / 1000, lng: Math.round(p.coords.longitude * 1000) / 1000 }),
      (e) =>
        reject(
          new Error(
            e.code === e.PERMISSION_DENIED
              ? 'Location access was blocked. Type your area or PIN code instead.'
              : 'We could not get your location. Type your area or PIN code instead.'
          )
        ),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 }
    );
  });
}

const normalise = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Area / city / PIN code box with keyboard-navigable suggestions and a "use my location" button.
 * `onSubmit` receives typed text; `onLocate` receives device coordinates.
 */
export function LocationSearch({
  value,
  onChange,
  onSubmit,
  onLocate,
  onClear,
  size = 'md',
  autoFocus,
  className
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (v: string) => void;
  onLocate: (loc: DeviceLocation) => void;
  onClear?: () => void;
  size?: 'md' | 'lg';
  autoFocus?: boolean;
  className?: string;
}) {
  const { data: meta } = useMeta();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(() => {
    const q = normalise(value);
    const all = meta?.places ?? [];
    if (!q) return (meta?.cities ?? []).map((c) => c.city).slice(0, 6);
    if (/^\d{1,6}$/.test(q)) return [];
    const starts = all.filter((p) => normalise(p).startsWith(q));
    const contains = all.filter((p) => !starts.includes(p) && normalise(p).includes(q));
    return [...starts, ...contains].slice(0, 7);
  }, [value, meta]);

  const pick = (v: string) => {
    onChange(v);
    onSubmit(v);
    setOpen(false);
    inputRef.current?.blur();
  };

  const locate = async () => {
    setError(null);
    setLocating(true);
    try {
      onLocate(await getDeviceLocation());
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLocating(false);
    }
  };

  const lg = size === 'lg';
  return (
    <div className={cx('relative', className)}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const v = open && suggestions[active] && normalise(value) !== normalise(suggestions[active]) && !/^\d+$/.test(value.trim()) ? suggestions[active] : value;
          if (v.trim()) pick(v.trim());
        }}
        className={cx(
          'group flex items-center gap-1 rounded-full border border-ink/12 bg-surface/80 backdrop-blur transition focus-within:border-amber focus-within:ring-4 focus-within:ring-amber/15',
          lg ? 'h-16 pl-5 pr-2 shadow-[0_20px_50px_-25px_rgba(39,38,36,.35)]' : 'h-[46px] pl-4 pr-1'
        )}
      >
        <MapPin className={cx('shrink-0 text-amber', lg ? 'size-5' : 'size-4')} />
        <input
          ref={inputRef}
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(0);
            setError(null);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActive((a) => Math.min(a + 1, suggestions.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === 'Escape') setOpen(false);
          }}
          placeholder="Your area, city or PIN code"
          aria-label="Your area, city or PIN code"
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          inputMode="search"
          className={cx('min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-soft/70', lg ? 'text-base px-2' : 'text-sm px-1.5')}
        />
        {value && onClear && (
          <button type="button" onClick={onClear} className="size-8 grid place-items-center rounded-full text-ink-soft hover:bg-ink/6 cursor-pointer" aria-label="Clear location">
            <X className="size-4" />
          </button>
        )}
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          className={cx(
            'focus-ring shrink-0 inline-flex items-center gap-1.5 rounded-full font-semibold transition cursor-pointer disabled:opacity-60',
            lg ? 'h-12 px-4 text-sm bg-ink text-cream hover:bg-ink/85' : 'h-9 px-3 text-xs hover:bg-ink/6'
          )}
          title="Use my current location"
        >
          {locating ? <Spinner className="size-4" /> : <Crosshair className="size-4" />}
          <span className={lg ? '' : 'hidden sm:inline'}>{lg ? 'Near me' : 'Use my location'}</span>
        </button>
      </form>

      <AnimatePresence>
        {open && suggestions.length > 0 && (
          <motion.ul
            id={listId}
            role="listbox"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="absolute z-40 left-0 right-0 mt-2 rounded-3xl border border-ink/10 bg-cream/95 backdrop-blur-xl p-1.5 shadow-[0_30px_60px_-30px_rgba(0,0,0,.45)] origin-top"
          >
            {!value && <li className="px-3.5 pt-2 pb-1 text-[10px] font-mono uppercase tracking-[0.18em] text-ink-soft">Cities with therapists</li>}
            {suggestions.map((s, i) => {
              const [area, city] = s.split(', ');
              return (
                <li key={s} role="option" aria-selected={i === active}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(s)}
                    className={cx('w-full flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-sm cursor-pointer', i === active ? 'bg-ink/6' : '')}
                  >
                    <MapPin className="size-3.5 text-ink-soft shrink-0" />
                    <span className="font-medium">{area}</span>
                    {city && <span className="text-ink-soft">{city}</span>}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {error && (
          <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="alert" className="mt-2 pl-4 text-xs text-red-700 dark:text-red-400">
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
