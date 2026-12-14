import Link from 'next/link';
import { PageShell } from '@/components/common/PageShell';
import { createClient } from '@/lib/supabase/server';
import { ambPhotoUrl, initials } from '@/lib/ambassadors';
import type { PublicAmbassador } from '@/lib/types';

export const revalidate = 0;

export default async function AmbassadorLeaderboard() {
  const sb = createClient();
  let rows: PublicAmbassador[] = [];
  if (sb) {
    const { data } = await sb.rpc('get_public_ambassadors');   // already ordered by students_count desc
    rows = (data as PublicAmbassador[]) ?? [];
  }
  const top = rows.slice(0, 3);
  const rest = rows.slice(3);
  return (
    <PageShell coord="08 // CAMPUS AMBASSADORS" title="Ambassador leaderboard" intro="Ranked by the number of students each ambassador has brought to CodeBite." wide>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <Link href="/ambassador" className="btn-primary">Register as an ambassador</Link>
        <Link href="/ambassador/directory" className="btn-ghost">All ambassadors</Link>
      </div>

      {rows.length === 0 ? (
        <div className="glass p-10 text-center">
          <p className="display text-2xl">The board is empty</p>
          <p className="mx-auto mt-3 max-w-md text-silver">Once ambassadors start bringing students in, they will be ranked here.</p>
        </div>
      ) : (
        <>
          {top.length > 0 && (
            <ol className="mb-6 grid gap-4 sm:grid-cols-3">
              {top.map((a, i) => {
                const photo = ambPhotoUrl(a.photo_path);
                return (
                  <li key={a.id} className={`glass flex flex-col items-center p-6 text-center ${i === 0 ? 'ring-1 ring-sunlight/50' : ''}`}>
                    <span className="micro tnum mb-3">{i === 0 ? 'Gold' : i === 1 ? 'Silver' : 'Bronze'} · #{i + 1}</span>
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo} alt={a.full_name} className="h-20 w-20 rounded-full object-cover ring-2 ring-white/20" />
                    ) : (
                      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/10 text-2xl font-semibold text-silver ring-2 ring-white/20" aria-hidden>{initials(a.full_name)}</span>
                    )}
                    <p className="mt-3 font-semibold text-snow">{a.full_name}</p>
                    <p className="text-sm text-silver">{a.institution}</p>
                    <p className="tnum mt-3 text-2xl text-glacial">{a.students_count}</p>
                    <p className="micro">students</p>
                  </li>
                );
              })}
            </ol>
          )}
          {rest.length > 0 && (
            <ol className="glass divide-y divide-white/5">
              {rest.map((a, i) => {
                const photo = ambPhotoUrl(a.photo_path);
                return (
                  <li key={a.id} className="flex items-center gap-4 px-5 py-4">
                    <span className="tnum w-8 text-silver">{i + 4}</span>
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo} alt={a.full_name} className="h-10 w-10 rounded-full object-cover ring-1 ring-white/15" />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-sm font-semibold text-silver" aria-hidden>{initials(a.full_name)}</span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-snow">{a.full_name}</p>
                      <p className="truncate text-sm text-silver">{a.institution}</p>
                    </div>
                    <span className="tnum text-glacial">{a.students_count}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </PageShell>
  );
}
