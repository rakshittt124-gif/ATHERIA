import { createContext, useContext, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, post } from './api';
import type { TherapistPrivate, User } from './types';

interface AuthState {
  user: User | null;
  therapistProfile: TherapistPrivate | null;
  loading: boolean;
  refresh: () => Promise<unknown>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['me'],
    queryFn: () => api<{ user: User | null; therapistProfile: TherapistPrivate | null }>('/auth/me'),
    staleTime: 60_000
  });
  const value: AuthState = {
    user: q.data?.user ?? null,
    therapistProfile: q.data?.therapistProfile ?? null,
    loading: q.isLoading,
    refresh: () => qc.invalidateQueries({ queryKey: ['me'] }),
    signOut: async () => {
      await post('/auth/signout');
      qc.clear();
      await qc.invalidateQueries({ queryKey: ['me'] });
    }
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
