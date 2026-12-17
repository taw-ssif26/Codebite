import { redirect } from 'next/navigation';
import { PageShell } from '@/components/common/PageShell';
import { CompleteProfile } from '@/components/invite/CompleteProfile';
import { CompleteAmbassador } from '@/components/ambassador/CompleteAmbassador';
import { getViewer } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Invite } from '@/lib/types';

export const revalidate = 0;

/** First sign-in for an admin-added person. Students fill in their pass; ambassadors complete their profile. */
export default async function CompleteProfilePage() {
  const v = await getViewer();
  if (!v.user) redirect('/join');
  const sb = createClient()!;
  const { data } = await sb.from('invites').select('*').eq('user_id', v.user.id).maybeSingle();
  const inv = data as Invite | null;
  if (!inv) redirect(v.student ? '/profile' : v.ambassador ? '/ambassador/dashboard' : '/register');
  if (inv.kind === 'student' && v.student) redirect('/profile');
  if (inv.kind === 'ambassador' && v.ambassador) redirect('/ambassador/dashboard');

  if (inv.kind === 'ambassador') {
    return (
      <PageShell coord="AMBASSADOR // SETUP" title="Complete your ambassador profile" intro="Your campus team added you. Fill in every detail and add your photo to open your dashboard.">
        <CompleteAmbassador mode="invite" userId={v.user.id} hasPhoto={false} photoUrl={null}
          initial={{ full_name: inv.full_name, phone: inv.phone, institution: inv.institution, department: inv.department, bio: '' }} />
      </PageShell>
    );
  }
  return (
    <PageShell coord="PASS // SETUP" title="Complete your pass" intro="A few details were missing from your invitation. Fill them in to finish.">
      <CompleteProfile invite={inv} userId={v.user.id} />
    </PageShell>
  );
}
