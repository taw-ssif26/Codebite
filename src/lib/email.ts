import { fieldLabel, gradeLabel } from './constants';
import type { Student } from './types';

export const TEMPLATE_VARS = ['name', 'grade', 'institution', 'student_id', 'preferred_field', 'profile_url'] as const;

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function studentVars(s: Pick<Student, 'full_name' | 'grade' | 'institution' | 'student_code' | 'preferred_field'>) {
  return {
    name: s.full_name,
    grade: gradeLabel(s.grade),
    institution: s.institution,
    student_id: s.student_code,
    preferred_field: fieldLabel(s.preferred_field) || 'Undecided',
    profile_url: `${siteUrl()}/pass/${s.student_code}`,
  } as Record<string, string>;
}

/** Plain-text substitution (subject lines). */
export function renderText(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/{{\s*(\w+)\s*}}/g, (_, k) => vars[k] ?? '');
}

/** Body: admin text is HTML-escaped first, so templates can never inject markup. */
export function renderBodyHtml(tpl: string, vars: Record<string, string>) {
  const escaped = escapeHtml(tpl).replace(/{{\s*(\w+)\s*}}/g, (_, k) => escapeHtml(vars[k] ?? ''));
  return escaped
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px;line-height:1.6">${p.replace(/\n/g, '<br/>')}</p>`)
    .join('');
}

export function wrapEmail(inner: string) {
  return `<!doctype html><html><body style="margin:0;background:#070B10;padding:32px 12px;font-family:Helvetica,Arial,sans-serif;color:#F4F7FA">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="560" style="max-width:560px;background:#0D131C;border:1px solid #1d2733;border-radius:16px">
<tr><td style="padding:28px 32px 8px;font-size:11px;letter-spacing:.15em;color:#8E9BAE">CODEZY CHRISTMAS CODEBITE 1.0</td></tr>
<tr><td style="padding:8px 32px 32px;font-size:15px;color:#F4F7FA">${inner}</td></tr>
</table></td></tr></table></body></html>`;
}

export function welcomeHtml(s: Student) {
  const url = siteUrl();
  return wrapEmail(`
<h1 style="margin:0 0 12px;font-size:24px">You're in, ${escapeHtml(s.full_name.split(' ')[0])}.</h1>
<p style="margin:0 0 20px;line-height:1.6">Your email is verified and your Expedition Pass is ready. Show the QR code below at check-in.</p>
<p style="margin:0 0 6px;font-size:11px;letter-spacing:.15em;color:#8E9BAE">STUDENT ID</p>
<p style="margin:0 0 20px;font-family:Menlo,monospace;font-size:22px;color:#6EE7F5">${s.student_code}</p>
<img src="${url}/api/qr/${s.student_code}" width="200" height="200" alt="Pass QR code" style="display:block;border-radius:12px;background:#fff;margin:0 0 24px"/>
<a href="${url}/profile" style="display:inline-block;background:#ff8903;color:#070B10;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">View your Expedition Pass</a>`);
}

/** Instructions for an admin-added student or ambassador. Activation is through /join, using an email code. */
export function inviteHtml(inv: { kind: 'student' | 'ambassador'; full_name: string; email: string; amb_code: string | null }) {
  const url = siteUrl();
  const first = escapeHtml(inv.full_name.split(' ')[0]);
  const steps = [
    `Go to <a href="${url}/join" style="color:#7DD3FC">${url}/join</a> and enter this email address: <b>${escapeHtml(inv.email)}</b>.`,
    'We send a 6-digit code to that address. Check your spam folder if it does not arrive within a few minutes, then enter the code on the page.',
    'Choose a password. You will use it to log in next time.',
    inv.kind === 'ambassador'
      ? 'Complete your ambassador profile. Your dashboard opens once you finish.'
      : 'Complete your details and upload a photo. Your Expedition Pass unlocks as soon as you finish.',
  ];
  const code = inv.kind === 'ambassador' && inv.amb_code
    ? `<p style="margin:0 0 16px">Your referral code is <b style="font-family:monospace;color:#7DD3FC">${escapeHtml(inv.amb_code)}</b>. Students who register with it are credited to you.</p>`
    : '';
  const intro = inv.kind === 'ambassador'
    ? 'You have been invited to be a CodeBite campus ambassador.'
    : 'Your CodeBite Expedition Pass is ready to set up.';
  return wrapEmail(`
<h1 style="margin:0 0 12px;font-size:24px">Hi ${first}, welcome to CodeBite.</h1>
<p style="margin:0 0 16px;color:#B7C2CE">${intro} It takes about five minutes.</p>
${code}
<ol style="margin:0 0 16px;padding-left:20px;color:#F4F7FA;line-height:1.6">${steps.map((s) => `<li style="margin-bottom:8px">${s}</li>`).join('')}</ol>
<p style="margin:0;color:#8B98A7;font-size:13px">Problems getting in? Contact your campus contact. Do not share this email or the code with anyone.</p>`);
}
