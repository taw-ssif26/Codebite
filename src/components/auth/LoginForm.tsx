'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { passwordError } from '@/lib/password';
import { OtpVerify } from './OtpVerify';

// password: the everyday sign-in. code: email one-time code, used to recover access and verify the address.
// setpw: after a verified code, the visitor chooses a password (new accounts and anyone who has none yet).
type Mode = 'password' | 'code' | 'setpw';

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const done = () => { router.push(next || '/profile'); router.refresh(); };

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) { setError('That email and password do not match. Try again, or use a code instead.'); return; }
    done();
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    const bad = passwordError(password, confirm);
    if (bad) { setError(bad); return; }
    setBusy(true); setError('');
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) { setError(error.message); return; }
    done();
  }

  const fieldClass = 'input';

  return (
    <div className="glass mx-auto max-w-md p-8">
      {mode === 'password' && (
        <form onSubmit={signIn} className="space-y-4">
          <div>
            <label className="micro mb-2 block" htmlFor="login-email">Email address</label>
            <input id="login-email" type="email" required className={fieldClass} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
          </div>
          <div>
            <label className="micro mb-2 block" htmlFor="login-password">Password</label>
            <input id="login-password" type="password" required className={fieldClass} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </div>
          {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Log in'}</button>
          <p className="text-center text-sm text-silver">
            <button type="button" className="text-glacial underline underline-offset-4" onClick={() => { setError(''); setMode('code'); }} disabled={!email.trim()}>
              Forgot password, or never set one? Email me a code
            </button>
            {!email.trim() && <span className="mt-1 block text-xs">Enter your email above first.</span>}
          </p>
          <p className="text-center text-sm text-silver">
            <Link href="/forgot-password" className="text-glacial underline underline-offset-4">Reset my password by email link</Link>
          </p>
        </form>
      )}

      {mode === 'code' && (
        <div className="space-y-4">
          <OtpVerify email={email.trim()} createUser={false} onVerified={() => { setError(''); setMode('setpw'); }} />
          <button type="button" className="micro text-silver hover:text-snow" onClick={() => setMode('password')}>← Back to password</button>
        </div>
      )}

      {mode === 'setpw' && (
        <form onSubmit={savePassword} className="space-y-4">
          <p className="text-silver">Your email is verified. Choose a password so you can log in next time without a code.</p>
          <div>
            <label className="micro mb-2 block" htmlFor="new-password">New password</label>
            <input id="new-password" type="password" required className={fieldClass} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" />
          </div>
          <div>
            <label className="micro mb-2 block" htmlFor="confirm-password">Confirm password</label>
            <input id="confirm-password" type="password" required className={fieldClass} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </div>
          {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
            <button type="button" className="btn-ghost" onClick={done}>Skip for now</button>
          </div>
        </form>
      )}
    </div>
  );
}
