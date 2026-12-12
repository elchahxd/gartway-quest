import { describe, expect, it } from 'vitest';
import {
  allMinigames,
  assemblePackage,
  contentPackage,
  validateContent,
  type ContentPackage,
} from '../src/content/index.ts';
import { createScalePackageFiles } from './fixtures/scale-package.ts';

function scalePackage() {
  const { pkg, findings } = assemblePackage(createScalePackageFiles());
  expect(findings).toEqual([]);
  return pkg as ContentPackage;
}

describe('Inhaltsformat', () => {
  it('nimmt das Skalierungspaket mit 15 Orten und 75 Aufgaben an', () => {
    const pkg = scalePackage();
    expect(validateContent(pkg)).toEqual([]);
    const parsed = contentPackage.parse(pkg);
    expect(parsed.places).toHaveLength(15);
    expect(allMinigames(parsed)).toHaveLength(75);
  });

  it('meldet eine fehlende Fassung in einfacher Sprache', () => {
    const pkg = structuredClone(scalePackage()) as unknown as {
      places: Array<{ stations: Array<{ minigames: Array<{ prompt: Record<string, string> }> }> }>;
    };
    delete pkg.places[0]!.stations[0]!.minigames[0]!.prompt.plain;
    const findings = validateContent(pkg);
    expect(findings).toContainEqual(
      expect.objectContaining({ path: 'places.0.stations.0.minigames.0.prompt.plain' }),
    );
  });

  it('meldet einen fehlenden Alternativtext', () => {
    const pkg = structuredClone(scalePackage()) as unknown as {
      items: Array<{ image: { alt?: unknown } }>;
    };
    delete pkg.items[3]!.image.alt;
    expect(validateContent(pkg).some((f) => f.path === 'items.3.image.alt')).toBe(true);
  });

  it('verlangt alle fünf Formate je Ort genau einmal', () => {
    const pkg = structuredClone(scalePackage());
    pkg.places[2]!.stations[1]!.minigames.pop();
    expect(validateContent(pkg)).toContainEqual({
      path: 'places.platzhalter-3',
      message: 'Format Zuordnen kommt 0-mal vor, erwartet genau einmal.',
    });
  });

  it('verlangt zwei verschiedene, vorhandene Quellen je Sachaussage', () => {
    const pkg = structuredClone(scalePackage());
    pkg.facts[0]!.sourceIds = ['platzhalter-quelle-a', 'platzhalter-quelle-a'];
    pkg.facts[1]!.sourceIds = ['platzhalter-quelle-a', 'gibt-es-nicht'];
    const messages = validateContent(pkg).map((f) => `${f.path} ${f.message}`);
    expect(messages).toContain('facts.platzhalter-1-fakt Es braucht zwei verschiedene Quellen.');
    expect(messages).toContain('facts.platzhalter-2-fakt Quelle gibt-es-nicht fehlt.');
  });

  it('verlangt die Kennzeichnung einer Sage im Text', () => {
    const pkg = structuredClone(scalePackage());
    pkg.facts[0]!.kind = 'legend';
    const findings = validateContent(pkg);
    expect(findings.some((f) => f.message.includes('ausdrücklich als Sage'))).toBe(true);
  });

  it('meldet Semikolon und Gedankenstrich in Texten', () => {
    const pkg = structuredClone(scalePackage());
    pkg.places[0]!.intro.standard = 'Hier geht es los; dann weiter.';
    pkg.places[1]!.intro.plain = 'Hier geht es los – dann weiter.';
    const messages = validateContent(pkg).map((f) => f.message);
    expect(messages.some((m) => m.startsWith('Semikolon'))).toBe(true);
    expect(messages.some((m) => m.startsWith('Gedankenstrich'))).toBe(true);
  });

  it('prüft Verweise auf Items und Bildstellen', () => {
    const pkg = structuredClone(scalePackage());
    pkg.places[0]!.stations[0]!.minigames[0]!.itemId = 'unbekannt';
    const findings = validateContent(pkg, { knownSlots: new Set() });
    expect(findings).toContainEqual({
      path: 'places.platzhalter-1.platzhalter-1-estimate',
      message: 'Item unbekannt fehlt in der Itemliste.',
    });
    expect(findings.some((f) => f.message.includes('fehlt im Manifest'))).toBe(true);
  });

  it('weist eine Startanordnung ab, die schon gelöst ist', () => {
    const pkg = structuredClone(scalePackage()) as unknown as {
      places: Array<{ stations: Array<{ minigames: Array<{ startOrder?: unknown }> }> }>;
    };
    pkg.places[0]!.stations[1]!.minigames[0]!.startOrder = [
      'karte-1',
      'karte-2',
      'karte-3',
      'karte-4',
    ];
    expect(validateContent(pkg).some((f) => f.message.includes('nicht schon die Lösung'))).toBe(
      true,
    );
  });

  it('meldet Puzzleteile, deren Beschreibung die Lage im Bild nennt oder doppelt ist', () => {
    const pkg = structuredClone(scalePackage());
    const { place, game } = allMinigames(pkg).find((entry) => entry.game.format === 'puzzle')!;
    if (game.format !== 'puzzle') throw new Error('Das Paket hat kein Puzzle.');
    game.pieces[0] = { standard: 'Oben links, Teil 1.', plain: 'Teil 1 in der Mitte.' };
    game.pieces[2] = { ...game.pieces[1]! };
    const path = `places.${place.id}.${game.id}.pieces`;
    const findings = validateContent(pkg);
    expect(findings).toContainEqual({
      path: `${path}.0.standard`,
      message: 'Die Beschreibung nennt eine Lage im Bild: „Oben links, Teil 1.“',
    });
    expect(findings).toContainEqual({
      path: `${path}.0.plain`,
      message: 'Die Beschreibung nennt eine Lage im Bild: „Teil 1 in der Mitte.“',
    });
    expect(findings).toContainEqual({
      path: `${path}.standard`,
      message: `Zwei Teile haben dieselbe Beschreibung: „${game.pieces[1]!.standard}“`,
    });
    expect(findings).toContainEqual({
      path: `${path}.plain`,
      message: `Zwei Teile haben dieselbe Beschreibung: „${game.pieces[1]!.plain}“`,
    });
  });
});
