'use client';
import { LOGO_SRC, useLogoSrc } from '@/lib/logo';

/** Logo with a soft glow behind it. A white logo background blends into the dark UI automatically (see src/lib/logo.ts). */
export function Logo({ className = 'h-8' }: { className?: string }) {
  const src = useLogoSrc();
  return (
    <span className="logo-wrap">
      <span className="logo-glow" aria-hidden />
      {/* Original file reserves the space; it stays invisible until the blended version is ready. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src ?? LOGO_SRC} alt="Codezy" className={`relative transition-opacity duration-500 ${className}`} style={{ opacity: src ? 1 : 0 }} />
    </span>
  );
}
