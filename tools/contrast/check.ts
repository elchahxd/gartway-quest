import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { contrast, focusOnGround, readBlocks, resolve, resolveColor } from './contrast.ts';
import { FOCUS_GROUNDS, LINK_PAIRS, PAIRS } from './pairs.ts';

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
const THEMES: Array<{
  name: string;
  time: 'Tag' | 'Abend';
  values: Map<string, string>;
  link: string;
}> = [
  { name: 'Standard', time: 'Tag', values: new Map([...root]), link: '--action' },
  { name: 'Hoher Kontrast', time: 'Tag', values: new Map([...root, ...high]), link: '--action' },
  { name: 'Abend', time: 'Abend', values: new Map([...root, ...evening]), link: '--action-light' },
  {
    name: 'Abend mit hohem Kontrast',
    time: 'Abend',
    values: new Map([...root, ...high, ...evening, ...eveningHigh]),
    link: '--action-light',
  },
];

const ratio = (value: number) => value.toFixed(2).replace('.', ',');

let failures = 0;
let pairs = 0;
let grounds = 0;
for (const theme of THEMES) {
  const values = new Map(theme.values);
  values.set('--link', `var(${theme.link})`);
  for (const pair of [...PAIRS, ...LINK_PAIRS]) {
    if (pair.only && pair.only !== theme.time) continue;
    const front = resolveColor(values, pair.front);
    const back = resolveColor(values, pair.back);
    const value = contrast(front, back);
    pairs++;
    if (value < pair.minimum) {
      failures++;
      console.error(
        `✗ ${theme.name}: ${pair.purpose} ${pair.front} ${front} auf ${pair.back} ${back} = ${value.toFixed(2)} (mindestens ${pair.minimum})`,
      );
    }
  }
  // Das Gelb des Fokus allein gegen jeden Grund, sonst trägt der dunkle Rand
  const focus = resolve(values, '--focus');
  const rim = resolve(values, '--focus-ring');
  const rimOnly: string[] = [];
  for (const { ground, purpose } of FOCUS_GROUNDS) {
    const back = resolve(values, ground);
    const verdict = focusOnGround(focus, rim, back);
    grounds++;
    if (verdict.carriedBy === null) {
      failures++;
      console.error(
        `✗ ${theme.name}: Fokus auf ${purpose} ${ground} ${back}: Gelb ${focus} = ${verdict.alone.toFixed(2)}, Rand ${rim} = ${verdict.rimOnGround.toFixed(2)} (mindestens 3)`,
      );
    } else if (verdict.carriedBy === 'Rand') {
      rimOnly.push(`${ground} ${ratio(verdict.alone)}`);
    }
  }
  if (rimOnly.length > 0) {
    console.log(
      `${theme.name}: Das Gelb des Fokus allein bleibt unter 3 zu 1 auf ${rimOnly.join(', ')}. Dort trägt der dunkle Rand.`,
    );
  }
}

if (failures > 0) {
  console.error(
    `Kontrastprüfung fehlgeschlagen: ${failures} von ${pairs + grounds} Prüfungen zu schwach.`,
  );
  process.exit(1);
}
console.log(
  `Kontrastprüfung bestanden: ${pairs} Paare und der Fokus auf ${grounds} Gründen in ${THEMES.length} Themen.`,
);
