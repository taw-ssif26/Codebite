'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { approveStudent } from '@/lib/verification';
import { EXPERIENCE, FIELDS, GRADES } from '@/lib/constants';
import type { Student } from '@/lib/types';

const phoneRe = /^\+?[0-9\s-]{7,16}$/;

/** Admin dialog for correcting a student's details. Email and student ID stay read-only (they belong to the login). */
export function StudentEditor({ student, onSaved, onDeleted, onClose }: {
  student: Student; onSaved: (s: Student) => void; onDeleted: (id: string) => void; onClose: () => void;
}) {
  const [f, setF] = useState({
    full_name: student.full_name, phone: student.phone, institution: student.institution, address: student.address,
    grade: student.grade, experience: student.experience, preferred_field: student.preferred_field ?? '',
    verified: Boolean(student.verified_at),
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (f.full_name.trim().length < 2) { setErr('Enter a full name.'); return; }
    if (!phoneRe.test(f.phone.trim())) { setErr('Enter a valid phone number.'); return; }
    if (f.institution.trim().length < 2) { setErr('Enter an institution.'); return; }
    if (f.address.trim().length < 5) { setErr('Enter an address.'); return; }
    setBusy(true); setErr('');
    const sb = createClient();
    if (f.verified && !student.verified_at) {
      const approveErr = await approveStudent(student);
      if (approveErr) { setBusy(false); setErr(approveErr); return; }
    }
    const verifiedPatch = f.verified ? {} : { verified_at: null };
    const { data, error } = await sb.from('students').update({
      full_name: f.full_name.trim(), phone: f.phone.trim(), institution: f.institution.trim(), address: f.address.trim(),
      grade: f.grade, experience: f.experience, preferred_field: f.preferred_field || null, ...verifiedPatch,
    }).eq('id', student.id).select('*').maybeSingle();
    setBusy(false);
    if (error) { setErr(error.message); return; }
    if (!data) { setErr('Not saved. Your admin session may need a fresh two-factor code.'); return; }
    onSaved(data as Student);
  }

  async function remove() {
    setBusy(true); setErr('');
    const { data, error } = await createClient().from('students').delete().eq('id', student.id).select('id');
    setBusy(false);
    if (error) { setErr(error.message); return; }
    if (!data?.length) { setErr('Not deleted. Your admin session may need a fresh two-factor code.'); return; }
    onDeleted(student.id);
  }

  const label = (t: string) => <label className="micro mb-2 block">{t}</label>;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="student-editor-title" className="glass max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="micro tnum mb-2 !text-glacial">{student.student_code}</p>
            <h2 id="student-editor-title" className="display text-2xl sm:text-3xl">Edit student</h2>
          </div>
          <button type="button" className="btn-ghost !py-2" onClick={onClose} disabled={busy}>Close</button>
        </div>

        <form onSubmit={save} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>{label('Full name')}<input className="input" value={f.full_name} onChange={(e) => set('full_name', e.target.value)} /></div>
            <div>{label('Phone')}<input className="input" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></div>
            <div>{label('Email (login, read-only)')}<input className="input" value={student.email} readOnly /></div>
            <div>{label('Institution')}<input className="input" value={f.institution} onChange={(e) => set('institution', e.target.value)} /></div>
            <div>{label('Level')}
              <select className="input" value={f.grade} onChange={(e) => set('grade', e.target.value)}>{GRADES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></div>
            <div>{label('Coding experience')}
              <select className="input" value={f.experience} onChange={(e) => set('experience', e.target.value)}>{EXPERIENCE.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></div>
            <div className="sm:col-span-2">{label('Preferred field')}
              <select className="input" value={f.preferred_field} onChange={(e) => set('preferred_field', e.target.value)}><option value="">No preference</option>{FIELDS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></div>
            <div className="sm:col-span-2">{label('Address')}<textarea className="input min-h-24" value={f.address} onChange={(e) => set('address', e.target.value)} /></div>
          </div>

          <label className="flex items-center gap-3 text-silver">
            <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--accent-cyan))]" checked={f.verified} onChange={(e) => set('verified', e.target.checked)} />
            Approved (pass is active)
          </label>

          {err && <p role="alert" className="text-sm text-sunlight">{err}</p>}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
            <div className="flex flex-wrap gap-3">
              <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
              <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
            </div>
            {!confirmDelete ? (
              <button type="button" className="micro rounded-full px-3 py-2 text-sunlight hover:bg-white/5" onClick={() => setConfirmDelete(true)} disabled={busy}>Delete record</button>
            ) : (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="text-silver">Remove this student record? Their login stays.</span>
                <button type="button" className="rounded-full border border-sunlight/50 px-4 py-2 text-sunlight" onClick={remove} disabled={busy}>Yes, delete</button>
                <button type="button" className="btn-ghost !py-2" onClick={() => setConfirmDelete(false)} disabled={busy}>Keep</button>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
