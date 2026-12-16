'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { verifyTotp } from '@/lib/mfa';

/** Asks an admin who already has 2FA for the current code from their authenticator app. */
export function MfaChallenge({ factorId, next }: { factorId: string; next: string }) {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    const err = await verifyTotp(factorId, code);
    setBusy(false);
    if (err) { setError(err); return; }
    router.push(next); router.refresh();
  }

  return (
    <form onSubmit={submit} className="glass mx-auto max-w-md space-y-5 p-6 sm:p-8">
      <div>
        <label className="micro mb-2 block" htmlFor="mfa-challenge">6-digit code</label>
        <input id="mfa-challenge" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus className="input tnum text-center text-2xl tracking-[.4em]"
          value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" />
      </div>
      {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
      <button className="btn-primary w-full" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Continue'}</button>
    </form>
  );
}
