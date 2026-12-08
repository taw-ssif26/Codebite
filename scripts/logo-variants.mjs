// Regenerates the cropped logo assets in /public from public/codezy-logo.svg.
//
//   node scripts/logo-variants.mjs
//
// codezy-logo.svg is a 2160x2160 canvas holding a 1.74:1 lockup, so as a horizontal logo it wastes
// ~43% of its height on empty padding and reads much smaller than its CSS size. These variants
// reuse the same paths with a tighter viewBox:
//   codezy-lockup.svg  - the full mark + wordmark, trimmed
//   codezy-mark.svg    - the tree on its own, cropped square (used inside the hero headline)
//
// The viewBoxes are measured from the artwork; if public/codezy-logo.svg is replaced with the
// official logo, re-measure them (or rerun the measuring step noted in REPO_MAP.md).
import { readFileSync, writeFileSync } from 'node:fs';

const SRC = new URL('../public/codezy-logo.svg', import.meta.url);
const svg = readFileSync(SRC, 'utf8');
const paths = svg.match(/<path[^>]*?\/>/gs) ?? [];

const variants = [
  { file: 'codezy-lockup.svg', viewBox: '68 480 2024 1198', label: 'full lockup, trimmed' },
  { file: 'codezy-mark.svg', viewBox: '692 474 807 807', label: 'tree mark, square crop' },
];

for (const { file, viewBox, label } of variants) {
  const [x, y, w, h] = viewBox.split(' ').map(Number);
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}">`,
    `<!-- Codezy CodeBite 1.0 - ${label}, cropped from public/codezy-logo.svg by scripts/logo-variants.mjs. -->`,
    ...paths,
    '</svg>',
    '',
  ].join('\n');
  writeFileSync(new URL(`../public/${file}`, import.meta.url), out);
  console.log(`wrote public/${file}  viewBox="${viewBox}"`);
}
