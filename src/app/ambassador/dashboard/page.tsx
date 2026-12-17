import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PageShell } from '@/components/common/PageShell';
import { getViewer } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { DashboardClient } from '@/components/ambassador/DashboardClient';
import { ChangePassword } from '@/components/auth/ChangePassword';
import { CompleteAmbassador } from '@/components/ambassador/CompleteAmbassador';
import { missingAmbFields } from '@/lib/ambassadorProfile';
import type { AmbassadorMessage, Notice, Student } from '@/lib/types';

export const revalidate = 0;

export default async function AmbassadorDashboard() {
  const { user, ambassador } = await getViewer();
  if (!user) redirect('/login?next=/ambassador/dashboard');
  if (!ambassador) {
    const { data: inv } = await createClient()!.from('invites').select('id').eq('user_id', user.id).maybeSingle();
    if (inv) redirect('/complete-profile');
    redirect('/ambassador/register');
  }

  // Ambassadors whose details predate the full form must finish them before the dashboard opens.
  const missing = missingAmbFields(ambassador);
  if (missing.length) {
    const photo = ambassador.photo_path
      ? await createClient()!.storage.from('ambassadors').createSignedUrl(ambassador.photo_path, 3600)
      : null;
    return (
      <PageShell coord={`AMBASSADOR // ${ambassador.amb_code ?? '—'}`} title="Finish your ambassador profile" intro="A few details are missing from your account. Fill them in to open your dashboard." wide>
        <CompleteAmbassador mode="update" userId={user.id} hasPhoto={Boolean(ambassador.photo_path)} photoUrl={photo?.data?.signedUrl ?? null}
          initial={{ full_name: ambassador.full_name, phone: ambassador.phone, institution: ambassador.institution, department: ambassador.department, bio: ambassador.bio }} />
      </PageShell>
    );
  }

  const sb = createClient()!;
  const [studentsRes, msgsRes, targetsRes, noticesRes] = await Promise.all([
    sb.from('students').select('*').eq('ambassador_id', ambassador.id).order('created_at', { ascending: false }),
    sb.from('ambassador_messages').select('*').order('created_at', { ascending: false }),
    sb.from('ambassador_message_targets').select('message_id').eq('ambassador_id', ambassador.id),
    sb.from('notices').select('*').order('created_at', { ascending: false }).limit(30),
  ]);
  const students = (studentsRes.data as Student[]) ?? [];
  const targeted = new Set(((targetsRes.data as { message_id: string }[]) ?? []).map((t) => t.message_id));
  const messages = ((msgsRes.data as AmbassadorMessage[]) ?? []).filter((m) => m.audience === 'all' || targeted.has(m.id));
  const generalNotices = (noticesRes.data as Notice[]) ?? [];

  if (ambassador.status !== 'approved') {
    return (
      <PageShell coord={`AMBASSADOR // ${ambassador.amb_code ?? '—'}`} title="Your application is under review" intro="An admin will approve your ambassador account shortly. You can already see your pending status below.">
        <div className="glass p-6 sm:p-8">
          <p className="micro mb-2">Status</p>
          <p className="display text-3xl capitalize">{ambassador.status}</p>
          <p className="mt-4 max-w-xl text-silver">
            {ambassador.status === 'suspended'
              ? 'Your ambassador account has been suspended. Contact the Codezy team if you think this is a mistake.'
              : 'Once approved, your referral code goes live, students can register with it, and your dashboard fills in.'}
          </p>
          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div><dt className="micro mb-1">Name</dt><dd>{ambassador.full_name}</dd></div>
            <div><dt className="micro mb-1">Institution</dt><dd>{ambassador.institution}</dd></div>
            <div><dt className="micro mb-1">Email</dt><dd>{ambassador.email}</dd></div>
            <div><dt className="micro mb-1">Referral code</dt><dd className="tnum text-glacial">{ambassador.amb_code ?? '—'}</dd></div>
          </dl>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell coord={`AMBASSADOR // ${ambassador.amb_code}`} title="Ambassador dashboard" intro="Your referral link, the students who registered with it, and the notices and tasks the team sent you." wide>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <Link href="/ambassador" className="btn-ghost">Public ambassador page</Link>
        <Link href="/profile" className="btn-ghost">Your student pass</Link>
      </div>
      <DashboardClient ambassador={ambassador} students={students} messages={messages} generalNotices={generalNotices} />
      <section className="glass mx-auto mt-12 max-w-2xl p-6 sm:p-8">
        <h2 className="display mb-6 text-2xl">Password</h2>
        <ChangePassword email={ambassador.email} />
      </section>
    </PageShell>
  );
}
