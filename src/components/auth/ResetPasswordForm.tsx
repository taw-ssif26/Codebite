'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { passwordError } from '@/lib/password';

/** Reached from the reset email. The callback has already turned the link into a session, so we only set the new password. */
export function ResetPasswordForm() {
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'ready' | 'expired'>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setState(data.user ? 'ready' : 'expired'));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const bad = passwordError(password, confirm);
    if (bad) { setError(bad); return; }
    setBusy(true); setError('');
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) { setError(error.message); return; }
    router.push('/profile'); router.refresh();
  }

  if (state === 'checking') return <p className="micro glass mx-auto max-w-md p-8">Checking your link…</p>;

  if (state === 'expired') {
    return (
      <div className="glass mx-auto max-w-md space-y-4 p-8">
        <p className="text-snow">This reset link has expired or was already used.</p>
        <Link href="/forgot-password" className="btn-primary inline-flex">Request a new link</Link>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="glass mx-auto max-w-md space-y-4 p-8">
      <div>
        <label className="micro mb-2 block" htmlFor="rp-new">New password</label>
        <input id="rp-new" type="password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" />
      </div>
      <div>
        <label className="micro mb-2 block" htmlFor="rp-confirm">Confirm new password</label>
        <input id="rp-confirm" type="password" required className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
      </div>
      {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
    </form>
  );
}
