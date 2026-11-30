import { describe, expect, it } from 'vitest';
import { visibleWindow } from '../src/design/PaperLayers.tsx';

const BOX = '0 0 1200 260';
const parse = (window: string) => {
  const [x = NaN, y = NaN, width = NaN, height = NaN] = window.split(' ').map(Number);
  return [x, y, width, height] as const;
};

describe('Ausschnitt der Kopfbilder', () => {
  it('schneidet auf breiten Flächen unten ab, die Spitze bleibt sichtbar', () => {
    // 1920 × 240 px zeigt 150 Einheiten Höhe. Unten verankert begänne der Ausschnitt bei 110.
    const [x, y, width, height] = parse(visibleWindow(BOX, 1920, 240, 30));
    expect([x, width, height]).toEqual([0, 1200, 150]);
    expect(y).toBe(22);
  });

  it('bleibt unten verankert, wenn die Zeichnung erst weiter unten beginnt', () => {
    const [, y] = parse(visibleWindow(BOX, 1920, 240, 170));
    expect(y).toBe(110);
  });

  it('zeigt auf schmalen Flächen die ganze Höhe und schneidet seitlich gleichmäßig ab', () => {
    const [x, y, width, height] = parse(visibleWindow(BOX, 360, 88, 30));
    expect([y, height]).toEqual([0, 260]);
    expect(x).toBeCloseTo((1200 - width) / 2, 1);
    expect(width / height).toBeCloseTo(360 / 88, 2);
  });

  it('ohne bekannte Oberkante wie bisher unten verankert', () => {
    const [, y] = parse(visibleWindow(BOX, 1920, 240, undefined));
    expect(y).toBe(110);
  });
});
