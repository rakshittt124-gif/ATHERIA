import { Link } from 'react-router';
import { motion } from 'motion/react';
import { ArrowUpRight, BadgeCheck, Clock, Star } from 'lucide-react';
import type { Therapist } from '../lib/types';
import { inr, relativeDay, fmtTime } from '../lib/format';
import { TiltCard } from './motion';
import { Photo } from './ui';

export function TherapistCard({ t, index = 0 }: { t: Therapist; index?: number }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.6, delay: Math.min(index, 8) * 0.06, ease: [0.22, 1, 0.36, 1] }}
    >
      <TiltCard className="group h-full rounded-[28px] bg-white/70 border border-ink/8 shadow-[0_20px_50px_-30px_rgba(39,38,36,.35)] overflow-hidden" max={5}>
        <Link to={`/therapists/${t.slug}`} className="focus-ring flex flex-col h-full rounded-[28px]">
          <div className="relative aspect-[4/3] overflow-hidden bg-sand">
            <Photo src={t.photoUrl} name={t.displayName} alt={t.displayName} className="size-full text-5xl transition-transform duration-[1.2s] ease-out group-hover:scale-[1.06]" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-transparent" />
            <div className="absolute top-3 left-3 flex items-center gap-1 rounded-full bg-cream/90 backdrop-blur px-2.5 py-1 text-[11px] font-semibold">
              <BadgeCheck className="size-3.5 text-emerald-700" /> Verified
            </div>
            {t.rating != null && (
              <div className="absolute top-3 right-3 flex items-center gap-1 rounded-full bg-cream/90 backdrop-blur px-2.5 py-1 text-[11px] font-semibold">
                <Star className="size-3 fill-amber text-amber" /> {t.rating.toFixed(1)} <span className="text-ink-soft font-normal">({t.reviewCount})</span>
              </div>
            )}
            <div className="absolute bottom-3 left-4 right-4 text-cream">
              <div className="text-lg font-semibold tracking-tight leading-tight">{t.displayName}</div>
              <div className="text-xs text-cream/80">{t.title}</div>
            </div>
          </div>
          <div className="flex-1 flex flex-col p-5 gap-4">
            <div className="flex flex-wrap gap-1.5">
              {t.focusAreas.slice(0, 3).map((f) => (
                <span key={f} className="rounded-full bg-sand px-2.5 py-1 text-[11px] font-medium">
                  {f}
                </span>
              ))}
            </div>
            <div className="text-xs text-ink-soft">
              {t.experienceYears} yrs experience · {t.languages.join(', ')}
            </div>
            <div className="mt-auto flex items-end justify-between pt-3 border-t border-ink/8">
              <div>
                <div className="text-lg font-semibold">{inr(t.feePaise)}</div>
                <div className="text-[11px] text-ink-soft">per {t.sessionMinutes}-min session</div>
              </div>
              <div className="text-right">
                {t.nextAvailableAt ? (
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                    <Clock className="size-3" /> {relativeDay(t.nextAvailableAt)}, {fmtTime(t.nextAvailableAt)}
                  </div>
                ) : (
                  <div className="text-[11px] text-ink-soft">No open slots</div>
                )}
                <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-deep">
                  View & book <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </div>
            </div>
          </div>
        </Link>
      </TiltCard>
    </motion.div>
  );
}

export function TherapistCardSkeleton() {
  return (
    <div className="rounded-[28px] overflow-hidden border border-ink/8 bg-white/50">
      <div className="aspect-[4/3] skeleton" />
      <div className="p-5 space-y-3">
        <div className="h-4 w-2/3 rounded skeleton" />
        <div className="h-3 w-1/2 rounded skeleton" />
        <div className="h-8 w-full rounded skeleton" />
      </div>
    </div>
  );
}
