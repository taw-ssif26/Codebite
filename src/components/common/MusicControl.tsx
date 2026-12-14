'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { isStarted, setMusicMuted, setMusicVolume, startMusic } from '@/lib/xmasMusic';

const KEY = 'cb1-music';
const DEFAULT_VOLUME = 0.4; // quiet background level
// Four bars with uneven tempo so the equalizer reads as music rather than a loop.
const EQ_BARS = [
  { dur: '0.9s', delay: '0s' },
  { dur: '1.25s', delay: '0.2s' },
  { dur: '0.75s', delay: '0.35s' },
  { dur: '1.05s', delay: '0.1s' },
];

/** Background Christmas music: starts on the visitor's first click, with a mute button and a volume slider. */
export function MusicControl() {
  const path = usePathname();
  const [vol, setVol] = useState(DEFAULT_VOLUME);
  const [muted, setMuted] = useState(false);
  const [started, setStarted] = useState(false);
  const [ready, setReady] = useState(false);
  const volRef = useRef(vol);
  volRef.current = vol;

  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      if (typeof p.volume === 'number') setVol(Math.min(1, Math.max(0, p.volume)));
      if (typeof p.muted === 'boolean') setMuted(p.muted);
    } catch { /* ignore */ }
    setReady(true);
  }, []);

  const save = (volume: number, m: boolean) => { try { localStorage.setItem(KEY, JSON.stringify({ volume, muted: m })); } catch { /* ignore */ } };

  // Browsers only allow audio after a user gesture, so start on the first click / key press / touch.
  useEffect(() => {
    if (!ready || started || muted) return;
    const go = () => { startMusic(volRef.current); setStarted(isStarted()); off(); };
    const events = ['pointerdown', 'keydown', 'touchstart'] as const;
    const off = () => events.forEach((e) => window.removeEventListener(e, go));
    events.forEach((e) => window.addEventListener(e, go, { once: true }));
    return off;
  }, [ready, started, muted]);

  function toggleMute() {
    const next = !muted;
    setMuted(next); save(vol, next);
    if (!next && !started) { startMusic(vol); setStarted(isStarted()); } // first unmute doubles as the start gesture
    else setMusicMuted(next);
  }

  function onVolume(v: number) {
    setVol(v);
    const nextMuted = v > 0 ? false : muted;
    if (muted && v > 0) { setMuted(false); if (started) setMusicMuted(false); else { startMusic(v); setStarted(isStarted()); } }
    setMusicVolume(v);
    save(v, nextMuted);
  }

  if (path.startsWith('/admin')) return null;
  const silent = muted || vol === 0;
  const playing = started && !silent;

  return (
    <motion.div className="fixed right-3 top-3 z-40 sm:right-5 sm:top-5" initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
      <div className="glass nav-capsule flex h-[3.25rem] items-center gap-2 !rounded-full pl-1.5 pr-3 sm:h-14 sm:gap-3 sm:pr-4" role="group" aria-label="Background music">
        <button type="button" onClick={toggleMute} aria-pressed={silent} aria-label={silent ? 'Unmute music' : 'Mute music'}
          title={!started && !muted ? 'Music starts when you click anywhere' : silent ? 'Unmute music' : 'Mute music'}
          className="relative flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/10 hover:ring-1 hover:ring-glacial/35">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" fill="currentColor" fillOpacity=".15" />
            {silent ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : (<>
              <path d="M15.5 9.5a3.5 3.5 0 0 1 0 5" />
              {vol > 0.45 && <path d="M18 7a7 7 0 0 1 0 10" />}
            </>)}
          </svg>
          {!started && !muted && <span className="absolute right-1 top-1 h-2 w-2 animate-pulse rounded-full bg-ember" aria-hidden />}
        </button>
        <div className={`flex h-4 items-end gap-[3px] ${playing ? '' : 'opacity-30'}`} aria-hidden>
          {EQ_BARS.map((b, i) => <i key={i} className="eq-bar" style={{ animationPlayState: playing ? 'running' : 'paused', animationDuration: b.dur, animationDelay: b.delay }} />)}
        </div>
        {/* Slim at rest; the thumb and full width appear on hover or focus (touch: tapping it focuses it). */}
        <div className="nav-volume">
          <input type="range" min={0} max={100} step={1} value={Math.round((silent ? 0 : vol) * 100)} onChange={(e) => onVolume(Number(e.target.value) / 100)}
            aria-label="Music volume" aria-valuetext={`${Math.round((silent ? 0 : vol) * 100)} percent`} className="music-range nav-range w-full"
            style={{ ['--fill' as string]: `${Math.round((silent ? 0 : vol) * 100)}%` }} />
        </div>
      </div>
    </motion.div>
  );
}
