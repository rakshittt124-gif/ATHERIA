import { Link } from 'react-router';
import { motion } from 'motion/react';
import type { Origin, Therapist } from '../lib/types';
import { fmtDistance, initials } from '../lib/format';
import { cx } from './ui';

/**
 * A small "radar" of therapists around the searched place. Bearings are true, distances use a
 * square-root scale so people a few kilometres away don't collapse into the centre.
 */
export function NearbyRadar({
  origin,
  therapists,
  radiusKm,
  hovered,
  onHover,
  className
}: {
  origin: Origin;
  therapists: Therapist[];
  radiusKm: number | null;
  hovered: string | null;
  onHover: (id: string | null) => void;
  className?: string;
}) {
  const placed = therapists.filter((t) => t.coords && t.distanceKm != null);
  const farthest = Math.max(1, ...placed.map((t) => t.distanceKm!));
  const maxKm = radiusKm ?? Math.max(5, farthest * 1.15);
  const cosLat = Math.cos((origin.lat * Math.PI) / 180);

  const points = placed.map((t, i) => {
    const dx = (t.coords!.lng - origin.lng) * 111.32 * cosLat;
    const dy = (t.coords!.lat - origin.lat) * 110.57;
    const len = Math.hypot(dx, dy) || 1;
    const r = Math.max(9, Math.min(1, Math.sqrt(t.distanceKm! / maxKm)) * 44); // % of the box; never on top of "you"
    // Spread people in the same area a little so their dots don't sit on top of each other.
    const twist = ((i % 5) - 2) * 0.06;
    // Same spot as the search (same area): park them just north-east of the centre.
    const ang = (len > 0.05 ? Math.atan2(dy, dx) : Math.PI / 4) + twist;
    return { t, x: 50 + Math.cos(ang) * r, y: 50 - Math.sin(ang) * r };
  });
  const rings = [1 / 3, 2 / 3, 1].map((f) => ({ f, km: maxKm * f * f }));

  return (
    <div className={cx('relative aspect-square select-none', className)} aria-label={`Map of ${placed.length} therapists around ${origin.label}`} role="img">
      <div className="absolute inset-[6%] rounded-full overflow-hidden bg-[radial-gradient(circle,rgba(230,107,31,.10),transparent_70%)]">
        {/* sweep */}
        <div className="absolute inset-0 animate-[spin_6s_linear_infinite] bg-[conic-gradient(from_0deg,transparent_0deg,transparent_300deg,rgba(230,107,31,.28)_360deg)]" />
      </div>
      {rings.map(({ f, km }) => (
        <div key={f} className="absolute rounded-full border border-dashed border-ink/15" style={{ inset: `${50 - 44 * f}%` }}>
          <span className="absolute left-1/2 -translate-x-1/2 -top-2 whitespace-nowrap rounded-full bg-cream px-1.5 text-[9px] leading-4 font-mono text-ink-soft">{fmtDistance(km)}</span>
        </div>
      ))}

      {/* you */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <span className="absolute -inset-3 rounded-full bg-amber/25 animate-ping" />
        <span className="relative block size-3.5 rounded-full bg-amber ring-4 ring-amber/25" />
      </div>
      <div className="absolute left-1/2 top-1/2 mt-4 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold text-amber-deep">
        {origin.precision === 'device' ? 'You' : origin.label.split(',')[0]}
      </div>

      {points.map(({ t, x, y }, i) => {
        const on = hovered === t.id;
        return (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: on ? 1.25 : 1 }}
            transition={{ delay: 0.15 + i * 0.07, type: 'spring', stiffness: 320, damping: 20 }}
            className={cx('absolute -translate-x-1/2 -translate-y-1/2', on ? 'z-20' : 'z-10')}
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <Link
              to={`/therapists/${t.slug}`}
              onMouseEnter={() => onHover(t.id)}
              onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(t.id)}
              onBlur={() => onHover(null)}
              className={cx(
                'focus-ring grid place-items-center size-8 rounded-full text-[10px] font-bold shadow-lg ring-2 transition-colors',
                on ? 'bg-amber text-white ring-amber/40' : 'bg-ink text-cream ring-cream'
              )}
              aria-label={`${t.displayName}, ${fmtDistance(t.distanceKm!)} away`}
            >
              {initials(t.displayName)}
            </Link>
            {on && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="keep-dark pointer-events-none absolute left-1/2 bottom-full mb-2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-ink text-cream px-2.5 py-1.5 text-[11px] shadow-xl"
              >
                <div className="font-semibold">{t.displayName}</div>
                <div className="text-cream/60">
                  {t.locality ?? t.city} · {fmtDistance(t.distanceKm!)}
                </div>
              </motion.div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
