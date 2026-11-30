import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { contrast, readBlocks, resolve } from './contrast.ts';
import { LINK_PAIRS, PAIRS } from './pairs.ts';

const file = join(import.meta.dirname, '..', '..', 'apps', 'web', 'src', 'design', 'tokens.css');
const blocks = readBlocks(readFileSync(file, 'utf8'));

function block(selector: string): Map<string, string> {
  const found = blocks.get(selector);
  if (!found) throw new Error(`Block fehlt in tokens.css: ${selector}`);
  return found;
}

const root = block(':root');
const high = block("[data-contrast='high']");
const evening = block("[data-theme='evening']");
const eveningHigh = block("[data-theme='evening'][data-contrast='high']");

/** Reihenfolge wie in der Kaskade: spätere Blöcke überschreiben frühere. */
const THEMES: Array<{ name: string; values: Map<string, string>; link: string }> = [
  { name: 'Standard', values: new Map([...root]), link: '--action' },
  { name: 'Hoher Kontrast', values: new Map([...root, ...high]), link: '--action' },
  { name: 'Abend', values: new Map([...root, ...evening]), link: '--action-light' },
  {
    name: 'Abend mit hohem Kontrast',
    values: new Map([...root, ...high, ...evening, ...eveningHigh]),
    link: '--action-light',
  },
];

let failures = 0;
let checked = 0;
for (const theme of THEMES) {
  const values = new Map(theme.values);
  values.set('--link', `var(${theme.link})`);
  for (const pair of [...PAIRS, ...LINK_PAIRS]) {
    const names = Array.isArray(pair.front) ? pair.front : [pair.front];
    const back = resolve(values, pair.back);
    const best = names
      .map((name) => ({ name, colour: resolve(values, name) }))
      .map((entry) => ({ ...entry, ratio: contrast(entry.colour, back) }))
      .sort((x, y) => y.ratio - x.ratio)[0]!;
    checked++;
    if (best.ratio < pair.minimum) {
      failures++;
      console.error(
        `✗ ${theme.name}: ${pair.purpose} ${best.name} ${best.colour} auf ${pair.back} ${back} = ${best.ratio.toFixed(2)} (mindestens ${pair.minimum})`,
      );
    }
  }
}

if (failures > 0) {
  console.error(`Kontrastprüfung fehlgeschlagen: ${failures} von ${checked} Paaren zu schwach.`);
  process.exit(1);
}
console.log(`Kontrastprüfung bestanden: ${checked} Paare in ${THEMES.length} Themen.`);
