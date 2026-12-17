import { redirect } from 'next/navigation';
import { PageShell } from '@/components/common/PageShell';
import { ProfileClient } from '@/components/profile/ProfileClient';
import { getViewer } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export default async function Profile() {
  const { user, role, student, ambassador } = await getViewer();
  if (!user) redirect('/login?next=/profile');
  if (!student) {
    const { data: inv } = await createClient()!.from('invites').select('id').eq('user_id', user!.id).maybeSingle();
    if (inv) redirect('/complete-profile');
    if (ambassador) redirect('/ambassador/dashboard');
    redirect(role ? '/admin' : '/register');
  }
  if (!student.verified_at) {
    return (
      <PageShell coord="PASS // PENDING" title="Your pass is waiting" wide>
        <div className="glass mx-auto max-w-xl p-8">
          <p className="text-silver">An admin is checking your details. Your Expedition Pass appears here as soon as you are approved.</p>
        </div>
      </PageShell>
    );
  }

  const sb = createClient()!;
  let photoUrl: string | null = null;
  if (student.photo_path) {
    const { data } = await sb.storage.from('student-photos').createSignedUrl(student.photo_path, 3600);
    photoUrl = data?.signedUrl ?? null;
  }
  let ambassadorName: string | null = null;
  if (student.ambassador_id) {
    const { data } = await sb.rpc('get_ambassador_public', { aid: student.ambassador_id });
    ambassadorName = (data as { full_name: string }[] | null)?.[0]?.full_name ?? null;
  }
  return (
    <PageShell coord={`PASS // ${student.student_code}`} title="Your Expedition Pass" wide>
      <ProfileClient student={student} photoUrl={photoUrl} ambassadorName={ambassadorName} />
    </PageShell>
  );
}
