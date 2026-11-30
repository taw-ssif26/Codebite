'use client';
import { useEffect, useState } from 'react';

/** Change this to point at the official logo file in /public. */
export const LOGO_SRC = '/codezy-logo.svg';

/**
 * If the logo has a white background (typical for a club logo), this converts it for dark screens:
 * the white becomes fully transparent and the dark parts become light, while brand colours keep their hue.
 * Logos that are already transparent are left exactly as they are.
 */
async function build(): Promise<string> {
  const img = new Image();
  img.src = LOGO_SRC;
  await img.decode();
  const isSvg = /\.svg(\?|$)/i.test(LOGO_SRC);
  const nw = img.naturalWidth || 800, nh = img.naturalHeight || 200;
  const w = isSvg ? 900 : Math.min(nw, 1400);
  const h = Math.round((w * nh) / nw);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;

  // Only convert when all four corners are opaque and near-white.
  const corner = (x: number, y: number) => { const i = (y * w + x) * 4; return px[i + 3] >= 230 && (px[i] + px[i + 1] + px[i + 2]) / 3 >= 225; };
  if (!(corner(1, 1) && corner(w - 2, 1) && corner(1, h - 2) && corner(w - 2, h - 2))) return LOGO_SRC;

  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    const l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let hue = 0;
    if (d !== 0) hue = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue *= 60;
    const nl = 1 - l; // flip lightness, keep hue and saturation
    const k = (n: number) => (n + hue / 30) % 12;
    const a = s * Math.min(nl, 1 - nl);
    const f = (n: number) => nl - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    px[i] = Math.round(f(0) * 255); px[i + 1] = Math.round(f(8) * 255); px[i + 2] = Math.round(f(4) * 255);
    const alpha = Math.max(0, Math.min(1, (nl - 0.1) / 0.3)); // near-black becomes transparent
    px[i + 3] = Math.round(px[i + 3] * alpha);
  }
  ctx.putImageData(data, 0, 0);
  return c.toDataURL('image/png');
}

let cache: Promise<string> | null = null;
const load = () => (cache ??= build().catch(() => LOGO_SRC));

export function useLogoSrc(): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { let on = true; load().then((s) => on && setSrc(s)); return () => { on = false; }; }, []);
  return src;
}
