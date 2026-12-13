import { describe, expect, it } from 'vitest';
import {
  assemblePackage,
  languageParts,
  unmarkedSorbian,
  validateContent,
  withoutLanguageMarkup,
  type ContentPackage,
} from '../src/content/index.ts';
import { createScalePackageFiles } from './fixtures/scale-package.ts';

/**
 * Sprache von Teilen (WCAG 3.1.2): Wendungen in einer anderen Sprache stehen
 * im Text als `[Dobry dźeń]{lang=hsb}`.
 */

function scalePackage() {
  const { pkg, findings } = assemblePackage(createScalePackageFiles());
  expect(findings).toEqual([]);
  return structuredClone(pkg) as ContentPackage;
}

describe('Sprachauszeichnung im Text', () => {
  it('zerlegt einen Text in deutsche Teile und ausgezeichnete Wendungen', () => {
    expect(
      languageParts('„[Dobry dźeń]{lang=hsb}“ heißt „Guten Tag“, [Budyšin]{lang=hsb} ist Bautzen.'),
    ).toEqual([
      { text: '„' },
      { text: 'Dobry dźeń', lang: 'hsb' },
      { text: '“ heißt „Guten Tag“, ' },
      { text: 'Budyšin', lang: 'hsb' },
      { text: ' ist Bautzen.' },
    ]);
    expect(languageParts('Ohne Auszeichnung.')).toEqual([{ text: 'Ohne Auszeichnung.' }]);
    expect(languageParts('[Hello]{lang=en-GB}')).toEqual([{ text: 'Hello', lang: 'en-GB' }]);
  });

  it('liefert den Text ohne Auszeichnung für Attribute und Vergleiche', () => {
    expect(withoutLanguageMarkup('Danke heißt [Dźakuju so]{lang=hsb}.')).toBe(
      'Danke heißt Dźakuju so.',
    );
  });

  it('findet obersorbische Buchstaben außerhalb einer Auszeichnung, ausgenommene Namen nicht', () => {
    expect(unmarkedSorbian('„Dobry dźeń“ heißt Guten Tag.')).toEqual(['dźeń']);
    expect(unmarkedSorbian('„[Dobry dźeń]{lang=hsb}“ heißt Guten Tag.')).toEqual([]);
    expect(unmarkedSorbian('Der polnische Herzog Bolesław I. schließt Frieden.')).toEqual([]);
    expect(unmarkedSorbian('Die Stadt heißt Budyšin.')).toEqual(['Budyšin']);
  });
});

describe('content:check und Sprache von Teilen', () => {
  it('meldet obersorbische Wörter ohne Auszeichnung', () => {
    const pkg = scalePackage();
    pkg.places[0]!.intro.standard = 'Auf Obersorbisch heißt die Stadt Budyšin.';
    pkg.places[0]!.stations[0]!.minigames[0]!.explanation.plain = '„Dobry dźeń“ heißt Guten Tag.';
    const findings = validateContent(pkg);
    expect(findings).toContainEqual(
      expect.objectContaining({
        path: 'places[0].intro.standard',
        message: expect.stringContaining('Budyšin'),
      }),
    );
    expect(findings).toContainEqual(
      expect.objectContaining({
        path: 'places[0].stations[0].minigames[0].explanation.plain',
        message: expect.stringContaining('dźeń'),
      }),
    );
  });

  it('nimmt ausgezeichnete Wendungen an und meldet unvollständige Auszeichnung', () => {
    const pkg = scalePackage();
    pkg.places[0]!.intro.standard = 'Auf Obersorbisch heißt die Stadt [Budyšin]{lang=hsb}.';
    expect(validateContent(pkg)).toEqual([]);
    pkg.places[0]!.intro.plain = 'Die Stadt heißt [Budyšin].';
    pkg.places[0]!.stations[0]!.intro.standard = 'Hier [heißt]{lang=Obersorbisch} es so.';
    const paths = validateContent(pkg).map((finding) => finding.path);
    expect(paths).toContain('places[0].intro.plain');
    expect(paths).toContain('places[0].stations[0].intro.standard');
  });

  it('erlaubt die Auszeichnung nur in Texten, die die App mit Sprache zeigt', () => {
    const pkg = scalePackage();
    // Titel erscheinen auch in Namen von Schaltflächen und im Lehrkräftebereich
    pkg.places[0]!.stations[0]!.minigames[0]!.title.standard = 'Gruß aus [Budyšin]{lang=hsb}';
    pkg.items[0]!.description.standard = 'Ein Schild mit [Budyšin]{lang=hsb}.';
    const findings = validateContent(pkg);
    expect(findings.map((finding) => finding.path)).toEqual([
      'places[0].stations[0].minigames[0].title.standard',
    ]);
  });

  it('wertet die Sprache einer Spalte beim Zuordnen als Auszeichnung', () => {
    const pkg = scalePackage();
    const matching = pkg.places
      .flatMap((p) => p.stations.flatMap((s) => s.minigames))
      .find((game) => game.format === 'matching')!;
    if (matching.format !== 'matching') throw new Error('kein Zuordnen');
    matching.right[0]!.label = { standard: 'Dźakuju so', plain: 'Dźakuju so' };
    expect(
      validateContent(pkg)
        .map((finding) => finding.message)
        .join(' '),
    ).toContain('Dźakuju');
    matching.rightLanguage = 'hsb';
    expect(validateContent(pkg)).toEqual([]);
  });
});
