'use server';
import { createClient } from '@/lib/supabase/server';
import { escapeHtml, siteUrl, wrapEmail } from '@/lib/email';

type Result = { ok: boolean; error?: string; sent?: number; failed?: number };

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

export type AmbMessageInput = {
  kind: 'task' | 'notice';
  title: string;
  body: string;
  due_at?: string | null;
  audience: 'all' | 'selected';
  ambassadorIds?: string[];
};

/**
 * Admin -> ambassadors. Creates the message, links it to the chosen ambassadors, and emails them.
 * `audience: 'all'` targets every approved ambassador; 'selected' uses the ids given.
 */
export async function sendAmbassadorMessage(input: AmbMessageInput): Promise<Result> {
  const sb = createClient();
  if (!sb) return { ok: false, error: 'Supabase is not configured.' };
  const { data: role } = await sb.rpc('admin_role');
  if (!role) return { ok: false, error: 'Admins only.' };
  if (!input.title.trim() || !input.body.trim()) return { ok: false, error: 'Title and message are required.' };
  if (input.audience === 'selected' && !(input.ambassadorIds?.length)) return { ok: false, error: 'Pick at least one ambassador.' };

  const { data: msg, error } = await sb.from('ambassador_messages').insert({
    kind: input.kind, title: input.title.trim(), body: input.body.trim(),
    due_at: input.due_at || null, audience: input.audience,
  }).select('id').single();
  if (error || !msg) return { ok: false, error: error?.message ?? 'Could not create the message.' };

  if (input.audience === 'selected') {
    const rows = (input.ambassadorIds ?? []).map((ambassador_id) => ({ message_id: msg.id, ambassador_id }));
    const { error: tErr } = await sb.from('ambassador_message_targets').insert(rows);
    if (tErr) return { ok: false, error: tErr.message };
  }

  // Recipients for the email: everyone approved, or just the selected ones.
  let q = sb.from('ambassadors').select('full_name, email').eq('status', 'approved');
  if (input.audience === 'selected') q = q.in('id', input.ambassadorIds ?? []);
  const { data: recipients } = await q;
  const list = (recipients ?? []) as { full_name: string; email: string }[];

  const m = mailer();
  if (!m) return { ok: true, sent: 0, failed: 0, error: 'Saved, but email is not configured (BREVO_API_KEY / EMAIL_FROM), so no emails were sent.' };

  let sent = 0, failed = 0, lastError = '';
  const due = input.due_at ? `<p style="margin:0 0 16px;font-size:13px;color:#8E9BAE">Due: ${escapeHtml(new Date(input.due_at).toDateString())}</p>` : '';
  for (const a of list) {
    const html = wrapEmail(`
<p style="margin:0 0 6px;font-size:11px;letter-spacing:.15em;color:#8E9BAE">${input.kind === 'task' ? 'NEW TASK' : 'AMBASSADOR NOTICE'}</p>
<h1 style="margin:0 0 12px;font-size:22px">${escapeHtml(input.title.trim())}</h1>
<div style="margin:0 0 16px;line-height:1.6">${escapeHtml(input.body.trim()).replace(/\n/g, '<br/>')}</div>
${due}
<a href="${siteUrl()}/ambassador/dashboard" style="display:inline-block;background:#ff8903;color:#070B10;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">Open your ambassador dashboard</a>
<p style="margin:16px 0 0;font-size:13px;color:#8E9BAE">Hi ${escapeHtml(a.full_name.split(' ')[0])} — this was sent to you as a CodeBite campus ambassador.</p>`);
    const err = await brevo(m.key, { sender: m.sender, to: [{ email: a.email, name: a.full_name }], subject: `${input.kind === 'task' ? '[Task] ' : '[Notice] '}${input.title.trim()}`, htmlContent: html });
    if (err) { failed++; lastError = err; } else sent++;
  }
  return { ok: failed === 0, sent, failed, error: failed ? lastError : undefined };
}

/** Admin: approve, suspend, or re-activate an ambassador. */
export async function setAmbassadorStatus(id: string, status: 'pending' | 'approved' | 'suspended'): Promise<Result> {
  const sb = createClient();
  if (!sb) return { ok: false, error: 'Supabase is not configured.' };
  const { data: role } = await sb.rpc('admin_role');
  if (!role) return { ok: false, error: 'Admins only.' };
  const { error } = await sb.from('ambassadors').update({ status, approved_at: status === 'approved' ? new Date().toISOString() : null }).eq('id', id);
  return error ? { ok: false, error: error.message } : { ok: true };
}
