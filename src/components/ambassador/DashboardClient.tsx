'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { gradeLabel } from '@/lib/constants';
import type { Ambassador, AmbassadorMessage, Notice, Student } from '@/lib/types';
import { sendMessageToStudents, updateAmbassadorCode } from '@/app/actions/ambassador';

const fmt = (iso?: string | null) => iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export function DashboardClient({ ambassador, students, messages, generalNotices = [] }: { ambassador: Ambassador; students: Student[]; messages: AmbassadorMessage[]; generalNotices?: Notice[] }) {
  const router = useRouter();
  const [code, setCode] = useState(ambassador.amb_code);
  const [savedCode, setSavedCode] = useState(ambassador.amb_code);
  const [editingCode, setEditingCode] = useState(false);
  const [codeMsg, setCodeMsg] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const [tab, setTab] = useState<'students' | 'messages' | 'general'>('students');

  // message composer
  const [picked, setPicked] = useState<string[]>([]);
  const [kind, setKind] = useState<'notice' | 'resource'>('notice');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [url, setUrl] = useState('');
  const [sendMsg, setSendMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [query, setQuery] = useState('');
  const routed = useRef(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const link = `${origin}/register?ref=${savedCode}`;

  // Mark the unread ambassador notices/tasks as read once the dashboard opens.
  useEffect(() => {
    if (routed.current) return;
    routed.current = true;
    const unread = messages.filter((m) => !m.read_at).map((m) => m.id);
    if (!unread.length) return;
    import('@/app/actions/ambassador').then(({ markAmbassadorMessagesRead }) => { markAmbassadorMessagesRead(unread).catch(() => {}); });
  }, [messages]);

  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(''), 1500); } catch { /* ignore */ }
  }
  async function saveCode() {
    setCodeBusy(true); setCodeMsg('');
    const res = await updateAmbassadorCode(code);
    setCodeBusy(false);
    if (!res.ok) { setCodeMsg(res.error ?? 'Could not save.'); return; }
    setSavedCode(res.code!); setCode(res.code!); setEditingCode(false); setCodeMsg('Code updated.');
    router.refresh();
  }

  const shown = useMemo(() => students.filter((s) => !query || `${s.full_name} ${s.email} ${s.institution} ${s.student_code}`.toLowerCase().includes(query.toLowerCase())), [students, query]);
  const allPicked = shown.length > 0 && shown.every((s) => picked.includes(s.id));
  const toggle = (id: string) => setPicked((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  const toggleAll = () => setPicked(allPicked ? [] : shown.map((s) => s.id));

  async function send() {
    if (!title.trim() || !body.trim() || picked.length === 0 || (kind === 'resource' && !url.trim())) { setSendMsg('Fill in the title, message, link (for resources) and pick at least one student.'); return; }
    setSending(true); setSendMsg('');
    const res = await sendMessageToStudents({ studentIds: picked, kind, title, body, url });
    setSending(false);
    if (!res.ok) { setSendMsg(res.error ?? 'Could not send.'); return; }
    setSendMsg(res.sent ? `Sent to ${res.sent} student${res.sent === 1 ? '' : 's'}.` : (res.error ?? 'Saved.'));
    setTitle(''); setBody(''); setUrl(''); setPicked([]);
  }

  const unread = messages.filter((m) => !m.read_at).length;

  return (
    <div className="space-y-8">
      {/* ---- referral code + stats ---- */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass p-5"><p className="tnum text-4xl">{students.length}</p><p className="micro mt-2">Students you brought in</p></div>
        <div className="glass p-5"><p className="tnum text-4xl">{unread}</p><p className="micro mt-2">Unread notices & tasks</p></div>
        <div className="glass p-5"><p className="micro mb-2">Your referral code</p><p className="tnum text-3xl text-glacial">{savedCode}</p></div>
      </div>

      <div className="glass p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="micro mb-2">Your referral link</p>
            <p className="tnum truncate text-glacial">{link}</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button className="btn-primary !py-2" onClick={() => copy(link, 'link')}>{copied === 'link' ? 'Copied!' : 'Copy link'}</button>
            <button className="btn-ghost !py-2" onClick={() => copy(savedCode, 'code')}>{copied === 'code' ? 'Copied!' : 'Copy code'}</button>
          </div>
        </div>
        <p className="mt-4 text-sm text-silver">Students enter this code on the registration form, or open your link and it is filled in for them.</p>

        <div className="mt-5 border-t border-white/10 pt-5">
          {!editingCode ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-silver">Referral code:</span>
              <span className="tnum text-xl text-snow">{savedCode}</span>
              <button className="btn-ghost !py-1.5 !text-sm" onClick={() => { setCode(savedCode); setEditingCode(true); setCodeMsg(''); }}>Edit code</button>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="micro block" htmlFor="amb-code">New referral code</label>
              <div className="flex flex-wrap gap-2">
                <input id="amb-code" className="input tnum max-w-[220px] uppercase" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="CA-XXXX" maxLength={11} />
                <button className="btn-primary !py-2" disabled={codeBusy} onClick={saveCode}>{codeBusy ? 'Saving…' : 'Save code'}</button>
                <button className="btn-ghost !py-2" onClick={() => { setEditingCode(false); setCode(savedCode); setCodeMsg(''); }}>Cancel</button>
              </div>
              <p className="text-sm text-silver">Format CA-XXXX. Your old code stops working, so share the new one with anyone who already has your link.</p>
            </div>
          )}
          {codeMsg && <p role="status" className="mt-3 text-sm text-glacial">{codeMsg}</p>}
        </div>
      </div>

      {/* ---- tabs ---- */}
      <div className="flex gap-2">
        <button className={tab === 'students' ? 'btn-primary !py-2' : 'btn-ghost !py-2'} onClick={() => setTab('students')}>Students ({students.length})</button>
        <button className={tab === 'messages' ? 'btn-primary !py-2' : 'btn-ghost !py-2'} onClick={() => setTab('messages')}>Notices & tasks ({messages.length})</button>
        <button className={tab === 'general' ? 'btn-primary !py-2' : 'btn-ghost !py-2'} onClick={() => setTab('general')}>General notices ({generalNotices.length})</button>
      </div>

      {tab === 'students' && (
        <div className="space-y-6">
          <div className="glass p-6">
            <h2 className="display text-2xl">Your students</h2>
            {students.length === 0 ? (
              <p className="mt-3 text-silver">Nobody has registered with your code yet. Share your link above to get started.</p>
            ) : (
              <>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <input className="input max-w-xs" placeholder="Search students" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search students" />
                  <span className="micro tnum">{shown.length} shown</span>
                </div>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="micro">
                      <tr className="border-b border-white/10">
                        <th className="py-2 pr-3"><input type="checkbox" aria-label="Select all shown" checked={allPicked} onChange={toggleAll} className="h-4 w-4 accent-[rgb(var(--accent-cyan))]" /></th>
                        <th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Institution</th><th className="py-2 pr-3">Level</th><th className="py-2 pr-3">Code</th><th className="py-2">Registered</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((s) => (
                        <tr key={s.id} className="border-b border-white/5">
                          <td className="py-3 pr-3"><input type="checkbox" aria-label={`Select ${s.full_name}`} checked={picked.includes(s.id)} onChange={() => toggle(s.id)} className="h-4 w-4 accent-[rgb(var(--accent-cyan))]" /></td>
                          <td className="py-3 pr-3 font-medium text-snow">{s.full_name}</td>
                          <td className="py-3 pr-3 text-silver">{s.institution}</td>
                          <td className="py-3 pr-3 text-silver">{gradeLabel(s.grade)}</td>
                          <td className="tnum py-3 pr-3 text-glacial">{s.student_code}</td>
                          <td className="tnum py-3 text-silver">{fmt(s.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {students.length > 0 && (
            <div className="glass p-6">
              <h2 className="display text-2xl">Send a notice or resource</h2>
              <p className="mt-2 text-silver">Only your students receive it. Pick one, some, or all.</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-[160px_1fr]">
                <div>
                  <label className="micro mb-2 block">Type</label>
                  <select className="input" value={kind} onChange={(e) => setKind(e.target.value as 'notice' | 'resource')}>
                    <option value="notice">Notice</option>
                    <option value="resource">Resource</option>
                  </select>
                </div>
                <div>
                  <label className="micro mb-2 block" htmlFor="msg-title">Title</label>
                  <input id="msg-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Bring your laptop on the 25th" />
                </div>
              </div>
              <div className="mt-4">
                <label className="micro mb-2 block" htmlFor="msg-body">Message</label>
                <textarea id="msg-body" className="input min-h-28" value={body} onChange={(e) => setBody(e.target.value)} />
              </div>
              {kind === 'resource' && (
                <div className="mt-4">
                  <label className="micro mb-2 block" htmlFor="msg-url">Resource link</label>
                  <input id="msg-url" className="input" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
                </div>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button className="btn-primary !py-2.5" disabled={sending} onClick={send}>{sending ? 'Sending…' : `Send to ${picked.length} selected`}</button>
                {picked.length > 0 && <button className="btn-ghost !py-2.5" onClick={() => setPicked([])}>Clear selection</button>}
                <span className="micro tnum">{picked.length} selected</span>
              </div>
              {sendMsg && <p role="status" className="mt-3 text-sm text-glacial">{sendMsg}</p>}
            </div>
          )}
        </div>
      )}

      {tab === 'general' && (
        <div className="glass p-6">
          <h2 className="display text-2xl">General notices</h2>
          <p className="mt-1 text-sm text-silver">The same public notices every visitor sees on the site's dispatches page.</p>
          {generalNotices.length === 0 ? (
            <p className="mt-4 text-silver">No general notices have been posted yet.</p>
          ) : (
            <ul className="mt-5 space-y-4">
              {generalNotices.map((n) => (
                <li key={n.id} className="rounded-2xl border border-white/10 p-5">
                  <div className="mb-2 flex flex-wrap items-center gap-3">
                    <span className={`micro rounded-full border px-3 py-1 ${n.priority === 'URGENT' ? 'tag-urgent' : n.priority === 'SCHEDULE' ? 'tag-schedule' : 'tag-general'}`}>{n.priority}</span>
                    <span className="micro tnum text-silver">{fmt(n.created_at)}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-snow">{n.title}</h3>
                  {n.body && <p className="mt-2 whitespace-pre-line text-silver">{n.body}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'messages' && (
        <div className="glass p-6">
          <h2 className="display text-2xl">Notices & tasks for you</h2>
          {messages.length === 0 ? (
            <p className="mt-3 text-silver">Nothing yet. Tasks and notices from the Codezy team will appear here, and by email.</p>
          ) : (
            <ul className="mt-5 space-y-4">
              {messages.map((m) => (
                <li key={m.id} className="rounded-2xl border border-white/10 p-5">
                  <div className="mb-2 flex flex-wrap items-center gap-3">
                    <span className={`micro rounded-full border px-3 py-1 ${m.kind === 'task' ? 'tag-schedule' : 'tag-general'}`}>{m.kind}</span>
                    {m.due_at && <span className="micro tnum">Due {fmt(m.due_at)}</span>}
                    <span className="micro tnum text-silver">{fmt(m.created_at)}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-snow">{m.title}</h3>
                  {m.body && <p className="mt-2 whitespace-pre-line text-silver">{m.body}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
