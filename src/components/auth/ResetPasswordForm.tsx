'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { passwordError } from '@/lib/password';
import { pendingAuthenticator } from '@/lib/mfa';
import { StepUpCode } from './StepUpCode';

/**
 * Reached from the reset email. The email link carries a one-time token (token_hash). We verify it here, in
 * the browser, so it works from any browser and link scanners cannot use it up. Old links that carry a
 * sign-in code are handled by /auth/callback, which leaves a session behind; we accept that too.
 */
export function ResetPasswordForm() {
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'ready' | 'expired'>('checking');
  const started = useRef(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mfaFactor, setMfaFactor] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return; // React may run effects twice in development; a token can be used once
    started.current = true;
    const sb = createClient();
    const params = new URLSearchParams(window.location.search);
    const tokenHash = params.get('token_hash');
    const type = params.get('type');
    (async () => {
      if (tokenHash && type === 'recovery') {
        const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
        window.history.replaceState(null, '', window.location.pathname); // keep the token out of the address bar
        setState(error ? 'expired' : 'ready');
        return;
      }
      const { data } = await sb.auth.getUser();
      setState(data.user ? 'ready' : 'expired');
    })();
  }, []);

  async function finish() {
    setBusy(true); setError('');
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    setMfaFactor(null);
    if (error) { setError(error.message); return; }
    router.push('/profile'); router.refresh();
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const bad = passwordError(password, confirm);
    if (bad) { setError(bad); return; }
    setBusy(true); setError('');
    const factor = await pendingAuthenticator();
    setBusy(false);
    if (factor) { setMfaFactor(factor); return; }
    await finish();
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

  if (mfaFactor) {
    return (
      <div className="glass mx-auto max-w-md p-8">
        <StepUpCode factorId={mfaFactor} onVerified={finish} onCancel={() => setMfaFactor(null)} />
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
