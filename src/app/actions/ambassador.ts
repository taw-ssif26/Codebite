'use server';
import { createClient } from '@/lib/supabase/server';
import { wrapEmail, escapeHtml, siteUrl } from '@/lib/email';

type Result = { ok: boolean; error?: string };

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

function mailer() {
  const key = process.env.BREVO_API_KEY;
  const raw = process.env.EMAIL_FROM?.trim();
  if (!key || !raw) return null;
  const m = raw.match(/^(.*)<([^>]+)>$/);
  const sender = m ? { name: m[1].trim().replace(/^"|"$/g, '') || 'Codezy CodeBite', email: m[2].trim() } : { name: 'Codezy CodeBite', email: raw };
  return { key, sender };
}

async function brevo(key: string, body: unknown): Promise<string | null> {
  const res = await fetch(BREVO_URL, { method: 'POST', headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
  if (res.ok) return null;
  let detail = '';
  try { detail = ((await res.json()) as { message?: string }).message ?? ''; } catch { /* ignore */ }
  return `Brevo ${res.status}${detail ? `: ${detail}` : ''}`;
}

export type StudentMessageInput = {
  studentIds: string[];
  kind: 'notice' | 'resource';
  title: string;
  body: string;
  url?: string;
};

/** Ambassador -> one or more of THEIR OWN students. Inserts the message and emails each student. */
export async function sendMessageToStudents(input: StudentMessageInput): Promise<Result & { sent?: number; failed?: number }> {
  const sb = createClient();
  if (!sb) return { ok: false, error: 'Supabase is not configured.' };
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return { ok: false, error: 'Not signed in.' };

  const { data: amb } = await sb.from('ambassadors').select('*').eq('user_id', auth.user.id).eq('status', 'approved').maybeSingle();
  if (!amb) return { ok: false, error: 'Only approved ambassadors can message students.' };
  if (!input.title.trim() || !input.body.trim()) return { ok: false, error: 'Title and message are required.' };
  if (input.kind === 'resource' && !input.url?.trim()) return { ok: false, error: 'A resource link is required.' };
  if (!input.studentIds.length) return { ok: false, error: 'Choose at least one student.' };

  // Only students that belong to this ambassador can receive the message.
  const { data: students } = await sb.from('students').select('id, full_name, email').in('id', input.studentIds).eq('ambassador_id', amb.id);
  const targets = (students ?? []) as { id: string; full_name: string; email: string }[];
  if (!targets.length) return { ok: false, error: 'No matching students for this ambassador.' };

  const rows = targets.map((s) => ({
    ambassador_id: amb.id, student_id: s.id, kind: input.kind, title: input.title.trim(),
    body: input.body.trim(), url: input.url?.trim() || null,
  }));
  const { error } = await sb.from('ambassador_student_messages').insert(rows);
  if (error) return { ok: false, error: error.message };

  const m = mailer();
  if (!m) return { ok: true, sent: 0, failed: 0, error: 'Saved, but email is not configured (BREVO_API_KEY / EMAIL_FROM), so no emails were sent.' };

  let sent = 0, failed = 0, lastError = '';
  const link = input.url?.trim() ? `<p style="margin:0 0 16px"><a href="${escapeHtml(input.url.trim())}" style="color:#6EE7F5">${escapeHtml(input.url.trim())}</a></p>` : '';
  for (const s of targets) {
    const html = wrapEmail(`
<p style="margin:0 0 6px;font-size:11px;letter-spacing:.15em;color:#8E9BAE">${input.kind === 'resource' ? 'RESOURCE' : 'NOTICE'} FROM YOUR CAMPUS AMBASSADOR</p>
<h1 style="margin:0 0 12px;font-size:22px">${escapeHtml(input.title.trim())}</h1>
<div style="margin:0 0 16px;line-height:1.6">${escapeHtml(input.body.trim()).replace(/\n/g, '<br/>')}</div>
${link}
<p style="margin:0;font-size:13px;color:#8E9BAE">— ${escapeHtml(amb.full_name)}, ${escapeHtml(amb.institution)}</p>`);
    const err = await brevo(m.key, { sender: m.sender, to: [{ email: s.email, name: s.full_name }], subject: input.title.trim(), htmlContent: html });
    if (err) { failed++; lastError = err; } else sent++;
  }
  return { ok: failed === 0, sent, failed, error: failed ? lastError : undefined };
}

/** Ambassador edits their own referral code. Must stay unique and CA-XXXX shaped. */
export async function updateAmbassadorCode(code: string): Promise<Result & { code?: string }> {
  const sb = createClient();
  if (!sb) return { ok: false, error: 'Supabase is not configured.' };
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return { ok: false, error: 'Not signed in.' };
  const clean = code.trim().toUpperCase();
  if (!/^CA-[A-Z0-9]{4,8}$/.test(clean)) return { ok: false, error: 'Use the format CA-XXXX (4–8 letters or digits).' };
  const { error } = await sb.from('ambassadors').update({ amb_code: clean }).eq('user_id', auth.user.id);
  if (error) {
    if (error.code === '23505') return { ok: false, error: 'That code is already taken. Try another.' };
    return { ok: false, error: error.message };
  }
  return { ok: true, code: clean };
}

/** Mark ambassador notices/tasks read when the dashboard opens. */
export async function markAmbassadorMessagesRead(ids: string[]): Promise<Result> {
  const sb = createClient();
  if (!sb) return { ok: false, error: 'Supabase is not configured.' };
  if (!ids.length) return { ok: true };
  const { error } = await sb.from('ambassador_messages').update({ read_at: new Date().toISOString() }).in('id', ids).is('read_at', null);
  return error ? { ok: false, error: error.message } : { ok: true };
}
