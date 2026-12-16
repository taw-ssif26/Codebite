import { redirect } from 'next/navigation';
import { PageShell } from '@/components/common/PageShell';
import { CompleteProfile } from '@/components/invite/CompleteProfile';
import { getViewer } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Invite } from '@/lib/types';

export const revalidate = 0;

export default async function CompleteProfilePage() {
  const v = await getViewer();
  if (!v.user) redirect('/join');
  const sb = createClient()!;
  const { data } = await sb.from('invites').select('*').eq('user_id', v.user.id).maybeSingle();
  const inv = data as Invite | null;
  if (!inv) redirect(v.student ? '/profile' : v.ambassador ? '/ambassador/dashboard' : '/register');
  if (inv.kind === 'student' && v.student) redirect('/profile');
  if (inv.kind === 'ambassador' && v.ambassador) redirect('/ambassador/dashboard');
  return (
    <PageShell
      coord={inv.kind === 'ambassador' ? 'AMBASSADOR // SETUP' : 'PASS // SETUP'}
      title={inv.kind === 'ambassador' ? 'Complete your ambassador profile' : 'Complete your pass'}
      intro="A few details were missing from your invitation. Fill them in to finish."
    >
      <CompleteProfile invite={inv} userId={v.user.id} />
    </PageShell>
  );
}
