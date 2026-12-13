import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { api, post } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { Button, Field, Input } from '../../components/ui';

export default function AccountSettings() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [goal, setGoal] = useState(user?.wellnessGoal ?? '');
  const save = useMutation({
    mutationFn: () => api('/auth/me', { method: 'PATCH', json: { fullName, wellnessGoal: goal || null } }),
    onSuccess: () => {
      toast('success', 'Saved.');
      refresh();
    },
    onError: (e) => toast('error', (e as Error).message)
  });
  const signOutAll = useMutation({
    mutationFn: () => post('/auth/signout-all'),
    onSuccess: async () => {
      await refresh();
      navigate('/');
    }
  });
  return (
    <div className="max-w-xl space-y-10">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Email"><Input value={user?.email ?? ''} disabled /></Field>
        <Field label="Full name"><Input value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} /></Field>
        {user?.role === 'client' && (
          <Field label="What you're working on" hint="Only you can see this."><Input value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={300} /></Field>
        )}
        <Button type="submit" loading={save.isPending}>Save</Button>
      </form>
      <div className="rounded-3xl border border-ink/10 p-5">
        <h3 className="font-semibold">Security</h3>
        <p className="text-sm text-ink-soft mt-1">Sign out on every device where you're logged in.</p>
        <Button variant="ghost" size="sm" className="mt-4" onClick={() => signOutAll.mutate()} loading={signOutAll.isPending}>Sign out everywhere</Button>
      </div>
      <div className="rounded-3xl border border-ink/10 p-5">
        <h3 className="font-semibold">Your data</h3>
        <p className="text-sm text-ink-soft mt-1">To get a copy of your data or delete your account, email privacy@aetheria.example from your registered address. We respond within 30 days.</p>
      </div>
    </div>
  );
}
