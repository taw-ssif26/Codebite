import { redirect } from 'next/navigation';
import { PageShell } from '@/components/common/PageShell';
import { MfaChallenge } from '@/components/auth/MfaChallenge';
import { MfaEnroll } from '@/components/auth/MfaEnroll';
import { getViewer } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

/** Second-factor step for admins. Lives outside /admin so the admin gate can send people here without a loop. */
export default async function Mfa({ searchParams }: { searchParams: { next?: string } }) {
  const raw = searchParams.next ?? '/admin';
  const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/admin';
  const { user, role } = await getViewer();
  if (!user) redirect('/login?next=/mfa');
  if (!role) {
    return (
      <PageShell coord="ADMIN // 2FA" title="Admins only" intro={`${user.email} does not have admin access.`}>
        <p className="text-silver">Ask the super-admin to add this email to the admin list.</p>
      </PageShell>
    );
  }
  const sb = createClient()!;
  const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === 'aal2') redirect(next);

  const { data: factors } = await sb.auth.mfa.listFactors();
  const verified = factors?.totp?.find((f) => f.status === 'verified');
  return (
    <PageShell coord="ADMIN // 2FA" title={verified ? 'Authenticator code' : 'Set up your authenticator'}
      intro={verified ? 'Enter the 6-digit code from your authenticator app.' : 'One-time setup. Use Google Authenticator or any authenticator app.'}>
      {verified ? <MfaChallenge factorId={verified.id} next={next} /> : <MfaEnroll next={next} />}
    </PageShell>
  );
}
