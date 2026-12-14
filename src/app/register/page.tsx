import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PageShell } from '@/components/common/PageShell';
import { RegisterFlow } from '@/components/register/RegisterFlow';
import { getViewer } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { ambPhotoUrl } from '@/lib/ambassadors';
import type { PublicAmbassador } from '@/lib/types';

export default async function Register() {
  const { student } = await getViewer();
  if (student) redirect('/profile');
  const sb = createClient();
  let ambassadors: { code: string; name: string; institution: string; photo: string | null }[] = [];
  if (sb) {
    const { data } = await sb.rpc('get_public_ambassadors');
    ambassadors = ((data as PublicAmbassador[]) ?? []).map((a) => ({ code: a.amb_code, name: a.full_name, institution: a.institution, photo: ambPhotoUrl(a.photo_path) }));
  }
  return (
    <PageShell coord="07 // REGISTRATION" title="Initiate registration" intro="Free for every student. Takes about three minutes, and you finish with a verified Expedition Pass." wide>
      <RegisterFlow ambassadors={ambassadors} />
      <p className="mt-8 text-center text-silver">Already registered? <Link href="/login" className="text-glacial underline underline-offset-4">Log in</Link></p>
    </PageShell>
  );
}
