import { describe, expect, it } from 'vitest';
import { contrast, focusOnGround, readBlocks, resolve } from '../contrast/contrast.ts';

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
