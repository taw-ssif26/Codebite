'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { LOCKUP_NIGHT_SRC } from '@/lib/logo';

export function LabBadge() {
  const path = usePathname();
  if (path.startsWith('/admin')) return null;
  return (
    <motion.div className="fixed left-3 top-3 z-40 sm:left-5 sm:top-5" initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
      <Link href="/" className="badge-pill nav-capsule glass flex h-[3.25rem] items-center gap-3 !rounded-full pl-3 pr-4 sm:h-14 sm:gap-4 sm:pl-4 sm:pr-5" aria-label="Codezy CodeBite home">
        <span className="logo-wrap">
          <span className="logo-glow" aria-hidden style={{ inset: '-26% -10%' }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOCKUP_NIGHT_SRC} alt="Codezy" className="relative h-9 w-auto sm:h-10" />
        </span>
        <span className="hidden h-7 w-px bg-white/15 sm:block" />
        <span className="hidden flex-col sm:flex">
          <span className="micro !text-snow">Cryo-Lab</span>
          <span className="micro tnum flex items-center gap-2"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-verdant" />23.81°N · 90.41°E</span>
        </span>
      </Link>
    </motion.div>
  );
}
