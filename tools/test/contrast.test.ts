import { describe, expect, it } from 'vitest';
import { contrast, readBlocks, resolve } from '../contrast/contrast.ts';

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
});
