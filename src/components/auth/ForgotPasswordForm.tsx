'use client';
import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

/** Sends a password-reset link. The link must be opened in the same browser, because the sign-in code is kept there. */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setBusy(false);
    if (error) { setError(error.message); return; }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="glass mx-auto max-w-md space-y-4 p-8">
        <p className="text-snow">If an account exists for <span className="text-glacial">{email.trim()}</span>, a reset link is on its way.</p>
        <p className="text-silver">Open it in this same browser. The link expires after one hour. Check your spam folder if it does not arrive.</p>
        <Link href="/login" className="btn-ghost inline-flex">Back to log in</Link>
      </div>
    );
  }

  return (
    <form onSubmit={send} className="glass mx-auto max-w-md space-y-4 p-8">
      <div>
        <label className="micro mb-2 block" htmlFor="fp-email">Email address</label>
        <input id="fp-email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
      </div>
      {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Email me a reset link'}</button>
    </form>
  );
}
