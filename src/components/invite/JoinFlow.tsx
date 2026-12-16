'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { passwordError } from '@/lib/password';
import { OtpVerify } from '@/components/auth/OtpVerify';

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Activation for admin-added people: email code, then a password, then the profile form. */
export function JoinFlow() {
  const router = useRouter();
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function sendCode(e: React.FormEvent) {
    e.preventDefault();
    if (!emailRe.test(email.trim())) { setError('Enter a valid email address.'); return; }
    setError(''); setStep('code');
  }

  /** The code proves the email. Link the account to its invitation before asking for a password. */
  async function afterCode() {
    setBusy(true); setError('');
    const sb = createClient();
    const { data: kind, error: claimErr } = await sb.rpc('claim_invite');
    setBusy(false);
    if (claimErr) { setError(claimErr.message); setStep('email'); await sb.auth.signOut(); return; }
    if (!kind) {
      await sb.auth.signOut();
      setError('We could not find an invitation for this email. Check the address, or ask your campus contact to add you.');
      setStep('email');
      return;
    }
    setStep('password');
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    const bad = passwordError(password, confirm);
    if (bad) { setError(bad); return; }
    setBusy(true); setError('');
    const { error: pwErr } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (pwErr) { setError(pwErr.message); return; }
    router.push('/complete-profile'); router.refresh();
  }

  return (
    <div className="glass mx-auto max-w-md space-y-6 p-8">
      {step === 'email' && (
        <form onSubmit={sendCode} className="space-y-4">
          <div>
            <label className="micro mb-2 block" htmlFor="join-email">Email from your invitation</label>
            <input id="join-email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
          </div>
          {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
          <button className="btn-primary w-full">Send me a code</button>
        </form>
      )}

      {step === 'code' && (
        <div className="space-y-4">
          <OtpVerify email={email.trim()} onVerified={afterCode} />
          {busy && <p className="micro">Checking your invitation…</p>}
          {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
          <button type="button" className="micro text-silver hover:text-snow" onClick={() => { setError(''); setStep('email'); }}>← Use a different email</button>
        </div>
      )}

      {step === 'password' && (
        <form onSubmit={savePassword} className="space-y-4">
          <p className="text-silver">Your email is confirmed. Choose a password. You will use it to log in next time.</p>
          <div>
            <label className="micro mb-2 block" htmlFor="join-pw">New password</label>
            <input id="join-pw" type="password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" />
          </div>
          <div>
            <label className="micro mb-2 block" htmlFor="join-pw2">Confirm password</label>
            <input id="join-pw2" type="password" required className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </div>
          {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save password and continue'}</button>
        </form>
      )}
    </div>
  );
}
