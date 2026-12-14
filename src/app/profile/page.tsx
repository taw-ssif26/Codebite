import { redirect } from 'next/navigation';
import { PageShell } from '@/components/common/PageShell';
import { ProfileClient } from '@/components/profile/ProfileClient';
import { getViewer } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export default async function Profile() {
  const { user, role, student } = await getViewer();
  if (!user) redirect('/login?next=/profile');
  if (!student) redirect(role ? '/admin' : '/register');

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
