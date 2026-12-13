import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import './index.css';
import { AuthProvider } from './lib/auth';
import { ToastProvider } from './lib/toast';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import { ApiError } from './lib/api';

const Landing = lazy(() => import('./pages/Landing'));
const Therapists = lazy(() => import('./pages/Therapists'));
const TherapistProfile = lazy(() => import('./pages/TherapistProfile'));
const Auth = lazy(() => import('./pages/Auth'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Dashboard = lazy(() => import('./pages/dashboard/Dashboard'));
const Session = lazy(() => import('./pages/Session'));
const Legal = lazy(() => import('./pages/Legal'));
const NotFound = lazy(() => import('./pages/NotFound'));

// The preview runs inside a sandboxed frame where URL paths can't be used, so it routes in memory.
const Router = import.meta.env.VITE_PREVIEW ? MemoryRouter : BrowserRouter;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
      refetchOnWindowFocus: false
    }
  }
});

const Fallback = () => (
  <div className="min-h-[60vh] grid place-items-center">
    <Spinner className="size-6" />
  </div>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <Router>
            <Suspense fallback={<Fallback />}>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<Landing />} />
                  <Route path="therapists" element={<Therapists />} />
                  <Route path="therapists/:slug" element={<TherapistProfile />} />
                  <Route path="auth" element={<Auth />} />
                  <Route path="checkout/:bookingId" element={<Checkout />} />
                  <Route path="dashboard/*" element={<Dashboard />} />
                  <Route path="session/:bookingId" element={<Session />} />
                  <Route path="legal/:doc" element={<Legal />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </Suspense>
          </Router>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>
);
