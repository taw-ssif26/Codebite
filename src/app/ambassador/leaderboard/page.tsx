import Link from 'next/link';
import { PageShell } from '@/components/common/PageShell';
import { createClient } from '@/lib/supabase/server';
import { LeaderboardBoard } from '@/components/ambassador/LeaderboardBoard';
import type { PublicAmbassador } from '@/lib/types';

export const revalidate = 0;

const RANKED = [1, 2, 3];

export default async function AmbassadorLeaderboard() {
  const sb = createClient();
  let rows: PublicAmbassador[] = [];
  if (sb) {
    const { data } = await sb.rpc('get_public_ambassadors');   // already ordered by students_count desc
    rows = (data as PublicAmbassador[]) ?? [];
  }
  const totalStudents = rows.reduce((sum, a) => sum + Number(a.students_count ?? 0), 0);

  return (
    <PageShell coord="08 // CAMPUS AMBASSADORS" title="Ambassador leaderboard" intro="Ranked by the number of students each ambassador has brought to CodeBite." wide>
      <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <p className="text-silver">
          <span className="tnum text-snow">{rows.length}</span> ambassador{rows.length === 1 ? '' : 's'} on the board ·{' '}
          <span className="tnum text-snow">{totalStudents}</span> student{totalStudents === 1 ? '' : 's'} referred
        </p>
        <Link href="/ambassador/directory" className="btn-ghost">All ambassadors</Link>
      </div>

      {rows.length === 0 ? (
        <div className="glass p-10 text-center">
          <p className="display text-2xl">The board is empty</p>
          <p className="mx-auto mt-3 max-w-md text-silver">Once ambassadors start bringing students in, they will be ranked here.</p>
          <Link href="/ambassador" className="btn-ghost mt-6">Meet the ambassadors</Link>
        </div>
      ) : (
        <LeaderboardBoard rows={rows} />
      )}

      {rows.length > 0 && rows.length < 3 && (
        <p className="micro mt-8">Podium fills up as more ambassadors get approved. {RANKED.length - rows.length} place{RANKED.length - rows.length === 1 ? '' : 's'} still open.</p>
      )}

      <p className="mt-10 border-t border-white/10 pt-6 text-silver">
        Know someone who should be on this board?{' '}
        <Link href="/ambassador/register" className="text-snow underline decoration-glacial/60 underline-offset-4 hover:decoration-snow">
          Register as an ambassador
        </Link>
      </p>
    </PageShell>
  );
}
