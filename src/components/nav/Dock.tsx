'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion';
import { NAV } from '@/lib/constants';
import { createClient } from '@/lib/supabase/client';
import { formatTemp, DEFAULT_TEMP, useThermal } from '@/components/thermal/ThermalProvider';

type Tip = { n: string; label: string; x: number } | null;

function DockItem({ n, label, href, active, onShow, onHide }: {
  n: string; label: string; href: string; active: boolean;
  onShow: (el: HTMLElement, n: string, label: string) => void; onHide: () => void;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const x = useSpring(useMotionValue(0), { stiffness: 300, damping: 18 });
  const y = useSpring(useMotionValue(0), { stiffness: 300, damping: 18 });
  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * 0.25);
    y.set((e.clientY - (r.top + r.height / 2)) * 0.35);
  };
  const reset = () => { x.set(0); y.set(0); };
  return (
    <motion.div layout style={{ x, y }} className="relative" onPointerMove={onMove}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') onShow(ref.current!, n, label); }}
      onPointerLeave={() => { reset(); onHide(); }}>
      <Link ref={ref} href={href} aria-label={`${n} ${label}`} aria-current={active ? 'page' : undefined}
        onFocus={() => onShow(ref.current!, n, label)} onBlur={onHide} onClick={onHide}
        className="relative flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-2">
        {active && <motion.span layoutId="dock-active" className="absolute inset-0 rounded-full bg-white/10 ring-1 ring-white/15" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
        <span className={`tnum relative text-[.7rem] ${active ? 'text-glacial' : 'text-silver'}`}>{n}</span>
        {active && <motion.span initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: 'auto' }} className="micro relative hidden !text-snow xl:inline">{`// ${label}`}</motion.span>}
      </Link>
    </motion.div>
  );
}

export function Dock({ registered, isAdmin, isAmbassador }: { registered: boolean; isAdmin: boolean; isAmbassador: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  async function signOut() {
    setSigningOut(true);
    try { await createClient().auth.signOut(); } finally { setSigningOut(false); router.push('/'); router.refresh(); }
  }
  const { temp, setTemp } = useThermal();
  const wrap = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip>(null);
  if (path.startsWith('/admin')) return null;
  // Any of the three account types counts as signed in for the dock's purposes.
  const signedIn = registered || isAdmin || isAmbassador;
  const studentHref = registered ? '/profile' : isAmbassador ? '/ambassador/dashboard' : '/admin';
  const accountShort = registered ? 'Pass' : isAmbassador ? 'Amb' : 'Admin';
  const isActive = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  const current = NAV.find((i) => isActive(i.href));

  // Position the bubble over the hovered item. It lives outside the scrolling pill so it is never clipped.
  const show = (el: HTMLElement, n: string, label: string) => {
    if (!wrap.current) return;
    const w = wrap.current.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setTip({ n, label, x: r.left + r.width / 2 - w.left });
  };

  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-3 z-50 flex flex-col items-center gap-2 px-2 sm:bottom-5">
      {current && <p className="micro tnum lg:hidden">{current.n} // {current.label}</p>}
      <div ref={wrap} className="relative flex max-w-full justify-center">
        {/* Hover bubble: sweeps horizontally between items (spring) and pops up above the hovered one. */}
        <AnimatePresence>
          {tip && (
            <motion.div key="dock-tip" className="pointer-events-none absolute bottom-full left-0 z-10 mb-3"
              initial={{ x: tip.x }} animate={{ x: tip.x }} transition={{ type: 'spring', stiffness: 420, damping: 34 }} aria-hidden>
              <div className="-translate-x-1/2">
                <motion.div style={{ originY: 1 }}
                  initial={{ opacity: 0, y: 14, scale: 0.6 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.7, transition: { duration: 0.16 } }}
                  transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                  className="relative whitespace-nowrap rounded-full border border-white/15 bg-obsidian/85 px-4 py-2 shadow-[0_12px_30px_-10px_rgba(0,0,0,.7)] backdrop-blur-xl">
                  <span className="micro tnum !text-snow"><span className="text-glacial">{tip.n}</span> // {tip.label}</span>
                  <span className="absolute left-1/2 top-full -mt-[5px] h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-b border-r border-white/15 bg-obsidian" />
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div layout className="glass flex max-w-[calc(100vw-1rem)] flex-wrap items-center justify-center gap-0.5 rounded-[28px] p-1.5 lg:!max-w-5xl">
          {NAV.map((i) => <DockItem key={i.href} {...i} active={isActive(i.href)} onShow={show} onHide={() => setTip(null)} />)}
          <button onClick={() => setTemp(DEFAULT_TEMP)} title="Reset temperature to -8°C"
            className="tnum ml-0.5 hidden shrink-0 rounded-full border border-white/10 px-2.5 py-1.5 text-[.7rem] text-glacial lg:block">
            {formatTemp(temp)}
          </button>
          {/* Who is signed in decides what the action area offers. A visitor gets Register;
              a student, ambassador or admin never does — they get their own destination instead. */}
          {signedIn ? (
            <>
              <button type="button" onClick={signOut} disabled={signingOut}
                className="micro ml-0.5 shrink-0 rounded-full px-2.5 py-1.5 text-silver transition hover:bg-white/5 hover:text-snow"
                title="Log out of your account" aria-label="Log out">
                {signingOut ? '…' : 'Log out'}
              </button>
              {isAdmin && <Link href="/admin" className="micro ml-0.5 shrink-0 rounded-full px-2.5 py-1.5 hover:bg-white/5">Admin</Link>}
              {isAmbassador && <Link href="/ambassador/dashboard" className="micro ml-0.5 hidden shrink-0 rounded-full px-2.5 py-1.5 hover:bg-white/5 sm:block">Ambassador</Link>}
              <Link href={studentHref} className="btn-primary ml-0.5 flex shrink-0 items-center gap-1.5 !px-3 !py-1.5 text-sm">
                <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-obsidian" aria-hidden />
                <span className="hidden sm:inline">{studentHref === '/profile' ? 'Student Pass' : (isAmbassador ? 'Ambassador' : 'Account')}</span>
                <span className="sm:hidden">{accountShort}</span>
              </Link>
            </>
          ) : (
            <Link href="/register" className="btn-primary ml-0.5 flex shrink-0 items-center gap-1.5 !px-3 !py-1.5 text-sm">
              <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-obsidian" aria-hidden />
              Register
            </Link>
          )}
        </motion.div>
      </div>
    </nav>
  );
}
