import Link from 'next/link';
import { ambPhotoUrl, initials } from '@/lib/ambassadors';
import type { PublicAmbassador } from '@/lib/types';

const MEDALS = [
  { label: 'Gold', ring: 'ring-sunlight/70', glow: 'pod-gold', text: 'text-sunlight', chip: 'bg-sunlight/15 text-sunlight border-sunlight/40', h: 'sm:mt-0 sm:scale-105' },
  { label: 'Silver', ring: 'ring-white/45', glow: 'pod-silver', text: 'text-snow', chip: 'bg-white/10 text-snow border-white/25', h: 'sm:mt-6' },
  { label: 'Bronze', ring: 'ring-ember/60', glow: 'pod-bronze', text: 'text-ember', chip: 'bg-ember/15 text-ember border-ember/40', h: 'sm:mt-10' },
] as const;

function Bar({ value, max, tone }: { value: number; max: number; tone: string }) {
  const pct = max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 4;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10" aria-hidden>
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/**
 * The public ranking board: a three-place podium on top and the rest as a ranked list.
 * Shared by the ambassador hub (compact) and the dedicated leaderboard page.
 */
export function LeaderboardBoard({ rows, compact = false }: { rows: PublicAmbassador[]; compact?: boolean }) {
  const top = rows.slice(0, 3);
  const rest = rows.slice(3);
  const max = Math.max(1, ...rows.map((r) => Number(r.students_count ?? 0)));

  // Podium order on wide screens: 2nd, 1st, 3rd. On phones it stays 1, 2, 3.
  const podium = top.length === 3 ? [top[1], top[0], top[2]] : top;

  return (
    <div>
      <ol className={`grid gap-4 ${top.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-3'}`}>
        {podium.map((a) => {
          const rank = top.indexOf(a);
          const m = MEDALS[rank] ?? MEDALS[2];
          const photo = ambPhotoUrl(a.photo_path);
          const isFirst = rank === 0;
          return (
            <li
              key={a.id}
              className={`glass pod relative flex flex-col items-center overflow-hidden p-6 text-center ring-1 ${m.ring} ${m.glow} ${isFirst ? 'order-first sm:order-none' : ''} ${m.h}`}
            >
              {isFirst && <span className="pod-sheen" aria-hidden />}
              <span className={`micro relative z-10 rounded-full border px-2.5 py-0.5 ${m.chip}`}>
                {m.label} · #{rank + 1}
              </span>
              <span className="relative mt-4">
                {isFirst && (
                  <svg viewBox="0 0 24 24" className="absolute -top-4 left-1/2 h-6 w-6 -translate-x-1/2 text-sunlight" fill="currentColor" aria-hidden>
                    <path d="M3 8l4.5 3L12 5l4.5 6L21 8l-1.5 10h-15L3 8z" />
                  </svg>
                )}
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt={a.full_name} className={`h-20 w-20 rounded-full object-cover ring-2 ${m.ring}`} />
                ) : (
                  <span className={`flex h-20 w-20 items-center justify-center rounded-full bg-white/10 text-2xl font-semibold ring-2 ${m.ring} ${m.text}`} aria-hidden>
                    {initials(a.full_name)}
                  </span>
                )}
              </span>
              <p className="relative z-10 mt-3 truncate font-semibold text-snow">{a.full_name}</p>
              <p className="relative z-10 truncate text-sm text-silver">{a.institution}</p>
              <p className={`tnum relative z-10 mt-4 text-4xl ${m.text}`}>{a.students_count}</p>
              <p className="micro relative z-10">students referred</p>
              <div className="relative z-10 mt-4 w-full">
                <Bar value={Number(a.students_count ?? 0)} max={max} tone={isFirst ? 'bg-sunlight/80' : rank === 1 ? 'bg-white/50' : 'bg-ember/70'} />
              </div>
              <p className="relative z-10 mt-3 font-mono text-xs text-glacial">{a.amb_code}</p>
            </li>
          );
        })}
      </ol>

      {!compact && rest.length > 0 && (
        <ol className="glass mt-6 divide-y divide-white/5">
          {rest.map((a, i) => {
            const photo = ambPhotoUrl(a.photo_path);
            return (
              <li key={a.id} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-white/[.03]">
                <span className="tnum w-7 text-center font-mono text-sm text-silver group-hover:text-glacial">{i + 4}</span>
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt={a.full_name} className="h-10 w-10 rounded-full object-cover ring-1 ring-white/15" />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-sm font-semibold text-silver" aria-hidden>{initials(a.full_name)}</span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate font-medium text-snow">
                    {a.full_name}
                    <span className="hidden font-mono text-xs font-normal text-glacial/70 sm:inline">{a.amb_code}</span>
                  </p>
                  <p className="truncate text-sm text-silver">{a.institution}</p>
                  <div className="mt-2 max-w-xs"><Bar value={Number(a.students_count ?? 0)} max={max} tone="bg-glacial/60" /></div>
                </div>
                <span className="tnum text-lg text-glacial">{a.students_count}</span>
              </li>
            );
          })}
        </ol>
      )}

      {!compact && rest.length > 0 && (
        <p className="micro mt-4 text-right">
          <Link href="/ambassador/directory" className="hover:text-snow">All ambassadors →</Link>
        </p>
      )}
    </div>
  );
}
