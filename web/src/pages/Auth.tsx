import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { useQueryClient } from '@tanstack/react-query';
import { post } from '../lib/api';
import type { User } from '../lib/types';
import { Button, CloverMark, Field, Input, cx } from '../components/ui';

export default function Auth() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [mode, setMode] = useState<'signin' | 'signup'>((params.get('mode') as 'signin' | 'signup') ?? 'signup');
  const [role, setRole] = useState<'client' | 'therapist'>(params.get('role') === 'therapist' ? 'therapist' : 'client');
  const [form, setForm] = useState({ fullName: '', email: '', password: '', wellnessGoal: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  // Only allow same-site relative redirects.
  const nextParam = params.get('next');
  const next = nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/dashboard';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const body =
        mode === 'signup'
          ? { ...form, role, wellnessGoal: form.wellnessGoal || undefined }
          : { email: form.email, password: form.password };
      const r = await post<{ user: User }>(`/auth/${mode}`, body);
      qc.setQueryData(['me'], { user: r.user, therapistProfile: null });
      await qc.invalidateQueries({ queryKey: ['me'] });
      navigate(r.user.role === 'therapist' && mode === 'signup' ? '/dashboard/profile' : next, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const upd = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="min-h-[100svh] grid lg:grid-cols-2">
      <div className="keep-dark relative hidden lg:flex flex-col justify-end p-14 bg-ink text-cream overflow-hidden">
        <motion.div
          className="absolute -top-40 -left-40 size-[640px] rounded-full bg-[radial-gradient(circle,rgba(230,107,31,.55),transparent_60%)]"
          animate={{ x: [0, 60, 0], y: [0, 40, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div initial={{ rotate: -30, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} transition={{ duration: 1.2 }} className="absolute top-40 right-20 text-amber/80">
          <CloverMark className="size-40" />
        </motion.div>
        <div className="relative">
          <h2 className="text-5xl font-medium tracking-[-0.04em] leading-[1.05] max-w-md">
            {role === 'therapist' ? 'Grow your practice without giving up your evenings to admin.' : 'A calmer week starts with one conversation.'}
          </h2>
          <p className="mt-5 text-cream/60 max-w-sm">
            {role === 'therapist'
              ? 'Set your fee and hours. We handle scheduling, payments and the video room. You keep 90%.'
              : 'Your details are private and only shared with the therapist you book.'}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center px-5 pt-28 pb-12">
        <div className="w-full max-w-md">
          <div className="inline-flex rounded-full bg-sand p-1">
            {(['signup', 'signin'] as const).map((m) => (
              <button key={m} onClick={() => setMode(m)} className={cx('relative px-5 py-2 text-sm font-semibold rounded-full cursor-pointer', mode === m ? 'text-cream' : 'text-ink-soft')}>
                {mode === m && <motion.span layoutId="auth-tab" className="absolute inset-0 rounded-full bg-ink" />}
                <span className="relative">{m === 'signup' ? 'Create account' : 'Sign in'}</span>
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.h1 key={mode} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="mt-8 text-4xl font-medium tracking-[-0.04em]">
              {mode === 'signup' ? 'Welcome to Aetheria.' : 'Welcome back.'}
            </motion.h1>
          </AnimatePresence>

          {import.meta.env.VITE_PREVIEW && (
            <div className="mt-6 rounded-2xl bg-sand p-4">
              <div className="text-xs font-semibold">Preview: sign in as a demo account</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {[
                  ['Client', 'client.demo@aetheria.local'],
                  ['Therapist', 'arundhati.demo@aetheria.local'],
                  ['Admin', 'admin.demo@aetheria.local']
                ].map(([label, email]) => (
                  <button
                    key={email}
                    type="button"
                    className="rounded-full bg-ink text-cream px-4 py-2 text-xs font-semibold cursor-pointer hover:bg-ink/85"
                    onClick={async () => {
                      const r = await post<{ user: User }>('/auth/signin', { email, password: 'aetheria-demo-123' });
                      qc.setQueryData(['me'], { user: r.user, therapistProfile: null });
                      await qc.invalidateQueries({ queryKey: ['me'] });
                      navigate(next, { replace: true });
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <form onSubmit={submit} className="mt-8 space-y-4">
            <AnimatePresence initial={false}>
              {mode === 'signup' && (
                <motion.div key="signup-fields" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden space-y-4">
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {(['client', 'therapist'] as const).map((r) => (
                      <button
                        type="button"
                        key={r}
                        onClick={() => setRole(r)}
                        className={cx('rounded-2xl border p-4 text-left transition-colors cursor-pointer', role === r ? 'border-amber bg-amber/8' : 'border-ink/12 hover:border-ink/30')}
                      >
                        <div className="text-sm font-semibold">{r === 'client' ? "I'm looking for support" : "I'm a therapist"}</div>
                        <div className="text-xs text-ink-soft mt-0.5">{r === 'client' ? 'Book sessions' : 'Offer sessions'}</div>
                      </button>
                    ))}
                  </div>
                  <Field label="Full name">
                    <Input value={form.fullName} onChange={upd('fullName')} autoComplete="name" required={mode === 'signup'} />
                  </Field>
                </motion.div>
              )}
            </AnimatePresence>
            <Field label="Email">
              <Input type="email" value={form.email} onChange={upd('email')} autoComplete="email" required />
            </Field>
            <Field label="Password" hint={mode === 'signup' ? 'At least 10 characters.' : undefined}>
              <Input type="password" value={form.password} onChange={upd('password')} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={mode === 'signup' ? 10 : 1} />
            </Field>
            {mode === 'signup' && role === 'client' && (
              <Field label="What would you like to work on? (optional)" hint="Helps you remember why you started. Only you can see this.">
                <Input value={form.wellnessGoal} onChange={upd('wellnessGoal')} maxLength={300} />
              </Field>
            )}
            <AnimatePresence>
              {error && (
                <motion.p initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: [0, -6, 6, -3, 0] }} exit={{ opacity: 0 }} className="text-sm text-red-700 dark:text-red-400" role="alert">
                  {error}
                </motion.p>
              )}
            </AnimatePresence>
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              {mode === 'signup' ? 'Create account' : 'Sign in'}
            </Button>
            {mode === 'signup' && (
              <p className="text-xs text-ink-soft text-center">
                By continuing you agree to our{' '}
                <Link to="/legal/terms" className="underline">
                  Terms
                </Link>{' '}
                and{' '}
                <Link to="/legal/privacy" className="underline">
                  Privacy Policy
                </Link>
                .
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
