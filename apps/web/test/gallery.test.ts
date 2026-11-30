import { describe, expect, it } from 'vitest';
import { GAP, fitMosaic } from '../src/views/gallery/mosaic.ts';

describe('Mosaik der Galeriewand', () => {
  const wall = { width: 1810, height: 860 };

  it('passt alle Bilder ohne Scrollen auf die Fläche', () => {
    for (let count = 1; count <= 48; count += 1) {
      const { columns, size } = fitMosaic(count, wall.width, wall.height);
      const rows = Math.ceil(count / columns);
      expect(columns * size + (columns - 1) * GAP).toBeLessThanOrEqual(wall.width);
      expect(rows * size + (rows - 1) * GAP).toBeLessThanOrEqual(wall.height);
    }
  });

  it('wird mit jedem Bild dichter, nie größer', () => {
    let previous = Number.POSITIVE_INFINITY;
    for (let count = 1; count <= 48; count += 1) {
      const { size } = fitMosaic(count, wall.width, wall.height);
      expect(size).toBeLessThanOrEqual(previous);
      previous = size;
    }
  });

  it('wählt bei zwölf Bildern auf einem Bildschirm im Querformat zwei Reihen zu sechs', () => {
    expect(fitMosaic(12, wall.width, wall.height)).toEqual({ columns: 6, size: 281 });
    expect(fitMosaic(3, wall.width, wall.height)).toEqual({ columns: 3, size: 587 });
  });
});
