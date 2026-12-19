'use client';
import { useState } from 'react';
import { verifyTotp } from '@/lib/mfa';

/** Asks for the current code from the authenticator app before a password change is allowed. */
export function StepUpCode({ factorId, onVerified, onCancel }: {
  factorId: string; onVerified: () => Promise<void> | void; onCancel: () => void;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    const err = await verifyTotp(factorId, code);
    if (err) { setBusy(false); setError(err); return; }
    await onVerified();
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-silver">Your account uses an authenticator app. Enter the 6-digit code from it to confirm this change.</p>
      <div>
        <label className="micro mb-2 block" htmlFor="step-up-code">Authenticator code</label>
        <input id="step-up-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus
          className="input tnum text-center text-2xl tracking-[.4em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" />
      </div>
      {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button className="btn-primary" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Confirm and save'}</button>
        <button type="button" className="btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </form>
  );
}
