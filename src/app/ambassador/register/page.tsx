import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PageShell } from '@/components/common/PageShell';
import { AmbassadorRegisterFlow } from '@/components/ambassador/AmbassadorRegisterFlow';
import { getViewer } from '@/lib/auth';

export default async function AmbassadorRegister() {
  const { user, ambassador } = await getViewer();
  if (ambassador) redirect('/ambassador/dashboard');
  return (
    <PageShell coord="08 // CAMPUS AMBASSADORS" title="Become a campus ambassador" intro="Represent CodeBite at your school, college or university. Bring students in with your link, earn a referral code, and manage them from your own dashboard." wide>
      {user && !ambassador && (
        <div className="glass mb-8 p-5 text-silver">
          You are signed in as {user.email}, but you have not applied as an ambassador yet. Fill in the form below to apply.
        </div>
      )}
      <AmbassadorRegisterFlow />
      <p className="mt-8 text-center text-silver">
        Already applied? <Link href="/ambassador/dashboard" className="text-glacial underline underline-offset-4">Open your dashboard</Link>
        {' · '}
        <Link href="/ambassador" className="text-glacial underline underline-offset-4">Back to the ambassador page</Link>
      </p>
    </PageShell>
  );
}
