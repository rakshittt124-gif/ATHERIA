import { useEffect } from 'react';
import { NavLink, Route, Routes, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { Spinner, cx } from '../../components/ui';
import ClientHome from './ClientHome';
import { TherapistHome, TherapistAvailability, TherapistProfileEditor } from './Therapist';
import { AdminOverview, AdminTherapists, AdminBookings, AdminAudit } from './Admin';
import AccountSettings from './Account';

const tabsFor = {
  client: [
    ['', 'My sessions'],
    ['account', 'Account']
  ],
  therapist: [
    ['', 'Overview'],
    ['availability', 'Availability'],
    ['profile', 'Profile'],
    ['account', 'Account']
  ],
  admin: [
    ['', 'Overview'],
    ['therapists', 'Therapists'],
    ['bookings', 'Bookings'],
    ['audit', 'Audit log'],
    ['account', 'Account']
  ]
} as const;

export default function Dashboard() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !user) navigate('/auth?mode=signin&next=/dashboard', { replace: true });
  }, [loading, user, navigate]);
  if (loading || !user)
    return (
      <div className="min-h-[70vh] grid place-items-center">
        <Spinner className="size-6" />
      </div>
    );

  const tabs = tabsFor[user.role];
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="max-w-[1220px] mx-auto px-5 sm:px-10 pt-28 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-clay">{user.role === 'admin' ? 'Admin console' : user.role === 'therapist' ? 'Practice' : 'My space'}</div>
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-2 text-4xl sm:text-5xl font-medium tracking-[-0.04em]">
            {greeting}, {user.fullName.split(' ')[0]}.
          </motion.h1>
        </div>
        <button
          onClick={async () => {
            await signOut();
            navigate('/');
          }}
          className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink cursor-pointer"
        >
          <LogOut className="size-4" /> Sign out
        </button>
      </div>
      <nav className="mt-8 flex gap-1 overflow-x-auto border-b border-ink/10">
        {tabs.map(([path, label]) => (
          <NavLink key={path} to={`/dashboard${path ? `/${path}` : ''}`} end className={({ isActive }) => cx('relative px-4 py-3 text-sm font-semibold whitespace-nowrap', isActive ? 'text-ink' : 'text-ink-soft hover:text-ink')}>
            {({ isActive }) => (
              <>
                {label}
                {isActive && <motion.span layoutId="dash-tab" className="absolute left-2 right-2 -bottom-px h-0.5 bg-amber rounded-full" />}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="mt-8">
        <Routes>
          {user.role === 'client' && <Route index element={<ClientHome />} />}
          {user.role === 'therapist' && (
            <>
              <Route index element={<TherapistHome />} />
              <Route path="availability" element={<TherapistAvailability />} />
              <Route path="profile" element={<TherapistProfileEditor />} />
            </>
          )}
          {user.role === 'admin' && (
            <>
              <Route index element={<AdminOverview />} />
              <Route path="therapists" element={<AdminTherapists />} />
              <Route path="bookings" element={<AdminBookings />} />
              <Route path="audit" element={<AdminAudit />} />
            </>
          )}
          <Route path="account" element={<AccountSettings />} />
          <Route path="*" element={<p className="text-ink-soft">Nothing here.</p>} />
        </Routes>
      </div>
    </div>
  );
}
