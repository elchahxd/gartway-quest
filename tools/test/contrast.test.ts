import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  contrast,
  focusOnGround,
  readBlocks,
  resolve,
  resolveColor,
} from '../contrast/contrast.ts';
import { LINK_PAIRS, PAIRS } from '../contrast/pairs.ts';

const WEB = join(import.meta.dirname, '..', '..', 'apps', 'web', 'src');

/** Alle Stylesheets der App */
function stylesheets(dir = WEB): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? stylesheets(join(dir, entry.name))
      : entry.name.endsWith('.css')
        ? [join(dir, entry.name)]
        : [],
  );
}

/** Werte, die keine eigene Fläche zeichnen oder vom System kommen */
const NO_GROUND = /^(transparent|none|inherit|currentcolor)$/i;
const SYSTEM =
  /^(Canvas|CanvasText|LinkText|VisitedText|ActiveText|ButtonFace|ButtonText|ButtonBorder|Field|FieldText|Highlight|HighlightText|SelectedItem|SelectedItemText|Mark|MarkText|GrayText|AccentColor|AccentColorText)$/;

/** `var(--x)` wird zu `--x`, alles andere ohne doppelte Leerzeichen */
const token = (value: string) => {
  const plain = value
    .replace(/\s+/g, ' ')
    .replace(/\s*!important$/, '')
    .trim();
  return /^var\((--[\w-]+)\)$/.exec(plain)?.[1] ?? plain;
};

describe('Kontrastberechnung', () => {
  it('ergibt 21 zu 1 für Schwarz auf Weiß', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
  });
  it('ist symmetrisch und kennt die Kurzform', () => {
    expect(contrast('#fff', '#1d4aa8')).toBeCloseTo(contrast('#1d4aa8', '#ffffff'), 10);
  });
  it('liest Blöcke ohne Kommentare und löst Verweise auf', () => {
    const blocks = readBlocks(
      ":root { /* Grund */ --a: #112233; --b: var(--a); }\n[data-x='y'] { --a: #ffffff; }",
    );
    const root = blocks.get(':root')!;
    expect(resolve(root, '--b')).toBe('#112233');
    expect(blocks.get("[data-x='y']")?.get('--a')).toBe('#ffffff');
  });
  it('mischt Farben wie color-mix in srgb', () => {
    const values = new Map([
      ['--a', '#000000'],
      ['--b', '#ffffff'],
      ['--c', 'color-mix(in srgb, var(--a) 20%, var(--b))'],
    ]);
    expect(resolveColor(values, 'color-mix(in srgb, var(--a) 20%, var(--b))')).toBe('#cccccc');
    expect(resolveColor(values, 'var(--c)')).toBe('#cccccc');
    expect(resolveColor(values, '--b')).toBe('#ffffff');
  });
});

describe('Fokusanzeige auf einem Grund', () => {
  const gelb = '#f4be38';
  const rand = '#0b1328';
  it('lässt das Gelb allein tragen, wo es 3 zu 1 erreicht', () => {
    expect(focusOnGround(gelb, rand, '#101b36')).toMatchObject({ carriedBy: 'Gelb' });
  });
  it('braucht auf hellem Grund den dunklen Rand, das Gelb allein bleibt darunter', () => {
    const verdict = focusOnGround(gelb, rand, '#f8fafd');
    expect(verdict.alone).toBeLessThan(3);
    expect(verdict.rimOnGround).toBeGreaterThanOrEqual(3);
    expect(verdict.carriedBy).toBe('Rand');
  });
  it('scheitert, wenn weder das Gelb noch der Rand 3 zu 1 zum Grund erreichen', () => {
    expect(focusOnGround(gelb, '#c9dfea', '#f8fafd').carriedBy).toBeNull();
  });
});

describe('Abdeckung der Farbpaare', () => {
  it('jede Regel mit eigener Text- und Grundfarbe steht in der Kontrastprüfung', () => {
    const listed = new Set(
      [...PAIRS, ...LINK_PAIRS].flatMap((pair) => [
        `${pair.front} auf ${pair.back}`,
        `${pair.back} auf ${pair.front}`,
      ]),
    );
    const missing: string[] = [];
    for (const file of stylesheets()) {
      const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const color = /(?:^|[;\s])color:\s*([^;]+)/.exec(body!)?.[1];
        const ground = /(?:^|[;\s])background(?:-color)?:\s*([^;]+)/.exec(body!)?.[1];
        if (!color || !ground) continue;
        const front = token(color);
        const back = token(ground);
        if (NO_GROUND.test(back) || SYSTEM.test(front) || SYSTEM.test(back)) continue;
        const where = `${file.slice(WEB.length + 1).replaceAll('\\', '/')} ${selector!.trim()}`;
        if (/^#[0-9a-f]{3,8}$/i.test(front) && /^#[0-9a-f]{3,8}$/i.test(back)) {
          if (contrast(front, back) < 4.5)
            missing.push(`${where}: ${front} auf ${back} zu schwach`);
          continue;
        }
        if (!listed.has(`${front} auf ${back}`)) missing.push(`${where}: ${front} auf ${back}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
