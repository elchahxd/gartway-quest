import { describe, expect, it } from 'vitest';
import { describeCollage } from '../src/graphics/collage-description.ts';

describe('Beschreibung einer Collage', () => {
  const params = { arrangement: 'circle', size: 3, mood: 'kobalt', seed: 7 } as const;

  it('nennt die Items mit Namen und die Gestaltung', () => {
    expect(describeCollage(['Sandstein', 'Fernglas', 'Schale aus Porzellan'], 3, params)).toBe(
      'Item-Collage mit Sandstein, Fernglas und Schale aus Porzellan. Anordnung Kreis, Größe mittel, Stimmung Kobalt.',
    );
    expect(describeCollage(['Sandstein'], 1, { ...params, size: 5 })).toBe(
      'Item-Collage mit Sandstein. Anordnung Kreis, Größe sehr groß, Stimmung Kobalt.',
    );
  });

  it('nennt nur die Zahl, wenn ein Name fehlt, und nur die Items, solange die Gestaltung fehlt', () => {
    expect(describeCollage(['Sandstein'], 2, params)).toBe(
      'Item-Collage mit 2 Items. Anordnung Kreis, Größe mittel, Stimmung Kobalt.',
    );
    expect(describeCollage([], 1)).toBe('Item-Collage mit 1 Item.');
    expect(describeCollage(['Sandstein', 'Fernglas'], 2)).toBe(
      'Item-Collage mit Sandstein und Fernglas.',
    );
  });
});
