import { createClient } from '@/lib/supabase/client';

/** Checks a 6-digit authenticator code for a TOTP factor. Returns an error message, or null when the code is accepted. */
export async function verifyTotp(factorId: string, code: string): Promise<string | null> {
  const sb = createClient();
  const { data: challenge, error: chErr } = await sb.auth.mfa.challenge({ factorId });
  if (chErr || !challenge) return chErr?.message ?? 'Could not start the check. Try again.';
  const { error } = await sb.auth.mfa.verify({ factorId, challengeId: challenge.id, code: code.trim() });
  return error ? 'That code did not match. Use the current code shown in your authenticator app.' : null;
}

/**
 * Supabase returns the QR code as raw SVG markup. It must be percent-encoded into a data URL,
 * otherwise characters such as "#" truncate it and the image never appears.
 */
export function qrSrc(qr: string): string {
  if (qr.startsWith('data:')) return qr;
  return `data:image/svg+xml;utf-8,${encodeURIComponent(qr)}`;
}

/**
 * Accounts with an authenticator app stay at aal1 after a password, recovery or email-code sign-in.
 * Supabase refuses password or email changes at aal1, so the authenticator code must come first.
 * Returns the factor id that needs a code, or null when no code is needed.
 */
export async function pendingAuthenticator(): Promise<string | null> {
  const sb = createClient();
  const { data, error } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !data) return null;
  if (data.nextLevel !== 'aal2' || data.currentLevel === 'aal2') return null;
  const { data: factors } = await sb.auth.mfa.listFactors();
  return factors?.totp?.[0]?.id ?? null;
}
