'use client';
import { LOGO_SRC, MARK_SRC, useLogoSrc } from '@/lib/logo';

/**
 * Full lockup (tree + wordmark) with a soft glow behind it. A white logo background blends into
 * the dark UI automatically (see src/lib/logo.ts).
 * `glow` lets each placement size the halo, since a glow that suits a 32px logo is far too tight
 * on a 96px one.
 */
export function Logo({ className = 'h-8', glow = '-45% -14%' }: { className?: string; glow?: string }) {
  const src = useLogoSrc();
  return (
    <span className="logo-wrap">
      <span className="logo-glow" aria-hidden style={{ inset: glow }} />
      {/* Original file reserves the space; it stays invisible until the blended version is ready. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src ?? LOGO_SRC} alt="Codezy" className={`relative transition-opacity duration-500 ${className}`} style={{ opacity: src ? 1 : 0 }} />
    </span>
  );
}

/**
 * Just the tree mark, cropped square. Already transparent, so it needs no blending pass and can
 * sit inside text — it is sized in `em`, so it tracks the surrounding type.
 */
export function LogoMark({ className = 'h-[1em] w-auto' }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={MARK_SRC} alt="" aria-hidden className={className} />
  );
}
