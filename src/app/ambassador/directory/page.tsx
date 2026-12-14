import Link from 'next/link';
import { PageShell } from '@/components/common/PageShell';
import { createClient } from '@/lib/supabase/server';
import { ambPhotoUrl, initials } from '@/lib/ambassadors';
import type { PublicAmbassador } from '@/lib/types';

export const revalidate = 0;

/** Public directory: every approved ambassador's name, institution and photo. */
export default async function AmbassadorDirectory() {
  const sb = createClient();
  let rows: PublicAmbassador[] = [];
  if (sb) {
    const { data } = await sb.rpc('get_public_ambassadors');
    rows = (data as PublicAmbassador[]) ?? [];
  }
  return (
    <PageShell coord="08 // CAMPUS AMBASSADORS" title="Meet the ambassadors" intro="The students bringing CodeBite to their campuses. Register with an ambassador's code and they will show up on your pass." wide>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <Link href="/ambassador" className="btn-primary">Register as an ambassador</Link>
        <Link href="/ambassador/leaderboard" className="btn-ghost">See the leaderboard</Link>
        <Link href="/ambassador" className="btn-ghost">Back to the ambassador page</Link>
      </div>

      {rows.length === 0 ? (
        <div className="glass p-10 text-center">
          <p className="display text-2xl">No ambassadors yet</p>
          <p className="mx-auto mt-3 max-w-md text-silver">Be the first. Register as a campus ambassador and appear here.</p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((a) => {
            const photo = ambPhotoUrl(a.photo_path);
            return (
              <li key={a.id} className="glass flex items-center gap-4 p-5">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt={a.full_name} className="h-16 w-16 shrink-0 rounded-full object-cover ring-1 ring-white/15" />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/10 text-lg font-semibold text-silver ring-1 ring-white/15" aria-hidden>{initials(a.full_name)}</span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-semibold text-snow">{a.full_name}</p>
                  <p className="truncate text-sm text-silver">{a.institution}</p>
                  <p className="micro tnum mt-1">{a.students_count} student{a.students_count === 1 ? '' : 's'}</p>
                  <p className="mt-2 inline-block rounded-full border border-glacial/40 px-2.5 py-0.5 font-mono text-xs text-glacial">{a.amb_code}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </PageShell>
  );
}
