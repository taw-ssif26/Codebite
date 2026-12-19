'use client';
import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { passwordError } from '@/lib/password';
import { pendingAuthenticator } from '@/lib/mfa';
import { StepUpCode } from './StepUpCode';

/**
 * Change the password of a signed-in account. The current password is checked again first,
 * so someone using an unlocked browser cannot change it without knowing the old one.
 * Accounts with an authenticator app also confirm with a code.
 */
export function ChangePassword({ email }: { email: string }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [forgot, setForgot] = useState(false);
  const [mfaFactor, setMfaFactor] = useState<string | null>(null);

  async function commit() {
    setBusy(true); setMsg(null);
    const { error } = await createClient().auth.updateUser({ password: next });
    setBusy(false);
    setMfaFactor(null);
    if (error) { setMsg({ tone: 'err', text: error.message }); return; }
    setCurrent(''); setNext(''); setConfirm('');
    setMsg({ tone: 'ok', text: 'Password changed. Use the new one next time you log in.' });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null); setForgot(false);
    const bad = passwordError(next, confirm);
    if (bad) { setMsg({ tone: 'err', text: bad }); return; }
    if (next === current) { setMsg({ tone: 'err', text: 'Choose a password that is different from the current one.' }); return; }
    setBusy(true);
    const check = await createClient().auth.signInWithPassword({ email, password: current });
    if (check.error) {
      setBusy(false);
      setMsg({ tone: 'err', text: 'Your current password is not right.' });
      setForgot(true);
      return;
    }
    const factor = await pendingAuthenticator();
    if (factor) { setBusy(false); setMfaFactor(factor); return; }
    await commit();
  }

  if (mfaFactor) {
    return (
      <div className="max-w-md">
        <StepUpCode factorId={mfaFactor} onVerified={commit} onCancel={() => { setMfaFactor(null); setBusy(false); }} />
        {msg && <p role="alert" className="mt-4 text-sm text-sunlight">{msg.text}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="max-w-md space-y-4">
      <div>
        <label className="micro mb-2 block" htmlFor="cp-current">Current password</label>
        <input id="cp-current" type="password" required className="input" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
      </div>
      <div>
        <label className="micro mb-2 block" htmlFor="cp-new">New password</label>
        <input id="cp-new" type="password" required className="input" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" />
      </div>
      <div>
        <label className="micro mb-2 block" htmlFor="cp-confirm">Confirm new password</label>
        <input id="cp-confirm" type="password" required className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
      </div>
      {msg && <p role={msg.tone === 'err' ? 'alert' : 'status'} className={`text-sm ${msg.tone === 'err' ? 'text-sunlight' : 'text-glacial'}`}>{msg.text}</p>}
      {forgot && (
        <p className="text-sm text-silver">
          Forgotten it, or never set one? <Link href="/forgot-password" className="text-glacial underline underline-offset-4">Email me a reset link</Link>.
        </p>
      )}
      <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
    </form>
  );
}
