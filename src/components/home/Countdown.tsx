'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { formatEventDate } from '@/lib/date';

const pad = (n: number) => String(n).padStart(2, '0');

type Unit = { key: string; label: string; value: string };

/**
 * Counts the two leading zeroes off so "Days" can show a real number: 41 days reads as 41,
 * not 041. Hours/minutes/seconds always keep both digits so the block widths never jump.
 */
function partsFor(left: number): Unit[] {
  const d = Math.floor(left / 864e5);
  return [
    { key: 'd', label: 'Days', value: String(d).padStart(2, '0') },
    { key: 'h', label: 'Hours', value: pad(Math.floor((left / 36e5) % 24)) },
    { key: 'm', label: 'Min', value: pad(Math.floor((left / 6e4) % 60)) },
    { key: 's', label: 'Sec', value: pad(Math.floor((left / 1e3) % 60)) },
  ];
}

/** One cell of the flip clock. Only the digits that actually changed slide. */
function Cell({ unit, total, index, animate }: { unit: Unit; total: number; index: number; animate: boolean }) {
  const chars = unit.value.split('');
  // A hairline that fills as the minute runs down keeps the clock feeling alive between flips.
  const progress = unit.key === 's' || unit.key === 'm' ? (Number(unit.value) + 1) / 60 : null;

  return (
    <motion.div
      initial={animate ? { opacity: 0, y: 14 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 2.2 + index * 0.08, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="cd-cell glass group relative flex min-w-[4.25rem] flex-col items-center overflow-hidden px-3 pb-2.5 pt-3 sm:min-w-[6rem] sm:px-5 sm:pb-3 sm:pt-4"
    >
      {/* soft top light, like a numeral under a lamp */}
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />
      <span aria-hidden className="cd-sheen pointer-events-none absolute inset-0" />

      <span className="tnum flex h-[1em] items-baseline overflow-hidden text-[2.4rem] font-light leading-none sm:text-[3.6rem]">
        {chars.map((c, i) => (
          <span key={i} className="relative inline-block w-[.62em] text-center">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={c}
                initial={animate ? { y: '-100%', opacity: 0 } : false}
                animate={{ y: 0, opacity: 1 }}
                exit={animate ? { y: '100%', opacity: 0 } : undefined}
                transition={{ duration: 0.34, ease: [0.4, 0, 0.2, 1] }}
                className="absolute inset-0 flex items-center justify-center"
              >
                {c}
              </motion.span>
            </AnimatePresence>
            {/* invisible copy holds the cell width/height */}
            <span className="invisible">{c}</span>
          </span>
        ))}
      </span>

      <span className="micro mt-2 !text-[.58rem] tracking-[.24em] sm:!text-[.62rem]">{unit.label}</span>

      {progress !== null && (
        <span aria-hidden className="absolute inset-x-3 bottom-1.5 h-px overflow-hidden rounded bg-white/10 sm:inset-x-5">
          <span className="cd-tick block h-full origin-left bg-glacial/70" style={{ transform: `scaleX(${progress})` }} />
        </span>
      )}

      {/* one unit left: let the cell breathe warm */}
      {total > 0 && total < 60_000 && (
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-sunlight/40" />
      )}
    </motion.div>
  );
}

/**
 * Event countdown. Renders dashes before mount so server and client HTML agree, then fills in.
 * Announces politely once a minute rather than every second, so screen readers are not flooded.
 */
export function Countdown({ target }: { target: string }) {
  const [now, setNow] = useState<number | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    setNow(Date.now());
    // Tick on the wall-clock second boundary so the seconds column flips crisply instead of drifting.
    let interval: ReturnType<typeof setInterval>;
    const timeout = setTimeout(() => {
      setNow(Date.now());
      interval = setInterval(() => setNow(Date.now()), 1000);
    }, 1000 - (Date.now() % 1000));
    return () => { clearTimeout(timeout); clearInterval(interval); };
  }, []);

  const end = new Date(target).getTime();
  const valid = Number.isFinite(end);
  const left = now === null || !valid ? null : Math.max(0, end - now);

  if (valid && left === 0) {
    return (
      <div className="flex flex-col items-start gap-2" role="status">
        <span className="cd-live micro !text-sunlight">● Live now</span>
        <p className="display text-3xl text-snow sm:text-4xl">The expedition is underway.</p>
      </div>
    );
  }

  const units: Unit[] = left === null
    ? [
        { key: 'd', label: 'Days', value: '--' },
        { key: 'h', label: 'Hours', value: '--' },
        { key: 'm', label: 'Min', value: '--' },
        { key: 's', label: 'Sec', value: '--' },
      ]
    : partsFor(left);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span className="cd-live h-1.5 w-1.5 rounded-full bg-sunlight" aria-hidden />
        <span className="micro !text-snow/80">T-minus · doors open</span>
      </div>

      <div
        className="flex flex-wrap items-end gap-2.5 sm:gap-3.5"
        role="timer"
        aria-label={valid ? `Time until the event on ${formatEventDate(end)}` : 'Time until the event starts'}
      >
        {units.map((u, i) => (
          <div key={u.key} className="flex items-end gap-2.5 sm:gap-3.5">
            <Cell unit={u} total={left ?? 0} index={i} animate={!reduced} />
            {i < units.length - 1 && (
              <span aria-hidden className="cd-colon tnum pb-8 text-xl font-light text-snow/25 sm:pb-11 sm:text-2xl">:</span>
            )}
          </div>
        ))}
      </div>

      {valid && (
        <p className="micro tnum !text-silver/70">
          {formatEventDate(end)}
          <span className="mx-2 text-silver/30">·</span>Asia/Dhaka
        </p>
      )}
    </div>
  );
}
