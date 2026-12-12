import { describe, expect, it } from 'vitest';
import { item, place, puzzleGame } from '../src/content/schema.ts';
import itemsJson from '../../../content/was-ist-saechsisch/items.json' with { type: 'json' };
import basteiJson from '../../../content/was-ist-saechsisch/places/bastei.json' with { type: 'json' };
import bautzenJson from '../../../content/was-ist-saechsisch/places/bautzen.json' with { type: 'json' };
import freibergJson from '../../../content/was-ist-saechsisch/places/freiberg.json' with { type: 'json' };

/**
 * Bildbeschreibungen und Hinweise der Beispielquest, die ohne Bild verständlich
 * und richtig sein müssen.
 */
const puzzles = [basteiJson, bautzenJson, freibergJson]
  .map((json) => place.parse(json))
  .flatMap((p) => p.stations.flatMap((s) => s.minigames))
  .filter((game) => game.format === 'puzzle')
  .map((game) => puzzleGame.parse(game));

describe('Bildbeschreibungen der Beispielquest', () => {
  it('Puzzleteile beginnen nicht mit ihrem Platz im fertigen Bild', () => {
    expect(puzzles).toHaveLength(3);
    for (const game of puzzles) {
      for (const piece of game.pieces) {
        expect(piece.standard).not.toMatch(/^(oben|unten)\b/i);
        expect(piece.plain).not.toMatch(/^(oben|unten)\b/i);
      }
    }
  });

  it('der starke Hinweis zum Osterei beschreibt das rote Band, wie es gezeichnet ist', () => {
    const egg = puzzles.find((game) => game.id === 'bautzen-puzzle')!;
    const hint = egg.hints.find((entry) => entry.level === 'strong_hint')!;
    // Das Band liegt oben in den breiten unteren Teilen und trägt keine Punkte
    for (const text of [hint.text.standard, hint.text.plain]) {
      expect(text).toContain('rote Band');
      expect(text).toContain('breiten Teile');
      expect(text).not.toMatch(/Punkt/);
    }
  });

  it('das Straßenschild nennt die Schrift auch in einfacher Sprache', () => {
    const sign = itemsJson.items
      .map((entry) => item.parse(entry))
      .find((entry) => entry.id === 'bautzen-strassenschild')!;
    expect(sign.image.alt.standard).toContain('Schrift');
    expect(sign.image.alt.plain).toContain('Schrift');
  });
});
