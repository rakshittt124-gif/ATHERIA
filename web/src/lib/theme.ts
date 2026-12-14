import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

export type Theme = 'light' | 'dark';
const KEY = 'aetheria-theme';
const root = () => document.documentElement;

export function getTheme(): Theme {
  return root().getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function subscribe(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(root(), { attributes: true, attributeFilter: ['data-theme'] });
  // Follow the OS setting until the person picks a theme themselves.
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onOs = () => {
    if (!safeGet()) apply(mq.matches ? 'dark' : 'light');
  };
  mq.addEventListener('change', onOs);
  return () => {
    mo.disconnect();
    mq.removeEventListener('change', onOs);
  };
}

function safeGet() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function apply(theme: Theme) {
  root().setAttribute('data-theme', theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#131211' : '#FAF7F0');
}

export function useTheme() {
  return useSyncExternalStore(subscribe, getTheme, () => 'light' as Theme);
}

/** Switch theme; with View Transitions support the new theme spreads out in a circle from (x, y). */
export function setTheme(theme: Theme, origin?: { x: number; y: number }) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* storage blocked: still switch for this visit */
  }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  if (!doc.startViewTransition || reduce || !origin) {
    apply(theme);
    return;
  }
  const r = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y));
  const t = doc.startViewTransition(() => flushSync(() => apply(theme)));
  t.ready
    .then(() =>
      root().animate(
        { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${r}px at ${origin.x}px ${origin.y}px)`] },
        { duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
      )
    )
    .catch(() => {});
}
