'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';

const LINKS: [string, string][] = [
  ['/admin', 'Overview'], ['/admin/content', 'Hero & Academy'], ['/admin/instructors', 'Instructors'], ['/admin/segments', 'Segments'],
  ['/admin/notices', 'Notices'], ['/admin/resources', 'Resources'], ['/admin/theme', 'Theme'], ['/admin/students', 'Students'], ['/admin/invites', 'Add people'], ['/admin/ambassadors', 'Ambassadors'], ['/admin/email', 'Email'],
];

/** Desktop: sticky sidebar. Phones and tablets: sticky top bar with a menu that opens as a sheet. */
export function AdminNav({ superAdmin, roleLabel, email }: { superAdmin: boolean; roleLabel: string; email?: string | null }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  async function signOut() {
    setSigningOut(true);
    try { await createClient().auth.signOut(); } finally { setSigningOut(false); router.push('/'); router.refresh(); }
  }
  const links = superAdmin ? [...LINKS, ['/admin/admins', 'Admins'] as [string, string]] : LINKS;
  const isOn = (href: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href));
  const current = links.find(([h]) => isOn(h))?.[1] ?? 'Admin';

  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // keep the page from scrolling behind the open menu
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open]);

  return (
    <>
      {/* ---- phone / tablet ---- */}
      <AnimatePresence>
        {open && <motion.div key="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}
      </AnimatePresence>
      <div className="sticky top-0 z-40 -mx-4 border-b border-white/10 bg-obsidian/90 px-4 backdrop-blur-xl sm:-mx-5 sm:px-5 lg:hidden">
        <div className="flex h-14 items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="micro truncate">Command center · {roleLabel}</p>
            <p className="display truncate text-xl !leading-tight">{current}</p>
          </div>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="admin-menu" aria-label={open ? 'Close menu' : 'Open menu'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 transition hover:bg-white/5">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
        <AnimatePresence>
          {open && (
            <motion.nav id="admin-menu" aria-label="Admin" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.22 }}
              className="absolute inset-x-0 top-full max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-b border-white/10 bg-obsidian px-4 pb-6 pt-3 shadow-2xl sm:px-5">
              <div className="grid grid-cols-2 gap-2">
                {links.map(([href, label]) => (
                  <Link key={href} href={href} aria-current={isOn(href) ? 'page' : undefined}
                    className={`flex min-h-12 items-center rounded-xl border px-4 text-sm transition ${isOn(href) ? 'border-glacial/50 bg-glacial/10 text-snow' : 'border-white/10 text-silver hover:bg-white/5'}`}>
                    {label}
                  </Link>
                ))}
              </div>
              <Link href="/" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-white/10 text-sm text-silver hover:bg-white/5">← Public site</Link>
              <button type="button" onClick={signOut} disabled={signingOut}
                className="mt-2 flex min-h-12 w-full items-center justify-center rounded-xl border border-white/10 text-sm text-silver hover:bg-white/5">
                {signingOut ? 'Logging out…' : 'Log out'}
              </button>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>

      {/* ---- desktop ---- */}
      <aside className="hidden lg:sticky lg:top-8 lg:block lg:self-start">
        <p className="micro mb-4 px-4">Command center · {roleLabel}</p>
        {email && <p className="mb-4 truncate px-4 text-xs text-silver" title={email}>{email}</p>}
        <nav aria-label="Admin" className="flex flex-col gap-1">
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={isOn(href) ? 'page' : undefined}
              className={`rounded-xl px-4 py-2.5 text-sm transition ${isOn(href) ? 'bg-white/10 text-snow' : 'text-silver hover:bg-white/5'}`}>{label}</Link>
          ))}
          <Link href="/" className="mt-6 rounded-xl px-4 py-2.5 text-sm text-silver hover:bg-white/5">← Public site</Link>
          <button type="button" onClick={signOut} disabled={signingOut}
            className="rounded-xl px-4 py-2.5 text-left text-sm text-silver transition hover:bg-white/5 hover:text-snow">
            {signingOut ? 'Logging out…' : 'Log out'}
          </button>
        </nav>
      </aside>
    </>
  );
}
