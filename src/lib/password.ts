/** Shared password rule for sign-up and password reset. Supabase accepts shorter; we keep 8+ for students. */
export const PASSWORD_MIN = 8;

/** Human-readable problem with a new password, or null when it is usable. */
export function passwordError(pw: string, confirm?: string): string | null {
  if (pw.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (confirm !== undefined && confirm !== pw) return 'The two passwords do not match.';
  return null;
}
