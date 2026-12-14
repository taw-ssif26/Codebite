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
