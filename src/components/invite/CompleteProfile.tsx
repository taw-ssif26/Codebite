'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { sendWelcomeEmail } from '@/app/actions/email';
import { EXPERIENCE, FIELDS, GRADES } from '@/lib/constants';
import { PhotoCropper } from '@/components/register/PhotoCropper';
import type { Invite } from '@/lib/types';

const phoneRe = /^\+?[0-9\s-]{7,16}$/;
const field = 'micro mb-2 block';

/** First sign-in of an admin-added student. Fills in what the sheet left out, and the photo unlocks the pass. */
export function CompleteProfile({ invite, userId }: { invite: Invite; userId: string }) {
  const router = useRouter();
  const [f, setF] = useState({
    full_name: invite.full_name, phone: invite.phone, institution: invite.institution,
    grade: invite.grade ?? '', address: invite.address, experience: invite.experience ?? '',
    preferred_field: invite.preferred_field ?? '',
  });
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  function problem(): string {
    if (f.full_name.trim().length < 2) return 'Enter your full name.';
    if (!phoneRe.test(f.phone.trim())) return 'Enter a valid phone number.';
    if (f.institution.trim().length < 2) return 'Enter your institution.';
    if (!f.grade) return 'Choose your level.';
    if (f.address.trim().length < 5) return 'Enter your full address.';
    if (!f.experience) return 'Choose your experience level.';
    if (!photo) return 'Add and crop your pass photo.';
    return '';
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const bad = problem();
    if (bad) { setError(bad); return; }
    setBusy(true); setError('');
    const sb = createClient();
    const path = `${userId}/photo.jpg`;
    const up = await sb.storage.from('student-photos').upload(path, photo!, { upsert: true, contentType: 'image/jpeg' });
    if (up.error) { setBusy(false); setError(`Photo upload failed: ${up.error.message}`); return; }
    const { error: saveErr } = await sb.rpc('complete_invite_profile', {
      p: {
        full_name: f.full_name.trim(), phone: f.phone.trim(), institution: f.institution.trim(), grade: f.grade,
        address: f.address.trim(), experience: f.experience, preferred_field: f.preferred_field, photo_path: path,
      },
    });
    if (saveErr) { setBusy(false); setError(saveErr.message); return; }
    await sendWelcomeEmail(); // best effort
    router.push('/profile');
    router.refresh();
  }

  return (
    <form onSubmit={save} className="glass mx-auto max-w-2xl space-y-6 p-6 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label className={field} htmlFor="cp-name">Full name</label><input id="cp-name" className="input" value={f.full_name} onChange={(e) => set('full_name', e.target.value)} /></div>
        <div><label className={field} htmlFor="cp-phone">Phone</label><input id="cp-phone" className="input" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+880 1XXX-XXXXXX" /></div>
        <div><label className={field} htmlFor="cp-inst">Institution</label><input id="cp-inst" className="input" value={f.institution} onChange={(e) => set('institution', e.target.value)} /></div>
        <div><label className={field} htmlFor="cp-grade">Level</label>
          <select id="cp-grade" className="input" value={f.grade} onChange={(e) => set('grade', e.target.value)}><option value="">Choose…</option>{GRADES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></div>
      </div>
      <div><label className={field} htmlFor="cp-addr">Full address</label><textarea id="cp-addr" className="input min-h-24" value={f.address} onChange={(e) => set('address', e.target.value)} /></div>
      <div>
        <p className={field}>Previous coding experience</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {EXPERIENCE.map((x) => (
            <button key={x.value} type="button" aria-pressed={f.experience === x.value} onClick={() => set('experience', x.value)}
              className={`rounded-xl border p-4 text-left transition ${f.experience === x.value ? 'border-glacial bg-glacial/10' : 'border-white/10 hover:bg-white/5'}`}>
              <p className="font-semibold">{x.label}</p><p className="mt-1 text-sm text-silver">{x.hint}</p>
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className={field}>Preferred field (optional)</p>
        <div className="flex flex-wrap gap-2">
          {FIELDS.map((x) => (
            <button key={x.value} type="button" aria-pressed={f.preferred_field === x.value} onClick={() => set('preferred_field', f.preferred_field === x.value ? '' : x.value)}
              className={`rounded-full border px-4 py-2 text-sm transition ${f.preferred_field === x.value ? 'border-glacial bg-glacial/10 text-glacial' : 'border-white/15 hover:bg-white/5'}`}>{x.label}</button>
          ))}
        </div>
      </div>
      <div><p className={field}>Pass photo</p><PhotoCropper onChange={setPhoto} /></div>
      {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save and unlock my pass'}</button>
    </form>
  );
}
