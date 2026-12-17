'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { PhotoCropper } from '@/components/register/PhotoCropper';
import { AMB_LABELS, missingAmbFields, type AmbField } from '@/lib/ambassadorProfile';

type Values = { full_name: string; phone: string; institution: string; department: string; bio: string };

/**
 * Ambassador details form, used in two places:
 * - mode "invite": first sign-in of an admin-added ambassador. Creates the ambassador profile.
 * - mode "update": an existing ambassador whose details are incomplete. Updates their row.
 * Every field is required. The photo is required only when none is on file.
 */
export function CompleteAmbassador({ mode, userId, initial, hasPhoto, photoUrl }: {
  mode: 'invite' | 'update'; userId: string; initial: Values; hasPhoto: boolean; photoUrl: string | null;
}) {
  const router = useRouter();
  const [f, setF] = useState<Values>(initial);
  const [consent, setConsent] = useState(false);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Values>(k: K, v: Values[K]) => setF((p) => ({ ...p, [k]: v }));

  const missing: AmbField[] = missingAmbFields({ ...f, photo_path: hasPhoto || photo ? 'on-file' : null });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (missing.length) { setError(`Still needed: ${missing.map((k) => AMB_LABELS[k]).join(', ')}.`); return; }
    if (mode === 'invite' && !consent) { setError('Please confirm your details to continue.'); return; }
    setBusy(true); setError('');
    const sb = createClient();
    const path = `${userId}/photo.jpg`;
    let photoPath: string | null = hasPhoto ? path : null;
    if (photo) {
      const up = await sb.storage.from('ambassadors').upload(path, photo, { upsert: true, contentType: 'image/jpeg' });
      if (up.error) { setBusy(false); setError(`Photo upload failed: ${up.error.message}`); return; }
      photoPath = path;
    }
    const values = {
      full_name: f.full_name.trim(), phone: f.phone.trim(), institution: f.institution.trim(),
      department: f.department.trim(), bio: f.bio.trim(),
    };
    if (mode === 'invite') {
      const { error: rpcErr } = await sb.rpc('complete_invite_profile', { p: { ...values, consent, photo_path: photoPath } });
      if (rpcErr) { setBusy(false); setError(rpcErr.message); return; }
    } else {
      const { data, error: upErr } = await sb.from('ambassadors').update({ ...values, photo_path: photoPath })
        .eq('user_id', userId).select('id').maybeSingle();
      if (upErr) { setBusy(false); setError(upErr.message); return; }
      if (!data) { setBusy(false); setError('Not saved. Your session may have expired. Log in again.'); return; }
    }
    router.push('/ambassador/dashboard');
    router.refresh();
  }

  const label = 'micro mb-2 block';
  return (
    <form onSubmit={save} className="glass mx-auto max-w-2xl space-y-6 p-6 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label className={label} htmlFor="amb-name">Full name</label><input id="amb-name" className="input" value={f.full_name} onChange={(e) => set('full_name', e.target.value)} /></div>
        <div><label className={label} htmlFor="amb-phone">Phone number</label><input id="amb-phone" className="input" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+880 1XXX-XXXXXX" /></div>
        <div><label className={label} htmlFor="amb-inst">Institution</label><input id="amb-inst" className="input" value={f.institution} onChange={(e) => set('institution', e.target.value)} placeholder="School, college or university" /></div>
        <div><label className={label} htmlFor="amb-dept">Department / year</label><input id="amb-dept" className="input" value={f.department} onChange={(e) => set('department', e.target.value)} placeholder="e.g. CSE, 2nd year" /></div>
      </div>
      <div>
        <label className={label} htmlFor="amb-bio">Why you want to represent CodeBite</label>
        <textarea id="amb-bio" className="input min-h-24" value={f.bio} onChange={(e) => set('bio', e.target.value)} />
      </div>
      <div>
        <p className={label}>Ambassador photo</p>
        <p className="mb-3 text-sm text-silver">Shown on the public ambassadors page and the leaderboard.</p>
        <PhotoCropper onChange={setPhoto} initialUrl={photoUrl} />
      </div>

      {mode === 'invite' && (
        <label className="flex items-start gap-3 text-sm text-silver">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-[rgb(var(--accent-cyan))]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>I confirm these details are correct and agree to CodeBite storing them to run the ambassador programme.</span>
        </label>
      )}

      {missing.length > 0 && (
        <p className="text-sm text-silver">Still needed: <span className="text-sunlight">{missing.map((k) => AMB_LABELS[k]).join(', ')}</span></p>
      )}
      {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save and open my dashboard'}</button>
    </form>
  );
}
