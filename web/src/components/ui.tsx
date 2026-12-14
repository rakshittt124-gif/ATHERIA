import { forwardRef, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { motion, useMotionValue, useSpring, useReducedMotion } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { Link, type LinkProps } from 'react-router';

export function CloverMark({ className = 'size-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
      <circle cx="16" cy="8.5" r="5.2" />
      <circle cx="16" cy="23.5" r="5.2" />
      <circle cx="8.5" cy="16" r="5.2" />
      <circle cx="23.5" cy="16" r="5.2" />
      <circle cx="16" cy="16" r="2.6" className="text-cream" fill="currentColor" />
    </svg>
  );
}

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

const variants = {
  primary: 'bg-ink text-cream hover:bg-ink/85 shadow-[0_10px_30px_-10px_rgba(39,38,36,.6)]',
  amber: 'bg-amber text-white hover:bg-amber-deep shadow-[0_12px_30px_-10px_rgba(230,107,31,.7)]',
  ghost: 'bg-transparent text-ink hover:bg-ink/5 border border-ink/15',
  soft: 'bg-sand text-ink hover:bg-linen'
};
const sizes = { sm: 'h-9 px-4 text-xs', md: 'h-11 px-6 text-sm', lg: 'h-14 px-8 text-base' };

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  loading?: boolean;
  icon?: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        'focus-ring relative inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-tight transition-[background,transform,box-shadow] duration-300 active:scale-[.97] disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
        variants[variant],
        sizes[size],
        className
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
});

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: LinkProps & { variant?: keyof typeof variants; size?: keyof typeof sizes }) {
  return (
    <Link
      className={cx(
        'focus-ring inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-tight transition-[background,transform] duration-300 active:scale-[.97]',
        variants[variant],
        sizes[size],
        className
      )}
      {...rest}
    >
      {children}
    </Link>
  );
}

/** Wrapper that pulls its child toward the cursor. */
export function Magnetic({ children, strength = 0.35 }: { children: ReactNode; strength?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 18 });
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 18 });
  return (
    <motion.div
      ref={ref}
      style={{ x, y }}
      className="inline-block"
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== 'mouse') return;
        const r = ref.current!.getBoundingClientRect();
        x.set((e.clientX - r.left - r.width / 2) * strength);
        y.set((e.clientY - r.top - r.height / 2) * strength);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-ink mb-1.5">{label}</span>
      {children}
      {error ? (
        <span className="block text-xs text-red-700 dark:text-red-400 mt-1.5">{error}</span>
      ) : hint ? (
        <span className="block text-xs text-ink-soft mt-1.5">{hint}</span>
      ) : null}
    </label>
  );
}

const inputCls =
  'w-full rounded-2xl border border-ink/12 bg-surface/70 px-4 py-3 text-sm text-ink placeholder:text-ink-soft/60 outline-none transition focus:border-amber focus:ring-4 focus:ring-amber/15';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cx(inputCls, className)} {...p} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...p },
  ref
) {
  return <textarea ref={ref} className={cx(inputCls, 'resize-y min-h-24', className)} {...p} />;
});

export function Spinner({ className = 'size-5' }: { className?: string }) {
  return <Loader2 className={cx('animate-spin text-ink-soft', className)} />;
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-clay font-semibold', className)}>
      <span className="size-1.5 rounded-full bg-amber" />
      {children}
    </span>
  );
}

/** Image that falls back to a warm gradient with initials if it fails to load. */
export function Photo({ src, name, className, alt = '' }: { src?: string | null; name: string; className?: string; alt?: string }) {
  const [failed, setFailed] = useState(false);
  const letters = name
    .replace(/^dr\.?\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('');
  if (!src || failed)
    return (
      <span className={cx('grid place-items-center [container-type:size] bg-[radial-gradient(circle_at_30%_25%,#FFD2A1,#E66B1F_60%,#9C3A06)] text-white font-semibold', className)} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        <span className="text-[34cqmin] leading-none tracking-tight">{letters}</span>
      </span>
    );
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={cx('object-cover bg-sand', className)} />;
}

export function Avatar({ src, name, className = 'size-12' }: { src?: string | null; name: string; className?: string }) {
  return <Photo src={src} name={name} className={cx('rounded-full', className)} />;
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    confirmed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300',
    completed: 'bg-ink/8 text-ink',
    pending_payment: 'bg-amber/15 text-amber-deep',
    cancelled: 'bg-red-100 text-red-800 dark:bg-red-400/15 dark:text-red-300',
    expired: 'bg-ink/5 text-ink-soft',
    verified: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300',
    pending: 'bg-amber/15 text-amber-deep',
    rejected: 'bg-red-100 text-red-800 dark:bg-red-400/15 dark:text-red-300',
    open: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300',
    held: 'bg-amber/15 text-amber-deep',
    booked: 'bg-ink text-cream'
  };
  const label: Record<string, string> = { pending_payment: 'Awaiting payment' };
  return (
    <span className={cx('inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize', map[status] ?? 'bg-sand')}>
      {label[status] ?? status.replace('_', ' ')}
    </span>
  );
}
