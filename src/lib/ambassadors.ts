import type { PublicAmbassador } from './types';

export const AMB_STATUS_LABEL: Record<string, string> = {
  pending: 'Pending review',
  approved: 'Approved',
  suspended: 'Suspended',
};

/** Public URL for an ambassador's photo (the `ambassadors` bucket is public). */
export function ambPhotoUrl(photoPath: string | null | undefined): string | null {
  if (!photoPath) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  return `${base}/storage/v1/object/public/ambassadors/${photoPath}`;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** Referral link an ambassador shares; students land on /register?ref=CODE. */
export function ambReferralUrl(code: string) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/$/, '');
  return `${base}/register?ref=${encodeURIComponent(code)}`;
}

export type LeaderboardRow = PublicAmbassador & { rank: number };

/** Shape every referral code must match: CA- plus 4–8 letters/digits. */
export const AMB_CODE_RE = /^CA-[A-Z0-9]{4,8}$/;

/** Turn arbitrary user typing into a candidate code ("ca k7 m3" -> "CA-K7M3"). */
export function normalizeAmbCode(raw: string) {
  const body = raw.toUpperCase().replace(/^CA[-\s]?/, '').replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return body ? `CA-${body}` : '';
}

/** Human-readable problem with a volunteer code, or null when it is usable. */
export function ambCodeError(raw: string): string | null {
  const code = normalizeAmbCode(raw);
  if (!code || code === 'CA-') return 'Pick your code, e.g. CA-TAWSIF.';
  if (!AMB_CODE_RE.test(code)) return 'Use 4–8 letters or digits after CA-, e.g. CA-K7M3.';
  return null;
}
