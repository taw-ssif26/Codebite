'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { verifyTotp } from '@/lib/mfa';

type Pending = { id: string; qr: string; secret: string };

/** First-time 2FA setup: show a QR code, then confirm one code from the authenticator app. */
export function MfaEnroll({ next }: { next: string }) {
  const router = useRouter();
  const started = useRef(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (started.current) return; // React may run effects twice in development
    started.current = true;
    (async () => {
      const sb = createClient();
      // Remove abandoned, never-confirmed factors so only one pending set-up exists at a time.
      const { data: list } = await sb.auth.mfa.listFactors();
      for (const f of list?.totp ?? []) {
        if ((f.status as string) === 'unverified') await sb.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'CodeBite admin' });
      if (error || !data) { setError(error?.message ?? 'Could not start two-factor set-up.'); return; }
      setPending({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    })();
  }, []);

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!pending) return;
    setBusy(true); setError('');
    const err = await verifyTotp(pending.id, code);
    setBusy(false);
    if (err) { setError(err); return; }
    router.push(next); router.refresh();
  }

  return (
    <div className="glass mx-auto max-w-xl space-y-6 p-6 sm:p-8">
      <ol className="space-y-2 text-silver">
        <li>1. Install Google Authenticator, Microsoft Authenticator, Authy or any TOTP app.</li>
        <li>2. Scan the code below, or type the setup key in by hand.</li>
        <li>3. Enter the 6-digit code the app shows to finish.</li>
      </ol>
      {pending ? (
        <>
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pending.qr} alt="Scan this code with your authenticator app" className="h-48 w-48 rounded-xl bg-white p-2" />
            <div className="min-w-0 flex-1">
              <p className="micro mb-2">Setup key</p>
              <code className="tnum block break-all rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-glacial">{pending.secret}</code>
            </div>
          </div>
          <form onSubmit={confirm} className="space-y-4">
            <div>
              <label className="micro mb-2 block" htmlFor="mfa-code">6-digit code</label>
              <input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="input tnum text-center text-2xl tracking-[.4em]"
                value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" />
            </div>
            {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
            <button className="btn-primary w-full" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Turn on two-factor sign-in'}</button>
          </form>
        </>
      ) : (
        <p className="micro">{error || 'Preparing your set-up code…'}</p>
      )}
    </div>
  );
}
