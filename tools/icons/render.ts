// Erzeugt die Symbole der App aus apps/web/public/icon.svg in allen Größen.
// Aufruf: pnpm exec tsx tools/icons/render.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const publicDir = fileURLToPath(new URL('../../apps/web/public/', import.meta.url));
const svg = readFileSync(`${publicDir}icon.svg`, 'utf8');
const inner = svg.replace(/^<svg[^>]*>|<\/svg>\s*$/g, '');

/**
 * Für maskierbare Symbole liegt das Motiv in der inneren sicheren Zone
 * (80 Prozent), der Rand ist vollflächig im Himmelton gefüllt.
 */
const maskable =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' +
  '<rect width="512" height="512" fill="#dbe8f2"/>' +
  `<g transform="translate(76.8 76.8) scale(0.7)">${inner}</g></svg>`;

for (const [name, source, size] of [
  ['icon-16.png', svg, 16],
  ['icon-32.png', svg, 32],
  ['icon-192.png', svg, 192],
  ['icon-512.png', svg, 512],
  ['apple-touch-icon.png', svg, 180],
  ['icon-maskable-192.png', maskable, 192],
  ['icon-maskable-512.png', maskable, 512],
] as const) {
  const png = new Resvg(source, { fitTo: { mode: 'width', value: size } }).render().asPng();
  writeFileSync(`${publicDir}${name}`, png);
  console.log(`${name} ${size} × ${size}`);
}
