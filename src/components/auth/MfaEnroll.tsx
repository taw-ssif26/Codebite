'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { qrSrc, verifyTotp } from '@/lib/mfa';

type Pending = { id: string; qr: string; secret: string };

/** First-time 2FA setup: show a QR code and setup key, then confirm one code from the authenticator app. */
export function MfaEnroll({ next }: { next: string }) {
  const router = useRouter();
  const started = useRef(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function start() {
    setLoading(true); setError(''); setPending(null);
    const sb = createClient();
    // Remove abandoned, never-confirmed factors so only one pending set-up exists at a time.
    const { data: list, error: listErr } = await sb.auth.mfa.listFactors();
    if (listErr) { setError(`Could not check your two-factor status: ${listErr.message}`); setLoading(false); return; }
    // `totp` only lists confirmed factors; leftovers from abandoned attempts are in `all`.
    for (const f of list?.all ?? []) {
      if (f.factor_type === 'totp' && (f.status as string) === 'unverified') {
        const { error: rmErr } = await sb.auth.mfa.unenroll({ factorId: f.id });
        if (rmErr) { setError(`Could not clear an earlier set-up attempt: ${rmErr.message}`); setLoading(false); return; }
      }
    }
    // A unique name per attempt, so a leftover factor can never clash with a new one.
    const friendlyName = `CodeBite admin ${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}`;
    const { data, error: enrollErr } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName });
    setLoading(false);
    if (enrollErr || !data) { setError(enrollErr?.message ?? 'Could not start two-factor set-up.'); return; }
    setPending({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  useEffect(() => {
    if (started.current) return; // React may run effects twice in development
    started.current = true;
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        <li>1. Open Google Authenticator, Microsoft Authenticator, Authy or any TOTP app.</li>
        <li>2. Scan the QR code, or type the setup key in by hand.</li>
        <li>3. Enter the 6-digit code the app shows.</li>
      </ol>

      {loading && <p className="micro flex items-center gap-2"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember" />Creating your set-up code…</p>}

      {error && (
        <div role="alert" className="space-y-3 rounded-xl border border-sunlight/40 bg-sunlight/5 p-4">
          <p className="text-sunlight">{error}</p>
          <p className="text-sm text-silver">
            If this mentions MFA or factors being disabled, turn on TOTP in Supabase under Authentication → Sign In / Providers (Multi-factor), then try again.
          </p>
          <button type="button" className="btn-ghost !py-2" onClick={() => { started.current = true; start(); }}>Try again</button>
        </div>
      )}

      {pending && (
        <>
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrSrc(pending.qr)} alt="QR code for your authenticator app" width={192} height={192} className="h-48 w-48 shrink-0 rounded-xl bg-white p-2" />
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
            <button className="btn-primary w-full" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Turn on two-factor sign-in'}</button>
          </form>
        </>
      )}
    </div>
  );
}
