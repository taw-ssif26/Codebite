'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { sendInviteEmails } from '@/app/actions/email';
import { EXPERIENCE, GRADES } from '@/lib/constants';
import { isSendable, parseInvites, type InviteRow, type ParsedRow } from '@/lib/invites';
import type { Invite } from '@/lib/types';

const EMPTY: InviteRow = {
  kind: 'student', full_name: '', email: '', phone: '', institution: '', department: '',
  grade: '', address: '', experience: '', preferred_field: '',
};
type Result = { id: string | null; email: string; ok: boolean; error: string | null };

export function InvitesAdmin() {
  const [rows, setRows] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<InviteRow>(EMPTY);
  const [sendNow, setSendNow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [paste, setPaste] = useState('');
  const [preview, setPreview] = useState<{ rows: ParsedRow[]; error?: string } | null>(null);
  const [filter, setFilter] = useState('');

  async function load() {
    setLoading(true);
    const { data, error } = await createClient().from('invites').select('*').order('created_at', { ascending: false });
    setLoading(false);
    if (error) { setNotice({ tone: 'bad', text: error.message }); return; }
    setRows((data as Invite[]) ?? []);
  }
  useEffect(() => { load(); }, []);

  const set = <K extends keyof InviteRow>(k: K, v: InviteRow[K]) => setForm((p) => ({ ...p, [k]: v }));

  /** Creates invites, then optionally emails instructions to the ones that were created. */
  async function create(list: InviteRow[]) {
    setBusy(true); setNotice(null); setResults([]);
    const sb = createClient();
    const { data, error } = await sb.rpc('admin_create_invites', { p_rows: list });
    if (error) { setBusy(false); setNotice({ tone: 'bad', text: error.message }); return; }
    const res = (data as Result[]) ?? [];
    setResults(res);
    const okIds = res.filter((r) => r.ok && r.id).map((r) => r.id as string);
    let emailNote = '';
    if (sendNow && okIds.length) {
      const sent = await sendInviteEmails(okIds);
      emailNote = sent.ok
        ? ` Instructions sent to ${sent.sent}.`
        : ` Instructions: ${sent.sent ?? 0} sent, ${sent.failed ?? 0} failed${sent.error ? ` (${sent.error})` : ''}. Use Resend on the list.`;
    }
    const made = res.filter((r) => r.ok).length;
    setNotice({ tone: made === res.length ? 'ok' : 'bad', text: `${made} of ${res.length} added.${emailNote}` });
    setBusy(false);
    await load();
  }

  async function addOne(e: React.FormEvent) {
    e.preventDefault();
    if (!isSendable({ line: 0, row: { ...form, email: form.email.trim().toLowerCase() }, problems: [] })) {
      setNotice({ tone: 'bad', text: 'Enter a name and a valid email address.' });
      return;
    }
    await create([{ ...form, email: form.email.trim().toLowerCase() }]);
    setForm((p) => ({ ...EMPTY, kind: p.kind }));
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    setPaste(text);
    setPreview(parseInvites(text));
  }

  const sendable = useMemo(() => (preview?.rows ?? []).filter(isSendable), [preview]);

  async function resend(id: string) {
    setNotice(null);
    const r = await sendInviteEmails([id]);
    setNotice(r.ok ? { tone: 'ok', text: 'Instructions sent.' } : { tone: 'bad', text: r.error ?? 'Could not send.' });
    await load();
  }

  async function remove(inv: Invite) {
    if (!window.confirm(`Delete the invitation for ${inv.email}?`)) return;
    const { error } = await createClient().from('invites').delete().eq('id', inv.id).eq('status', 'invited');
    setNotice(error ? { tone: 'bad', text: error.message } : { tone: 'ok', text: 'Invitation deleted.' });
    await load();
  }

  const shown = rows.filter((r) => {
    const q = filter.trim().toLowerCase();
    return !q || [r.full_name, r.email, r.amb_code ?? '', r.institution].some((v) => v.toLowerCase().includes(q));
  });
  const labelCls = 'micro mb-2 block';
  const counts = { invited: rows.filter((r) => r.status === 'invited').length, activated: rows.filter((r) => r.status === 'activated').length };

  return (
    <div className="space-y-10">
      <div>
        <h1 className="display text-3xl sm:text-4xl">Add people</h1>
        <p className="micro tnum mt-2">{counts.invited} waiting to activate · {counts.activated} activated</p>
      </div>

      {notice && (
        <p role="status" className={`rounded-xl border px-4 py-3 text-sm ${notice.tone === 'ok' ? 'border-verdant/40 text-verdant' : 'border-sunlight/40 text-sunlight'}`}>{notice.text}</p>
      )}

      <section className="glass p-6 sm:p-8">
        <h2 className="display mb-1 text-2xl">Add one</h2>
        <p className="mb-6 text-sm text-silver">Only name and email are needed. The person completes the rest after they activate.</p>
        <form onSubmit={addOne} className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Type</label>
            <div className="flex gap-2">
              {(['student', 'ambassador'] as const).map((k) => (
                <button key={k} type="button" aria-pressed={form.kind === k} onClick={() => set('kind', k)}
                  className={`flex-1 rounded-xl border px-4 py-3 text-sm capitalize transition ${form.kind === k ? 'border-glacial bg-glacial/10 text-snow' : 'border-white/10 text-silver hover:bg-white/5'}`}>{k}</button>
              ))}
            </div>
          </div>
          <div><label className={labelCls}>Full name</label><input className="input" value={form.full_name} onChange={(e) => set('full_name', e.target.value)} /></div>
          <div><label className={labelCls}>Email</label><input className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></div>
          <div><label className={labelCls}>Phone (optional)</label><input className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} /></div>
          <div><label className={labelCls}>Institution (optional)</label><input className="input" value={form.institution} onChange={(e) => set('institution', e.target.value)} /></div>
          {form.kind === 'ambassador'
            ? <div><label className={labelCls}>Department (optional)</label><input className="input" value={form.department} onChange={(e) => set('department', e.target.value)} /></div>
            : <>
                <div><label className={labelCls}>Level (optional)</label>
                  <select className="input" value={form.grade} onChange={(e) => set('grade', e.target.value)}><option value="">Not known yet</option>{GRADES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></div>
                <div><label className={labelCls}>Experience (optional)</label>
                  <select className="input" value={form.experience} onChange={(e) => set('experience', e.target.value)}><option value="">Not known yet</option>{EXPERIENCE.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></div>
              </>}
          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
            <label className="flex items-center gap-3 text-sm text-silver">
              <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--accent-cyan))]" checked={sendNow} onChange={(e) => setSendNow(e.target.checked)} />
              Email the instructions now
            </label>
            <button className="btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add person'}</button>
          </div>
        </form>
      </section>

      <section className="glass p-6 sm:p-8">
        <h2 className="display mb-1 text-2xl">Import many</h2>
        <p className="mb-6 text-sm text-silver">
          Paste rows from Google Sheets, including the header row, or upload a CSV. Columns: <span className="text-snow">type, name, email</span> (required), and optionally
          phone, institution, department, level, address, experience, field. Type is student or ambassador (default student). Blank cells are fine.
        </p>
        <div className="grid gap-5 lg:grid-cols-[1fr_auto]">
          <textarea className="input min-h-40 font-mono text-xs" value={paste} onChange={(e) => { setPaste(e.target.value); setPreview(null); }} placeholder={'type,name,email,phone\nstudent,Rafi Hasan,rafi@example.com,\nambassador,Nadia Islam,nadia@example.com,01711234567'} aria-label="Pasted rows" />
          <div className="flex flex-col gap-3">
            <label className="btn-ghost cursor-pointer text-center">Upload CSV<input type="file" accept=".csv,.tsv,.txt,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} /></label>
            <button type="button" className="btn-ghost" onClick={() => setPreview(parseInvites(paste))} disabled={!paste.trim()}>Check rows</button>
          </div>
        </div>

        {preview?.error && <p role="alert" className="mt-4 text-sm text-sunlight">{preview.error}</p>}
        {preview && !preview.error && (
          <div className="mt-6 space-y-4">
            <p className="micro tnum">{preview.rows.length} rows · {sendable.length} ready · {preview.rows.length - sendable.length} need fixing</p>
            <div className="max-h-80 overflow-auto rounded-xl border border-white/10">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="sticky top-0 bg-obsidian/95"><tr className="micro">{['Line', 'Type', 'Name', 'Email', 'Notes'].map((h) => <th key={h} className="px-3 py-2 font-normal">{h}</th>)}</tr></thead>
                <tbody>
                  {preview.rows.map((p) => (
                    <tr key={p.line} className="border-t border-white/5 align-top">
                      <td className="tnum px-3 py-2 text-silver">{p.line}</td>
                      <td className="px-3 py-2 capitalize">{p.row.kind}</td>
                      <td className="px-3 py-2">{p.row.full_name || '—'}</td>
                      <td className="px-3 py-2">{p.row.email || '—'}</td>
                      <td className={`px-3 py-2 ${isSendable(p) ? 'text-silver' : 'text-sunlight'}`}>{p.problems.join('; ') || 'OK'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="flex items-center gap-3 text-sm text-silver">
                <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--accent-cyan))]" checked={sendNow} onChange={(e) => setSendNow(e.target.checked)} />
                Email the instructions to these people
              </label>
              <button className="btn-primary" disabled={busy || !sendable.length}
                onClick={() => create(sendable.map((p) => p.row))}>{busy ? 'Adding…' : `Add ${sendable.length} people`}</button>
            </div>
          </div>
        )}

        {results.some((r) => !r.ok) && (
          <ul className="mt-6 space-y-1 text-sm text-sunlight">
            {results.filter((r) => !r.ok).map((r) => <li key={r.email}>{r.email}: {r.error}</li>)}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <h2 className="display text-2xl">Invitations</h2>
          <input className="input sm:max-w-xs" placeholder="Search name, email, code…" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Search invitations" />
        </div>
        {loading ? <p className="micro">Loading…</p> : shown.length === 0 ? <p className="text-silver">No invitations yet.</p> : (
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead><tr className="micro">{['Type', 'Name', 'Email', 'Code', 'Status', 'Instructions', ''].map((h) => <th key={h} className="px-4 py-3 font-normal">{h}</th>)}</tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="border-t border-white/5">
                    <td className="px-4 py-3 capitalize">{r.kind}</td>
                    <td className="px-4 py-3">{r.full_name}</td>
                    <td className="px-4 py-3 text-silver">{r.email}</td>
                    <td className="tnum px-4 py-3">{r.amb_code ?? '—'}</td>
                    <td className="px-4 py-3">{r.status === 'activated' ? 'Activated' : 'Waiting'}</td>
                    <td className="tnum px-4 py-3 text-silver">{r.instructions_sent_at ? new Date(r.instructions_sent_at).toLocaleDateString() : 'Not sent'}</td>
                    <td className="px-4 py-3">
                      {r.status === 'invited' && (
                        <div className="flex gap-2">
                          <button type="button" className="btn-ghost !px-3 !py-1.5 text-sm" onClick={() => resend(r.id)}>{r.instructions_sent_at ? 'Resend' : 'Send'}</button>
                          <button type="button" className="rounded-full px-3 py-1.5 text-sm text-sunlight hover:bg-white/5" onClick={() => remove(r)}>Delete</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
