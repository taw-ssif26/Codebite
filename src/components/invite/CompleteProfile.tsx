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

/** Shows what the invitation was missing. Students add their photo here, which unlocks the pass. */
export function CompleteProfile({ invite, userId }: { invite: Invite; userId: string }) {
  const router = useRouter();
  const isAmb = invite.kind === 'ambassador';
  const [f, setF] = useState({
    full_name: invite.full_name, phone: invite.phone, institution: invite.institution, department: invite.department,
    grade: invite.grade ?? '', address: invite.address, experience: invite.experience ?? '',
    preferred_field: invite.preferred_field ?? '', bio: '', consent: false,
  });
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  function problem(): string {
    if (f.full_name.trim().length < 2) return 'Enter your full name.';
    if (!phoneRe.test(f.phone.trim())) return 'Enter a valid phone number.';
    if (f.institution.trim().length < 2) return 'Enter your institution.';
    if (isAmb) return f.consent ? '' : 'Please confirm to continue.';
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
    let photoPath: string | null = null;
    if (!isAmb && photo) {
      photoPath = `${userId}/photo.jpg`;
      const up = await sb.storage.from('student-photos').upload(photoPath, photo, { upsert: true, contentType: 'image/jpeg' });
      if (up.error) { setBusy(false); setError(`Photo upload failed: ${up.error.message}`); return; }
    }
    const { data, error: saveErr } = await sb.rpc('complete_invite_profile', {
      p: {
        full_name: f.full_name.trim(), phone: f.phone.trim(), institution: f.institution.trim(),
        department: f.department.trim(), grade: f.grade, address: f.address.trim(), experience: f.experience,
        preferred_field: f.preferred_field, bio: f.bio.trim(), consent: f.consent, photo_path: photoPath,
      },
    });
    if (saveErr) { setBusy(false); setError(saveErr.message); return; }
    if (data === 'student') await sendWelcomeEmail(); // best effort
    router.push(data === 'ambassador' ? '/ambassador/dashboard' : '/profile');
    router.refresh();
  }

  return (
    <form onSubmit={save} className="glass mx-auto max-w-2xl space-y-6 p-6 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label className={field} htmlFor="cp-name">Full name</label><input id="cp-name" className="input" value={f.full_name} onChange={(e) => set('full_name', e.target.value)} /></div>
        <div><label className={field} htmlFor="cp-phone">Phone</label><input id="cp-phone" className="input" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+880 1XXX-XXXXXX" /></div>
        <div><label className={field} htmlFor="cp-inst">Institution</label><input id="cp-inst" className="input" value={f.institution} onChange={(e) => set('institution', e.target.value)} /></div>
        {isAmb
          ? <div><label className={field} htmlFor="cp-dept">Department / year (optional)</label><input id="cp-dept" className="input" value={f.department} onChange={(e) => set('department', e.target.value)} /></div>
          : <div><label className={field} htmlFor="cp-grade">Level</label>
              <select id="cp-grade" className="input" value={f.grade} onChange={(e) => set('grade', e.target.value)}><option value="">Choose…</option>{GRADES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></div>}
      </div>

      {isAmb ? (
        <div><label className={field} htmlFor="cp-bio">About you (optional)</label><textarea id="cp-bio" className="input min-h-24" value={f.bio} onChange={(e) => set('bio', e.target.value)} /></div>
      ) : (
        <>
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
          <div>
            <p className={field}>Pass photo</p>
            <PhotoCropper onChange={setPhoto} />
          </div>
        </>
      )}

      {isAmb && (
        <label className="flex items-start gap-3 text-sm text-silver">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-[rgb(var(--accent-cyan))]" checked={f.consent} onChange={(e) => set('consent', e.target.checked)} />
          <span>I confirm these details are correct and agree to CodeBite storing them to run the ambassador programme.</span>
        </label>
      )}

      {error && <p role="alert" className="text-sm text-sunlight">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : isAmb ? 'Save and open my dashboard' : 'Save and unlock my pass'}</button>
    </form>
  );
}
