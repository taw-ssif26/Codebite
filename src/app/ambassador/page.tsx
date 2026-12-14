import Link from 'next/link';
import { PageShell } from '@/components/common/PageShell';
import { createClient } from '@/lib/supabase/server';
import { ambPhotoUrl, initials } from '@/lib/ambassadors';
import type { PublicAmbassador } from '@/lib/types';

export const revalidate = 0;

/**
 * Public ambassador hub: everything a visitor should see about the programme — the people,
 * the leaderboard, and a way to apply. Details and contact info stay private.
 */
export default async function AmbassadorHub() {
  const sb = createClient();
  let rows: PublicAmbassador[] = [];
  if (sb) {
    const { data } = await sb.rpc('get_public_ambassadors');
    rows = (data as PublicAmbassador[]) ?? [];
  }
  const top = rows.slice(0, 3);
  const totalStudents = rows.reduce((sum, a) => sum + Number(a.students_count ?? 0), 0);

  return (
    <PageShell coord="08 // CAMPUS AMBASSADORS" title="Campus ambassadors" intro="Students representing CodeBite at their school, college and university. Bring your campus in — or join the programme yourself." wide>
      <div className="mb-10 flex flex-wrap items-center gap-3">
        <Link href="/ambassador/register" className="btn-primary">Register as an ambassador</Link>
        <Link href="/ambassador/leaderboard" className="btn-ghost">Full leaderboard</Link>
      </div>

      <div className="mb-10 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="glass p-5"><p className="tnum text-4xl">{rows.length}</p><p className="micro mt-2">Ambassadors</p></div>
        <div className="glass p-5"><p className="tnum text-4xl">{totalStudents}</p><p className="micro mt-2">Students referred</p></div>
        <div className="glass p-5"><p className="tnum text-4xl">1.0</p><p className="micro mt-2">Expedition</p></div>
      </div>

      {rows.length === 0 ? (
        <div className="glass p-10 text-center">
          <p className="display text-2xl">No ambassadors yet</p>
          <p className="mx-auto mt-3 max-w-md text-silver">Be the first. Register as a campus ambassador and your name will appear here.</p>
          <Link href="/ambassador/register" className="btn-primary mt-6">Register as an ambassador</Link>
        </div>
      ) : (
        <>
          <section aria-labelledby="amb-directory">
            <h2 id="amb-directory" className="display text-2xl sm:text-3xl">Meet the ambassadors</h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
          </section>

          <section aria-labelledby="amb-top" className="mt-14">
            <div className="flex items-end justify-between gap-4">
              <h2 id="amb-top" className="display text-2xl sm:text-3xl">Leaderboard</h2>
              <Link href="/ambassador/leaderboard" className="micro hover:text-snow">View all →</Link>
            </div>
            <ol className="mt-5 grid gap-4 sm:grid-cols-3">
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
          </section>
        </>
      )}

      <section className="glass mt-14 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h2 className="display text-2xl">Want to represent CodeBite?</h2>
          <p className="mt-2 max-w-xl text-silver">Ambassadors get a referral link, a dashboard to track the students they bring in, and direct notices from the team.</p>
        </div>
        <Link href="/ambassador/register" className="btn-primary shrink-0">Register as an ambassador</Link>
      </section>
    </PageShell>
  );
}
