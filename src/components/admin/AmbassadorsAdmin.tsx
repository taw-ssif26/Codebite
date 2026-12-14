'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ambPhotoUrl, initials } from '@/lib/ambassadors';
import { setAmbassadorStatus, sendAmbassadorMessage } from '@/app/actions/admin-ambassadors';
import type { Ambassador } from '@/lib/types';

type Row = Ambassador & { students_count: number };
const fmt = (iso?: string | null) => iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export function AmbassadorsAdmin() {
  const sb = createClient();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<'manage' | 'message'>('manage');

  // message composer
  const [kind, setKind] = useState<'task' | 'notice'>('notice');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [due, setDue] = useState('');
  const [audience, setAudience] = useState<'all' | 'selected'>('all');
  const [picked, setPicked] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [sendMsg, setSendMsg] = useState('');

  async function load() {
    const { data, error } = await sb.from('ambassadors').select('*').order('created_at', { ascending: false });
    if (error) setMsg(error.message);
    const list = (data as Ambassador[]) ?? [];
    // count students per ambassador
    const counts = await Promise.all(list.map(async (a) => {
      const { count } = await sb.from('students').select('id', { count: 'exact', head: true }).eq('ambassador_id', a.id);
      return { ...a, students_count: count ?? 0 };
    }));
    setRows(counts); setLoading(false);
  }
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const shown = useMemo(() => rows.filter((r) =>
    (!status || r.status === status) &&
    (!q || `${r.full_name} ${r.institution} ${r.email} ${r.amb_code} ${r.phone}`.toLowerCase().includes(q.toLowerCase()))), [rows, q, status]);
  const allPicked = shown.length > 0 && shown.every((r) => picked.includes(r.id));

  async function changeStatus(r: Row, next: 'pending' | 'approved' | 'suspended') {
    setBusy(r.id); setMsg('');
    const res = await setAmbassadorStatus(r.id, next);
    setBusy(null);
    if (!res.ok) { setMsg(res.error ?? 'Could not update.'); return; }
    setMsg(`${r.full_name} → ${next}.`); load();
  }

  async function send() {
    if (!title.trim() || !body.trim() || (audience === 'selected' && !picked.length)) { setSendMsg('Title, message and a target are required.'); return; }
    setSending(true); setSendMsg('');
    const res = await sendAmbassadorMessage({ kind, title, body, due_at: due ? new Date(due).toISOString() : null, audience, ambassadorIds: audience === 'selected' ? picked : undefined });
    setSending(false);
    if (!res.ok) { setSendMsg(res.error ?? 'Could not send.'); return; }
    setSendMsg(res.sent ? `Sent to ${res.sent} ambassador${res.sent === 1 ? '' : 's'}.` : (res.error ?? 'Saved.'));
    setTitle(''); setBody(''); setDue(''); setPicked([]);
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="display text-3xl sm:text-4xl">Campus ambassadors</h1><p className="micro tnum mt-2">{rows.length} total · {rows.filter((r) => r.status === 'approved').length} approved</p></div>
        <div className="flex gap-2">
          <button className={tab === 'manage' ? 'btn-primary !py-2' : 'btn-ghost !py-2'} onClick={() => setTab('manage')}>Manage</button>
          <button className={tab === 'message' ? 'btn-primary !py-2' : 'btn-ghost !py-2'} onClick={() => setTab('message')}>Send task / notice</button>
        </div>
      </div>
      {msg && <p role="status" className="mb-4 text-sm text-glacial">{msg}</p>}

      {tab === 'manage' && (
        <>
          <div className="mb-4 flex flex-wrap gap-3">
            <input className="input max-w-xs" placeholder="Search name, institution, code, email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search ambassadors" />
            <select className="input max-w-[200px]" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
          {loading ? <p className="micro">Loading…</p> : shown.length === 0 ? (
            <div className="glass p-8 text-center text-silver">No ambassadors match. When students apply they will appear here for approval.</div>
          ) : (
            <div className="glass overflow-x-auto p-0">
              <table className="w-full text-left text-sm">
                <thead className="micro">
                  <tr className="border-b border-white/10">
                    <th className="px-4 py-3">Ambassador</th><th className="px-4 py-3">Institution</th><th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Students</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => {
                    const photo = ambPhotoUrl(r.photo_path);
                    return (
                      <tr key={r.id} className="border-b border-white/5 align-top">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {photo ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={photo} alt={r.full_name} className="h-10 w-10 rounded-full object-cover ring-1 ring-white/15" />
                            ) : (
                              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-sm font-semibold text-silver" aria-hidden>{initials(r.full_name)}</span>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-medium text-snow">{r.full_name}</p>
                              <p className="truncate text-xs text-silver">{r.email}</p>
                              <p className="truncate text-xs text-silver">{r.phone}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-silver">{r.institution}{r.department ? ` · ${r.department}` : ''}</td>
                        <td className="tnum px-4 py-3 text-glacial">{r.amb_code}</td>
                        <td className="tnum px-4 py-3 text-snow">{r.students_count}</td>
                        <td className="px-4 py-3">
                          <span className={`micro rounded-full border px-3 py-1 ${r.status === 'approved' ? 'tag-schedule' : r.status === 'suspended' ? 'tag-urgent' : 'tag-general'}`}>{r.status}</span>
                          <p className="tnum mt-1 text-xs text-silver">joined {fmt(r.created_at)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-2">
                            {r.status !== 'approved' && <button className="btn-primary !py-1.5 !text-xs" disabled={busy === r.id} onClick={() => changeStatus(r, 'approved')}>Approve</button>}
                            {r.status === 'approved' && <button className="btn-ghost !py-1.5 !text-xs" disabled={busy === r.id} onClick={() => changeStatus(r, 'suspended')}>Suspend</button>}
                            {r.status === 'suspended' && <button className="btn-ghost !py-1.5 !text-xs" disabled={busy === r.id} onClick={() => changeStatus(r, 'pending')}>Move to pending</button>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === 'message' && (
        <div className="glass max-w-3xl p-6">
          <h2 className="display text-2xl">Send a task or notice</h2>
          <p className="mt-2 text-silver">Saved to the ambassador dashboard and emailed to the ambassadors you choose.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-[160px_1fr]">
            <div>
              <label className="micro mb-2 block">Type</label>
              <select className="input" value={kind} onChange={(e) => setKind(e.target.value as 'task' | 'notice')}>
                <option value="notice">Notice</option>
                <option value="task">Task</option>
              </select>
            </div>
            <div>
              <label className="micro mb-2 block" htmlFor="amb-title">Title</label>
              <input id="amb-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Submit your campus poster by Friday" />
            </div>
          </div>
          <div className="mt-4">
            <label className="micro mb-2 block" htmlFor="amb-body">Message</label>
            <textarea id="amb-body" className="input min-h-28" value={body} onChange={(e) => setBody(e.target.value)} />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="micro mb-2 block" htmlFor="amb-due">Due date (optional)</label>
              <input id="amb-due" type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} />
            </div>
            <div>
              <label className="micro mb-2 block" htmlFor="amb-aud">Send to</label>
              <select id="amb-aud" className="input" value={audience} onChange={(e) => setAudience(e.target.value as 'all' | 'selected')}>
                <option value="all">All approved ambassadors ({rows.filter((r) => r.status === 'approved').length})</option>
                <option value="selected">Selected ambassadors</option>
              </select>
            </div>
          </div>

          {audience === 'selected' && (
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between">
                <label className="micro">Choose ambassadors</label>
                <button type="button" className="micro hover:text-snow" onClick={() => setPicked(allPicked ? [] : rows.filter((r) => r.status === 'approved').map((r) => r.id))}>
                  {allPicked ? 'Clear' : 'Select all approved'}
                </button>
              </div>
              <ul className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-white/10 p-2">
                {rows.filter((r) => r.status === 'approved').map((r) => (
                  <li key={r.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-white/5">
                      <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--accent-cyan))]" checked={picked.includes(r.id)} onChange={() => setPicked((p) => p.includes(r.id) ? p.filter((x) => x !== r.id) : [...p, r.id])} />
                      <span className="text-snow">{r.full_name}</span>
                      <span className="text-sm text-silver">{r.institution}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button className="btn-primary !py-2.5" disabled={sending} onClick={send}>{sending ? 'Sending…' : `Send ${kind}`}</button>
            <span className="micro tnum">{audience === 'all' ? `to ${rows.filter((r) => r.status === 'approved').length} ambassadors` : `${picked.length} selected`}</span>
          </div>
          {sendMsg && <p role="status" className="mt-3 text-sm text-glacial">{sendMsg}</p>}
        </div>
      )}
    </div>
  );
}
