// Erzeugt die Startbilder für iPad, die iPadOS beim Öffnen der installierten App
// zeigt, bis die erste Ansicht steht. Motiv aus apps/web/public/icon.svg auf drei
// Papierebenen, hoch und quer für jede Bildschirmgröße.
// Aufruf: pnpm exec tsx tools/icons/startbild.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const publicDir = fileURLToPath(new URL('../../apps/web/public/', import.meta.url));
const icon = readFileSync(`${publicDir}icon.svg`, 'utf8').replace(/^<svg[^>]*>|<\/svg>\s*$/g, '');

/** Bildschirme in CSS-Pixeln (hochkant), alle mit doppelter Pixeldichte */
export const IPADS = [
  { width: 744, height: 1133 }, // iPad mini
  { width: 810, height: 1080 }, // iPad 10,2 Zoll
  { width: 820, height: 1180 }, // iPad Air 10,9 Zoll, iPad 10,9 Zoll
  { width: 834, height: 1112 }, // iPad Air 10,5 Zoll
  { width: 834, height: 1194 }, // iPad Pro 11 Zoll
  { width: 834, height: 1210 }, // iPad Pro 11 Zoll, M4
  { width: 1024, height: 1366 }, // iPad Pro 12,9 Zoll
  { width: 1032, height: 1376 }, // iPad Pro 13 Zoll, M4
] as const;

/** Himmel, Sandsteinhügel und Elbe als drei Ebenen, Licht von links oben */
function scene(width: number, height: number): string {
  const short = Math.min(width, height);
  const size = short * 0.34;
  const x = (width - size) / 2;
  const y = height * 0.42 - size / 2;
  const hill = height * 0.74;
  const pad = size * 0.06;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">` +
    `<rect width="${width}" height="${height}" fill="#dbe8f2"/>` +
    `<path d="M0 ${hill} C ${width * 0.3} ${hill - height * 0.06} ${width * 0.6} ${hill + height * 0.03} ${width} ${hill - height * 0.04} V ${height} H 0 Z" fill="#e4cfa6"/>` +
    `<path d="M0 ${hill + height * 0.08} C ${width * 0.35} ${hill + height * 0.02} ${width * 0.7} ${hill + height * 0.12} ${width} ${hill + height * 0.06}" fill="none" stroke="#2fa3b5" stroke-width="${short * 0.05}" stroke-linecap="round"/>` +
    `<path d="M0 ${height * 0.9} C ${width * 0.4} ${height * 0.86} ${width * 0.7} ${height * 0.94} ${width} ${height * 0.89} V ${height} H 0 Z" fill="#2f7d5b"/>` +
    // Papierkarte mit Schatten nach rechts unten, darauf das Symbol
    `<rect x="${x - pad + size * 0.04}" y="${y - pad + size * 0.05}" width="${size + 2 * pad}" height="${size + 2 * pad}" rx="${size * 0.26}" fill="#0f1f3d" opacity=".16"/>` +
    `<rect x="${x - pad}" y="${y - pad}" width="${size + 2 * pad}" height="${size + 2 * pad}" rx="${size * 0.26}" fill="#fbfaf6"/>` +
    `<g transform="translate(${x} ${y}) scale(${size / 512})">${icon}</g>` +
    `</svg>`
  );
}

mkdirSync(`${publicDir}startbild`, { recursive: true });
for (const { width, height } of IPADS) {
  for (const [w, h] of [
    [width, height],
    [height, width],
  ] as const) {
    const png = new Resvg(scene(w * 2, h * 2)).render().asPng();
    const name = `startbild/ipad-${w * 2}x${h * 2}.png`;
    writeFileSync(`${publicDir}${name}`, png);
    console.log(`${name} ${Math.round(png.length / 1024)} KB`);
  }
}
