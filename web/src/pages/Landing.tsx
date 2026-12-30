import { lazy, Suspense, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion, useScroll, useTransform, useMotionValueEvent } from 'motion/react';
import { ArrowRight, ArrowUpRight, CalendarCheck, Eye, Lock, MessageCircleHeart, NotebookPen, Plus, ShieldCheck, Sparkles, Video, Wind } from 'lucide-react';
import { api } from '../lib/api';
import { useMeta } from '../lib/meta';
import type { Therapist } from '../lib/types';
import { inr } from '../lib/format';
import { ButtonLink, Button, Eyebrow, Magnetic, cx } from '../components/ui';
import { Counter, Marquee, Reveal, SplitText, TiltCard } from '../components/motion';
import { TherapistCard, TherapistCardSkeleton } from '../components/TherapistCard';
import { BreathingOrb } from '../components/BreathingOrb';
import { CrisisNote } from '../components/Layout';
import { LocationSearch } from '../components/LocationSearch';

const OrbScene = lazy(() => import('../three/OrbScene'));

export const MOODS = [
  { id: 'Burnout & Overwhelm', color: '#D9541A', blurb: 'Nervous-system recovery and a pace you can sustain.', approaches: ['Somatic', 'CBT', 'ACT'] },
  { id: 'Anxiety & Overthinking', color: '#E8862A', blurb: 'Quieter thoughts, steadier body, better sleep.', approaches: ['CBT', 'EMDR', 'Mindfulness'] },
  { id: 'Relationship Clarity', color: '#D7603F', blurb: 'Understand your patterns and build safer connection.', approaches: ['IFS', 'Gottman', 'EFT'] },
  { id: 'Career Crossroads', color: '#B9672E', blurb: 'Purpose, direction and the courage for the next step.', approaches: ['Existential', 'ACT', 'Narrative'] },
  { id: 'Personal Growth', color: '#E39A3B', blurb: 'Self-compassion and long-term inner steadiness.', approaches: ['ACT', 'Compassion-focused'] },
  { id: 'Grief & Loss', color: '#A9583A', blurb: 'An unhurried space to grieve and find your footing.', approaches: ['Grief counselling', 'Narrative'] }
];

function Hero({ mood, intensity }: { mood: string; intensity: number }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const [progress, setProgress] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', setProgress);
  const textY = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  const color = MOODS.find((m) => m.id === mood)?.color ?? '#E66B1F';

  return (
    <section ref={ref} className="relative min-h-[100svh] overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_70%_40%,rgba(230,107,31,.16),transparent_70%),radial-gradient(40%_40%_at_15%_80%,rgba(122,139,111,.12),transparent_70%)]" />
      <div className="max-w-[1220px] mx-auto px-5 sm:px-10 pt-24 sm:pt-32 lg:pt-36 grid lg:grid-cols-[1.05fr_1fr] gap-6 items-center min-h-[100svh]">
        <motion.div style={{ y: textY, opacity: textOpacity }} className="relative z-10 pb-16 lg:pb-24">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Eyebrow>Prototype · Offline or online · India</Eyebrow>
          </motion.div>
          <SplitText
            text="Therapy that feels like coming home to yourself."
            className="mt-5 text-[2.6rem] leading-[1.02] sm:text-6xl lg:text-[4.6rem] font-medium tracking-[-0.045em]"
            delay={0.25}
          />
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8, duration: 0.8 }}
            className="mt-6 text-base sm:text-lg text-ink-soft max-w-lg leading-relaxed"
          >
            Find a therapist near you, or meet one online in a private video room, whichever suits you. You’ll pay exactly the fee they set. This is an early prototype, so have a look around.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1, duration: 0.8 }} className="mt-9 max-w-lg">
            <HeroLocationSearch />
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1, duration: 0.8 }} className="mt-4 flex flex-wrap items-center gap-3">
            <Magnetic>
              <ButtonLink to="/therapists" size="lg" variant="ghost">
                Browse everyone <ArrowRight className="size-4" />
              </ButtonLink>
            </Magnetic>
            <ButtonLink to="/#calibrator" size="lg" variant="ghost" className="!border-transparent">
              Not sure where to start?
            </ButtonLink>
          </motion.div>
          <motion.ul
            initial="hidden"
            animate="show"
            transition={{ staggerChildren: 0.08, delayChildren: 1.2 }}
            className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-xs text-ink-soft"
          >
            {[
              [ShieldCheck, 'Credential-checked therapists'],
              [Lock, 'Encrypted peer-to-peer video'],
              [CalendarCheck, 'Free cancellation up to 24h']
            ].map(([Icon, label]: any) => (
              <motion.li key={label} variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }} className="flex items-center gap-1.5">
                <Icon className="size-3.5 text-amber" /> {label}
              </motion.li>
            ))}
          </motion.ul>
        </motion.div>

        <div className="relative order-first lg:order-none h-[34vh] sm:h-[50vh] lg:h-[78vh] -mb-6 lg:mb-0">
          <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-0">
            <Suspense fallback={<div className="absolute inset-[18%] rounded-full bg-amber/30 blur-3xl" />}>
              <OrbScene color={color} intensity={intensity} scrollProgress={progress} className="absolute inset-0" />
            </Suspense>
          </motion.div>
          <FloatingCard className="left-0 sm:left-4 top-[14%]" delay={1.3}>
            <Video className="size-4 text-amber" />
            <div>
              <div className="text-xs font-semibold">Session room ready</div>
              <div className="text-[10px] text-ink-soft">End-to-end encrypted · not recorded</div>
            </div>
          </FloatingCard>
          <FloatingCard className="right-0 sm:right-6 bottom-[18%]" delay={1.55}>
            <Wind className="size-4 text-sage" />
            <div>
              <div className="text-xs font-semibold">Breathe 4 · 4 · 6</div>
              <div className="text-[10px] text-ink-soft">Built into every session</div>
            </div>
          </FloatingCard>
        </div>
      </div>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2 }}
        className="absolute bottom-6 left-1/2 -translate-x-1/2 hidden sm:flex flex-col items-center gap-2 text-[10px] font-mono uppercase tracking-[0.25em] text-ink-soft"
      >
        Scroll
        <span className="h-10 w-px bg-ink/20 overflow-hidden">
          <motion.span className="block h-4 w-px bg-amber" animate={{ y: [-16, 40] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }} />
        </span>
      </motion.div>
    </section>
  );
}

function FloatingCard({ children, className, delay }: { children: React.ReactNode; className?: string; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, type: 'spring', stiffness: 120, damping: 16 }}
      className={cx('absolute z-10', className)}
    >
      <div className="animate-float flex items-center gap-3 rounded-2xl bg-cream/80 backdrop-blur-xl border border-ink/8 px-4 py-3 shadow-[0_20px_40px_-20px_rgba(39,38,36,.35)]">{children}</div>
    </motion.div>
  );
}

function Stats() {
  const { data: meta } = useMeta();
  const stats = [
    { v: <Counter to={0} prefix="₹" />, label: 'Booking markup', sub: 'You pay exactly the fee your therapist sets. Nothing added at checkout.' },
    { v: <Counter to={meta?.therapistCount ?? 0} />, label: 'Sample therapists', sub: 'These profiles are fictional. We’ll check every real therapist’s credentials before they’re listed.' },
    { v: <Counter to={meta?.cancellationWindowHours ?? 24} suffix="h" />, label: 'Free cancellation', sub: 'Cancel up to a day before for a full refund, automatically.' },
    { v: <Counter to={0} suffix=" recordings" />, label: 'Stored video', sub: 'Video flows directly between you and your therapist. We never record it.' }
  ];
  return (
    <section className="max-w-[1220px] mx-auto px-5 sm:px-10 -mt-6 relative z-10">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s, i) => (
          <Reveal key={s.label} delay={i * 0.08}>
            <TiltCard className="h-full rounded-[28px] bg-surface/60 backdrop-blur border border-ink/8 p-6 shadow-[0_14px_35px_-20px_rgba(39,38,36,.25)]">
              <div className="font-mono text-[10px] tracking-[0.2em] text-clay">0{i + 1}</div>
              <div className="mt-6 text-3xl sm:text-4xl font-semibold tracking-[-0.03em]">{s.v}</div>
              <div className="mt-1 text-sm font-semibold">{s.label}</div>
              <p className="mt-3 text-xs text-ink-soft leading-relaxed">{s.sub}</p>
            </TiltCard>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function Calibrator({ mood, setMood, intensity, setIntensity }: { mood: string; setMood: (m: string) => void; intensity: number; setIntensity: (n: number) => void }) {
  const m = MOODS.find((x) => x.id === mood) ?? MOODS[0];
  const cadence = intensity > 0.7 ? 'Weekly, for at least 6 weeks' : intensity > 0.4 ? 'Weekly to start, then fortnightly' : 'Fortnightly check-ins';
  const words = ['Barely there', 'Noticeable', 'Heavy', 'Overwhelming'];
  const word = words[Math.min(3, Math.floor(intensity * 4))];
  return (
    <section id="calibrator" className="max-w-[1220px] mx-auto px-5 sm:px-10 py-28 sm:py-36">
      <div className="grid lg:grid-cols-[1fr_1.1fr] gap-12 items-center">
        <div>
          <Reveal>
            <Eyebrow>Find your fit</Eyebrow>
          </Reveal>
          <SplitText as="h2" text="What's weighing on you right now?" className="mt-4 text-4xl sm:text-5xl font-medium tracking-[-0.04em]" />
          <Reveal delay={0.1}>
            <p className="mt-4 text-ink-soft max-w-md">Pick what feels closest and we'll point you to therapists who specialise in it. Nothing you choose here is saved.</p>
          </Reveal>
          <Reveal delay={0.15} className="mt-8 flex flex-wrap gap-2">
            {MOODS.map((x) => (
              <button
                key={x.id}
                onClick={() => setMood(x.id)}
                className={cx(
                  'focus-ring relative rounded-full px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer',
                  mood === x.id ? 'text-cream' : 'text-ink bg-surface/60 border border-ink/10 hover:border-ink/30'
                )}
                aria-pressed={mood === x.id}
              >
                {mood === x.id && <motion.span layoutId="mood-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />}
                <span className="relative">{x.id}</span>
              </button>
            ))}
          </Reveal>
          <Reveal delay={0.2} className="mt-10">
            <label className="block">
              <div className="flex justify-between text-xs font-semibold mb-3">
                <span>How heavy does it feel?</span>
                <AnimatePresence mode="wait">
                  <motion.span key={word} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="text-amber-deep">
                    {word}
                  </motion.span>
                </AnimatePresence>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(intensity * 100)}
                onChange={(e) => setIntensity(Number(e.target.value) / 100)}
                className="w-full accent-[#E66B1F] cursor-pointer"
              />
            </label>
          </Reveal>
        </div>
        <Reveal delay={0.1}>
          <div className="keep-dark panel-lift relative rounded-[36px] bg-ink text-cream p-8 sm:p-10 overflow-hidden min-h-[380px]">
            <motion.div
              className="absolute -right-24 -top-24 size-80 rounded-full blur-3xl opacity-60"
              animate={{ backgroundColor: m.color, scale: 0.8 + intensity * 0.6 }}
              transition={{ duration: 1.2 }}
            />
            <div className="relative">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-cream/50">Suggested starting point</div>
              <AnimatePresence mode="wait">
                <motion.div key={m.id} initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -10, filter: 'blur(6px)' }} transition={{ duration: 0.45 }}>
                  <h3 className="mt-4 text-3xl font-medium tracking-tight">{m.id}</h3>
                  <p className="mt-2 text-cream/70">{m.blurb}</p>
                  <div className="mt-8 grid sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-white/8 p-4">
                      <div className="text-[11px] text-cream/50">Rhythm that often helps</div>
                      <div className="mt-1 font-semibold">{cadence}</div>
                    </div>
                    <div className="rounded-2xl bg-white/8 p-4">
                      <div className="text-[11px] text-cream/50">Approaches to look for</div>
                      <div className="mt-1 font-semibold">{m.approaches.join(' · ')}</div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <ButtonLink to={`/therapists?focus=${encodeURIComponent(m.id)}`} variant="amber">
                  See matching therapists <ArrowUpRight className="size-4" />
                </ButtonLink>
              </div>
              <p className="mt-6 text-[11px] text-cream/40">This is a gentle guide, not a diagnosis. Your therapist will shape a plan with you in the first session.</p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const STEPS = [
  { icon: Sparkles, title: 'Tell us what you need', body: 'Search by your area or PIN code to find someone close by, then filter by what is on your mind, language and budget. Every therapist shows their real fee, training and approach up front.' },
  { icon: CalendarCheck, title: 'Pick a time that works', body: 'Choose an open slot in your timezone. It is held for you for 10 minutes while you pay securely with UPI, card or netbanking via Razorpay.' },
  { icon: Video, title: 'Meet offline or online', body: 'Whichever suits you. Visit their practice, or join a private video room from your browser — no app needed. Video goes directly between you and your therapist, encrypted, and is never recorded.' },
  { icon: NotebookPen, title: 'Keep the thread', body: 'Write private notes only you can see, breathe with the built-in guide, and rebook the same therapist in a couple of taps.' }
];

function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 60%', 'end 60%'] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (v) => setActive(Math.min(STEPS.length - 1, Math.floor(v * STEPS.length))));
  const lineH = useTransform(scrollYProgress, [0, 1], ['0%', '100%']);
  const Icon = STEPS[active].icon;

  return (
    <section id="how-it-works" className="bg-sand/70 py-28 sm:py-36">
      <div className="max-w-[1220px] mx-auto px-5 sm:px-10">
        <Reveal>
          <Eyebrow>How it works</Eyebrow>
        </Reveal>
        <SplitText as="h2" text="From first click to first session, gently." className="mt-4 text-4xl sm:text-5xl font-medium tracking-[-0.04em] max-w-2xl" />
        <div ref={ref} className="mt-16 grid lg:grid-cols-2 gap-12 lg:gap-20">
          <div className="hidden lg:block">
            <div className="keep-dark panel-lift sticky top-32 aspect-square rounded-[40px] bg-ink overflow-hidden grid place-items-center">
              <motion.div
                className="absolute size-[70%] rounded-full bg-[radial-gradient(circle_at_35%_30%,#FFC488,#E66B1F_55%,#7A2A04)]"
                animate={{ scale: [1, 1.04, 1], rotate: active * 90 }}
                transition={{ scale: { duration: 5, repeat: Infinity }, rotate: { type: 'spring', stiffness: 60, damping: 14 } }}
              />
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={{ opacity: 0, scale: 0.6, rotate: -20 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 1.3 }}
                  transition={{ type: 'spring', stiffness: 160, damping: 16 }}
                  className="relative size-28 rounded-[32px] bg-cream/95 grid place-items-center shadow-2xl"
                >
                  <Icon className="size-12 text-amber" strokeWidth={1.5} />
                </motion.div>
              </AnimatePresence>
              <div className="absolute bottom-8 font-mono text-xs tracking-[0.3em] text-cream/60">
                0{active + 1} / 0{STEPS.length}
              </div>
            </div>
          </div>
          <div className="relative pl-10">
            <div className="absolute left-3 top-2 bottom-2 w-px bg-ink/10">
              <motion.div style={{ height: lineH }} className="w-px bg-amber" />
            </div>
            {STEPS.map((s, i) => (
              <div key={s.title} className="relative min-h-[40vh] lg:min-h-[55vh] flex flex-col justify-center">
                <motion.span
                  className={`absolute -left-[34px] top-1/2 -translate-y-1/2 size-5 rounded-full border-2 transition-colors duration-500 ${i <= active ? 'bg-amber border-amber' : 'bg-cream border-ink/20'}`}
                  animate={{ scale: i === active ? 1.2 : 1 }}
                />
                <motion.div animate={{ opacity: i === active ? 1 : 0.35, x: i === active ? 0 : -6 }} transition={{ duration: 0.5 }}>
                  <div className="font-mono text-xs text-clay">Step 0{i + 1}</div>
                  <h3 className="mt-2 text-2xl sm:text-3xl font-medium tracking-tight">{s.title}</h3>
                  <p className="mt-3 text-ink-soft leading-relaxed max-w-md">{s.body}</p>
                </motion.div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Featured() {
  const { data, isLoading } = useQuery({ queryKey: ['therapists', {}], queryFn: () => api<{ therapists: Therapist[] }>('/therapists') });
  const list = data?.therapists.slice(0, 3) ?? [];
  return (
    <section className="max-w-[1220px] mx-auto px-5 sm:px-10 py-28">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <Reveal>
            <Eyebrow>Sample profiles</Eyebrow>
          </Reveal>
          <SplitText as="h2" text="People who've done the training — and the inner work." className="mt-4 text-4xl sm:text-5xl font-medium tracking-[-0.04em] max-w-2xl" />
        </div>
        <ButtonLink to="/therapists" variant="ghost">
          Browse all <ArrowRight className="size-4" />
        </ButtonLink>
      </div>
      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading ? [0, 1, 2].map((i) => <TherapistCardSkeleton key={i} />) : list.map((t, i) => <TherapistCard key={t.id} t={t} index={i} />)}
        {!isLoading && list.length === 0 && <p className="text-ink-soft">Therapists are being onboarded. Check back very soon.</p>}
      </div>
    </section>
  );
}

function Transparency() {
  const { data: meta } = useMeta();
  const bps = meta?.commissionBps ?? 1000;
  const fee = 180000;
  const platform = Math.round((fee * bps) / 10000);
  const pct = bps / 100;
  return (
    <section className="max-w-[1220px] mx-auto px-5 sm:px-10 pb-28">
      <div className="grid lg:grid-cols-2 gap-6">
        <Reveal>
          <div className="h-full rounded-[36px] bg-surface/60 border border-ink/8 p-8 sm:p-10">
            <Eyebrow>Fair & transparent</Eyebrow>
            <h3 className="mt-4 text-3xl font-medium tracking-tight">Where your money goes.</h3>
            <p className="mt-3 text-ink-soft">An example session with a {inr(fee)} fee:</p>
            <div className="mt-8 space-y-4">
              <Bar label="You pay" amount={inr(fee)} pct={100} tone="ink" />
              <Bar label="Your therapist receives" amount={inr(fee - platform)} pct={100 - pct} tone="amber" />
              <Bar label="Orbmind (payments, video, support)" amount={inr(platform)} pct={pct} tone="sage" />
            </div>
            <p className="mt-6 text-xs text-ink-soft">The platform share comes out of the therapist's fee — it is never added on top of what you pay.</p>
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="keep-dark panel-lift h-full rounded-[36px] bg-ink text-cream p-8 sm:p-10">
            <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-amber">
              <span className="size-1.5 rounded-full bg-amber" /> Privacy by design
            </span>
            <h3 className="mt-4 text-3xl font-medium tracking-tight">What happens in session stays there.</h3>
            <ul className="mt-8 space-y-5">
              {[
                [Lock, 'Encrypted peer-to-peer video', 'Audio and video travel directly between browsers using WebRTC (DTLS-SRTP). Our servers only help the two of you find each other.'],
                [Eye, 'We keep the topic, not the talk', 'Sessions are never recorded or transcribed. When we launch, we’ll log only the topic, such as anxiety or sleep. With your consent, topics will later help train our own AI model for therapy.'],
                [NotebookPen, 'Notes only you can read', 'Your in-session notes are private to you — your therapist keeps their own, separately.'],
                [MessageCircleHeart, 'You stay in control', 'Request a copy or deletion of your data at any time, in line with India’s DPDP Act.']
              ].map(([I, h, b]: any) => (
                <li key={h} className="flex gap-4">
                  <span className="size-10 shrink-0 rounded-2xl bg-white/8 grid place-items-center">
                    <I className="size-4 text-amber" />
                  </span>
                  <div>
                    <div className="font-semibold">{h}</div>
                    <div className="text-sm text-cream/60 mt-0.5">{b}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Bar({ label, amount, pct, tone }: { label: string; amount: string; pct: number; tone: 'ink' | 'amber' | 'sage' }) {
  const bg = { ink: 'bg-ink', amber: 'bg-amber', sage: 'bg-sage' }[tone];
  return (
    <div>
      <div className="flex justify-between text-sm mb-1.5">
        <span>{label}</span>
        <span className="font-semibold tabular-nums">{amount}</span>
      </div>
      <div className="h-3 rounded-full bg-ink/6 overflow-hidden">
        <motion.div className={cx('h-full rounded-full', bg)} initial={{ width: 0 }} whileInView={{ width: `${pct}%` }} viewport={{ once: true }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} />
      </div>
    </div>
  );
}

function TryBreathing() {
  const [active, setActive] = useState(false);
  const [startedAt, setStartedAt] = useState(Date.now());
  return (
    <section className="max-w-[1220px] mx-auto px-5 sm:px-10 pb-28">
      <Reveal>
        <div className="rounded-[40px] bg-[linear-gradient(135deg,#F3EEE3,#EBE4D6)] p-8 sm:p-14 grid md:grid-cols-2 gap-10 items-center overflow-hidden">
          <div>
            <Eyebrow>Take a minute</Eyebrow>
            <h3 className="mt-4 text-3xl sm:text-4xl font-medium tracking-tight">Try one slow breath with us.</h3>
            <p className="mt-3 text-ink-soft max-w-md">
              The same guide lives inside every session room, so you and your therapist can breathe in sync before you begin.
            </p>
            <Button
              className="mt-8"
              variant={active ? 'ghost' : 'primary'}
              onClick={() => {
                if (!active) setStartedAt(Date.now());
                setActive(!active);
              }}
            >
              {active ? 'Stop' : 'Start breathing'}
            </Button>
          </div>
          <div className="flex justify-center">
            <BreathingOrb active={active} startedAt={startedAt} />
          </div>
        </div>
      </Reveal>
    </section>
  );
}

const PLAN = [
  { when: 'Today', what: 'An idea and this prototype. Nothing has launched yet.' },
  { when: 'After funding', what: 'We improve the app and test it with clients and therapists.' },
  { when: 'Launch', what: 'We start in the metros: Delhi, Mumbai, Bengaluru, Hyderabad, Chennai and Kolkata.' },
  { when: 'Then', what: 'All of India, our own AI model for therapy, and then the rest of the world.' }
];
const FOUNDERS = [
  { name: 'Parth Bhadane', about: 'Co-founder. First-year MBBS, MGM Hospital, Nerul' },
  { name: 'Rakshit Chaudhary', about: 'Co-founder. First-year BTech CSE, NMIMS Mumbai' }
];

function Plan() {
  return (
    <section id="plan" className="max-w-[1220px] mx-auto px-5 sm:px-10 pb-28 scroll-mt-28">
      <Reveal>
        <Eyebrow>Our plan</Eyebrow>
      </Reveal>
      <SplitText as="h2" text="Metros first. Then India. Then the world." className="mt-4 text-4xl sm:text-5xl font-medium tracking-[-0.04em] max-w-3xl" />
      <ol className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {PLAN.map((s, i) => (
          <li key={s.when}>
            <Reveal delay={i * 0.08}>
              <div className="border-t-2 border-ink/80 pt-5">
                <span className={cx('block size-4 rounded-full', i === 0 ? 'bg-amber' : 'bg-ink/15')} />
                <h3 className="mt-4 text-xl font-semibold">{s.when}</h3>
                <p className="mt-2 text-sm text-ink-soft leading-relaxed">{s.what}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
      <Reveal delay={0.1}>
        <div className="mt-14 grid gap-6 sm:grid-cols-2">
          {FOUNDERS.map((f) => (
            <div key={f.name} className="flex items-center gap-4">
              <span className="size-14 shrink-0 rounded-full bg-[radial-gradient(circle_at_35%_30%,#FFC488,#E66B1F_55%,#7A2A04)]" aria-hidden="true" />
              <div>
                <div className="text-lg font-semibold">{f.name}</div>
                <div className="text-sm text-ink-soft">{f.about}</div>
              </div>
            </div>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

const FAQS = [
  ['Is Orbmind live yet?', 'Not yet. This is a prototype that shows how it will work. The therapists are fictional and no money moves. We’ll improve it, test it and launch it after we raise funding.'],
  ['How will therapists be verified?', 'Every therapist will submit their qualification and registration details (for example RCI registration for clinical psychologists). We’ll check them before the profile is published, and re-check whenever those details change.'],
  ['Can I see someone near me in person?', 'Yes. Type your area, city or 6-digit PIN code (or tap “Near me”) on the therapists page to see who practises nearby, how far away they are, and whether they offer in-person sessions. You choose in person or video when you book.'],
  ['How much does a session cost?', 'Each therapist sets their own fee, shown on their profile. That is the exact amount you pay — we never add a booking fee on top.'],
  ['What if I need to cancel?', 'Cancel from your dashboard up to 24 hours before your session for an automatic full refund to your original payment method. If your therapist cancels, you are always refunded in full.'],
  ['Is it really private?', 'Video and audio are encrypted and flow directly between you and your therapist. Sessions are never recorded. Your notes are visible only to you.'],
  ['What will you keep about my session?', 'Only its topic, such as anxiety, sleep or grief. We’ll ask for your consent before using topics to help train our AI model for therapy. You can say no and still book.'],
  ['Do I need to install anything?', 'No. Sessions run in a modern browser (Chrome, Edge, Safari, Firefox) on desktop or mobile. You will be asked for camera and microphone permission when you join.'],
  ['Is this suitable for emergencies?', 'No. If you are in crisis or at risk of harm, call Tele-MANAS on 14416 (free, 24×7) or 112 for emergencies, or go to your nearest hospital.']
];

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="max-w-[900px] mx-auto px-5 sm:px-10 pb-28">
      <Reveal>
        <Eyebrow>Questions</Eyebrow>
      </Reveal>
      <SplitText as="h2" text="Good things to know." className="mt-4 text-4xl sm:text-5xl font-medium tracking-[-0.04em]" />
      <div className="mt-10 divide-y divide-ink/10 border-y border-ink/10">
        {FAQS.map(([q, a], i) => (
          <div key={q}>
            <button className="focus-ring w-full flex items-center justify-between gap-6 py-6 text-left cursor-pointer" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
              <span className="text-lg font-medium">{q}</span>
              <motion.span animate={{ rotate: open === i ? 45 : 0 }} className="size-9 shrink-0 rounded-full border border-ink/15 grid place-items-center">
                <Plus className="size-4" />
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {open === i && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                  <p className="pb-6 pr-14 text-ink-soft leading-relaxed">{a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
      <CrisisNote className="mt-8" />
    </section>
  );
}

function FinalCta() {
  return (
    <section className="max-w-[1220px] mx-auto px-5 sm:px-10">
      <Reveal>
        <div className="keep-dark panel-lift relative overflow-hidden rounded-[44px] bg-ink text-cream px-8 py-20 sm:py-28 text-center">
          <motion.div
            className="absolute left-1/2 top-1/2 size-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(230,107,31,.45),transparent_60%)]"
            animate={{ scale: [1, 1.15, 1], opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <div className="relative">
            <SplitText as="h2" text="The first step can be small." className="text-4xl sm:text-6xl font-medium tracking-[-0.045em]" />
            <p className="mt-5 text-cream/70 max-w-md mx-auto">Fifty minutes, one person who is trained to listen. Book when you are ready.</p>
            <div className="mt-10 flex justify-center">
              <Magnetic>
                <ButtonLink to="/therapists" size="lg" variant="amber">
                  Book your first session <ArrowRight className="size-4" />
                </ButtonLink>
              </Magnetic>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export default function Landing() {
  const [mood, setMood] = useState(MOODS[1].id);
  const [intensity, setIntensity] = useState(0.45);
  return (
    <>
      <Hero mood={mood} intensity={intensity} />
      <Stats />
      <div className="py-16">
        <Marquee items={MOODS.map((m) => m.id).concat(['Sleep', 'Self-worth', 'Life transitions'])} />
      </div>
      <Calibrator mood={mood} setMood={setMood} intensity={intensity} setIntensity={setIntensity} />
      <HowItWorks />
      <Featured />
      <Transparency />
      <TryBreathing />
      <Plan />
      <Faq />
      <FinalCta />
    </>
  );
}

function HeroLocationSearch() {
  const navigate = useNavigate();
  const [place, setPlace] = useState('');
  return (
    <LocationSearch
      size="lg"
      value={place}
      onChange={setPlace}
      onSubmit={(v) => navigate(`/therapists?near=${encodeURIComponent(v)}`)}
      onLocate={(loc) => navigate(`/therapists?lat=${loc.lat}&lng=${loc.lng}`)}
    />
  );
}
