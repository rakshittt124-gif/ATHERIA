import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutlet } from 'react-router';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import Lenis from 'lenis';
import { Menu, X, LifeBuoy, LayoutDashboard, Sun, Moon } from 'lucide-react';
import { setTheme, useTheme } from '../lib/theme';
import { useAuth } from '../lib/auth';
import { CloverMark, Spinner, cx } from './ui';

function useSmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    let raf = 0;
    const loop = (t: number) => {
      lenis.raf(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // Smooth anchor links (#therapists etc.)
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a) return;
      const el = document.querySelector(a.getAttribute('href')!);
      if (el) {
        e.preventDefault();
        lenis.scrollTo(el as HTMLElement, { offset: -80 });
      }
    };
    document.addEventListener('click', onClick);
    (window as any).__lenis = lenis;
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('click', onClick);
      lenis.destroy();
    };
  }, []);
}

function Nav() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const links = [
    { to: '/therapists', label: 'Therapists' },
    { to: '/#how-it-works', label: 'How it works' },
    { to: '/#calibrator', label: 'Find your fit' },
    { to: '/#faq', label: 'FAQ' }
  ];

  return (
    <header className="fixed top-3 inset-x-0 z-50 px-3 sm:px-6">
      <motion.nav
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className={cx(
          'mx-auto max-w-[1220px] flex items-center justify-between rounded-full pl-5 pr-2 h-14 transition-[background,box-shadow,border-color] duration-500 border',
          scrolled || open ? 'bg-cream/85 backdrop-blur-xl border-ink/10 shadow-[0_8px_30px_rgba(39,38,36,.08)]' : 'bg-transparent border-transparent'
        )}
      >
        <Link to="/" className="flex items-center gap-2 focus-ring rounded-full" aria-label="Orbmind home">
          <motion.span whileHover={{ rotate: 90 }} transition={{ type: 'spring', stiffness: 200 }} className="text-amber">
            <CloverMark className="size-6" />
          </motion.span>
          <span className="text-lg font-semibold tracking-tight">orbmind</span>
        </Link>
        <div className="hidden md:flex items-center gap-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                cx('relative px-4 py-2 text-sm font-medium rounded-full transition-colors hover:text-ink', isActive && !l.to.includes('#') ? 'text-ink' : 'text-ink-soft')
              }
            >
              {({ isActive }) => (
                <>
                  {l.label}
                  {isActive && !l.to.includes('#') && (
                    <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-ink/6" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          {user ? (
            <Link to="/dashboard" className="focus-ring hidden sm:inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-semibold bg-ink text-cream hover:bg-ink/85 transition">
              <LayoutDashboard className="size-4" /> {user.role === 'admin' ? 'Console' : 'My space'}
            </Link>
          ) : (
            <>
              <Link to="/auth?mode=signin" className="hidden sm:inline-flex h-10 px-4 items-center text-sm font-semibold text-ink-soft hover:text-ink">
                Sign in
              </Link>
              <Link to="/therapists" className="focus-ring inline-flex h-10 px-5 items-center rounded-full text-sm font-semibold bg-ink text-cream hover:bg-ink/85 transition">
                <span className="sm:hidden">Book</span>
                <span className="hidden sm:inline">Book a session</span>
              </Link>
            </>
          )}
          <button onClick={() => setOpen(!open)} className="md:hidden size-10 grid place-items-center rounded-full hover:bg-ink/5" aria-label="Menu" aria-expanded={open}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </motion.nav>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            className="md:hidden mx-auto max-w-[1220px] mt-2 rounded-3xl bg-cream/95 backdrop-blur-xl border border-ink/10 p-3 shadow-xl"
          >
            {links.map((l, i) => (
              <motion.div key={l.to} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                <Link to={l.to} className="block px-4 py-3 rounded-2xl text-base font-medium hover:bg-ink/5">
                  {l.label}
                </Link>
              </motion.div>
            ))}
            <Link to={user ? '/dashboard' : '/auth'} className="block px-4 py-3 rounded-2xl text-base font-semibold text-amber-deep hover:bg-ink/5">
              {user ? 'My space' : 'Sign in / Create account'}
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export function CrisisNote({ className }: { className?: string }) {
  return (
    <div className={cx('flex items-start gap-3 rounded-2xl bg-ink/[.04] border border-ink/8 p-4 text-xs text-ink-soft leading-relaxed', className)}>
      <LifeBuoy className="size-4 shrink-0 text-amber mt-0.5" />
      <p>
        <strong className="text-ink">In crisis or thinking about harming yourself?</strong> Orbmind is not an emergency service. In India call{' '}
        <a className="underline font-semibold text-ink" href="tel:14416">Tele-MANAS 14416</a> (24×7, free) or{' '}
        <a className="underline font-semibold text-ink" href="tel:112">112</a> for emergencies.
      </p>
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-24 border-t border-ink/10 bg-sand/60">
      <div className="max-w-[1220px] mx-auto px-5 sm:px-10 py-14 grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <CloverMark className="size-6 text-amber" />
            <span className="text-lg font-semibold">orbmind</span>
          </div>
          <p className="text-sm text-ink-soft max-w-xs">An early prototype of private 1:1 therapy, offline or online. We’ll test it and launch it after funding.</p>
          <CrisisNote />
        </div>
        {[
          { h: 'Clients', l: [['Find a therapist', '/therapists'], ['How it works', '/#how-it-works'], ['Our plan', '/#plan'], ['FAQ', '/#faq']] },
          { h: 'Therapists', l: [['Join Orbmind', '/auth?mode=signup&role=therapist'], ['Therapist sign in', '/auth?mode=signin']] },
          { h: 'Legal', l: [['Privacy', '/legal/privacy'], ['Terms', '/legal/terms'], ['Refunds', '/legal/terms#refunds']] }
        ].map((col) => (
          <div key={col.h}>
            <h4 className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-soft mb-4">{col.h}</h4>
            <ul className="space-y-2.5">
              {col.l.map(([label, to]) => (
                <li key={to}>
                  <Link to={to} className="text-sm hover:text-amber-deep transition-colors">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="max-w-[1220px] mx-auto px-5 sm:px-10 pb-8 text-xs text-ink-soft">© {new Date().getFullYear()} Orbmind. All rights reserved.</div>
    </footer>
  );
}

function PreviewBadge() {
  if (!import.meta.env.VITE_PREVIEW) return null;
  return (
    <div className="fixed bottom-4 left-4 z-[80] flex items-center gap-2 keep-dark panel-lift rounded-full bg-ink/90 text-cream text-[11px] pl-3 pr-1 py-1 shadow-xl backdrop-blur">
      <span className="size-1.5 rounded-full bg-amber animate-pulse" />
      Prototype · therapists and payments are simulated
      <button
        className="ml-1 rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-1 cursor-pointer"
        onClick={async () => {
          const { resetPreview } = await import('../lib/preview/mockApi');
          resetPreview();
          location.reload();
        }}
      >
        Reset
      </button>
    </div>
  );
}

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  return <motion.div style={{ scaleX }} className="fixed top-0 left-0 right-0 h-[2px] origin-left bg-amber z-[70]" />;
}

export function Layout() {
  useSmoothScroll();
  const location = useLocation();
  const navigate = useNavigate();
  const outlet = useOutlet();
  const immersive = location.pathname.startsWith('/session/');

  // Scroll to hash targets after route changes, otherwise to top.
  useEffect(() => {
    const lenis = (window as any).__lenis as Lenis | undefined;
    if (location.hash) {
      const t = setTimeout(() => {
        const el = document.querySelector(location.hash);
        if (el) (lenis ? lenis.scrollTo(el as HTMLElement, { offset: -80 }) : el.scrollIntoView({ behavior: 'smooth' }));
      }, 80);
      return () => clearTimeout(t);
    }
    lenis ? lenis.scrollTo(0, { immediate: true }) : window.scrollTo(0, 0);
  }, [location.pathname, location.hash, navigate]);

  const fallback = (
    <div className="min-h-[70vh] grid place-items-center">
      <Spinner className="size-6" />
    </div>
  );
  if (immersive) return <Suspense fallback={fallback}><Outlet /></Suspense>;
  return (
    <div className="grain min-h-dvh flex flex-col">
      <ScrollProgress />
      <PreviewBadge />
      <Nav />
      <AnimatePresence mode="wait">
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -10, filter: 'blur(6px)' }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="flex-1"
        >
          <Suspense fallback={fallback}>{outlet}</Suspense>
        </motion.main>
      </AnimatePresence>
      <Footer />
    </div>
  );
}

export function ThemeToggle() {
  const theme = useTheme();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={(e) => setTheme(dark ? 'light' : 'dark', { x: e.clientX, y: e.clientY })}
      className="focus-ring relative size-10 grid place-items-center rounded-full hover:bg-ink/6 cursor-pointer overflow-hidden"
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Light theme' : 'Dark theme'}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ y: dark ? 18 : -18, rotate: -90, opacity: 0 }}
          animate={{ y: 0, rotate: 0, opacity: 1 }}
          exit={{ y: dark ? -18 : 18, rotate: 90, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 26 }}
          className="grid place-items-center"
        >
          {dark ? <Moon className="size-[18px] text-amber" /> : <Sun className="size-[18px]" />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
