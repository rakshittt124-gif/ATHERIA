import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cx } from './ui';

// 4s in · 4s hold · 6s out — a gentle, widely used down-regulating rhythm.
export const PHASES = [
  { label: 'Breathe in', secs: 4, scale: 1 },
  { label: 'Hold', secs: 4, scale: 1 },
  { label: 'Breathe out', secs: 6, scale: 0.62 }
] as const;
const CYCLE = PHASES.reduce((a, p) => a + p.secs, 0);

/** Phase derived from a shared start time, so two people in a session stay in sync. */
function phaseAt(startedAt: number, now: number) {
  let t = ((now - startedAt) / 1000) % CYCLE;
  for (let i = 0; i < PHASES.length; i++) {
    if (t < PHASES[i].secs) return { index: i, remaining: Math.ceil(PHASES[i].secs - t) };
    t -= PHASES[i].secs;
  }
  return { index: 0, remaining: PHASES[0].secs };
}

export function BreathingOrb({ active, startedAt, size = 'lg', tone = 'light' }: { active: boolean; startedAt: number; size?: 'md' | 'lg'; tone?: 'light' | 'dark' }) {
  const reduce = useReducedMotion();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  const { index, remaining } = phaseAt(startedAt, now);
  const phase = PHASES[index];
  const dim = size === 'lg' ? 'size-56 sm:size-64' : 'size-40';

  return (
    <div className="flex flex-col items-center gap-6">
      <div className={cx('relative grid place-items-center', dim)}>
        {[0, 1, 2].map((ring) => (
          <motion.span
            key={ring}
            className="absolute inset-0 rounded-full border border-amber/30"
            animate={active && !reduce ? { scale: [1, 1.35 + ring * 0.15], opacity: [0.5, 0] } : { scale: 1, opacity: 0.25 }}
            transition={{ duration: 4, repeat: Infinity, delay: ring * 1.3, ease: 'easeOut' }}
          />
        ))}
        <motion.div
          className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle_at_35%_30%,#FFC488,#E66B1F_55%,#9C3A06)] shadow-[0_30px_80px_-20px_rgba(230,107,31,.75)]"
          animate={{ scale: active ? (index === 2 ? 0.62 : 1) : 0.8 }}
          transition={{ duration: active ? phase.secs : 0.8, ease: [0.45, 0, 0.55, 1] }}
        />
        <div className="relative text-center text-white drop-shadow">
          <div className="text-sm font-semibold">{active ? phase.label : 'Ready'}</div>
          {active && <div className="font-mono text-2xl tabular-nums">{remaining}</div>}
        </div>
      </div>
      <div className={cx('flex gap-1.5', tone === 'dark' ? 'text-cream/60' : 'text-ink-soft')}>
        {PHASES.map((p, i) => (
          <span key={p.label} className={cx('text-[11px] px-2.5 py-1 rounded-full transition-colors', active && i === index ? 'bg-amber text-white' : tone === 'dark' ? 'bg-white/10' : 'bg-ink/5')}>
            {p.label} {p.secs}s
          </span>
        ))}
      </div>
    </div>
  );
}
