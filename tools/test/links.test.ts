import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkLinks } from '../checks/links.ts';

/** Legt die Dateien an und gibt sie so zurück, wie `git ls-files` sie nennt: mit `/` */
function repository(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), 'gq-verweise-'));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  return { root, tracked: Object.keys(files) };
}

const nothingIgnored = () => false;

describe('pnpm verweise:check', () => {
  it('findet Ziele in Unterverzeichnissen und eine Ebene höher, mit / auf jedem System', () => {
    const { root, tracked } = repository({
      'README.md':
        'Siehe [Ablauf](docs/ablauf/schritte.md#zweiter-schritt) und `docs/ablauf/schritte.md`.\n',
      'docs/ueberblick.md': '# Überblick\n',
      'docs/ablauf/schritte.md':
        '# Schritte\n\n## Zweiter Schritt\n\nZurück zum [Überblick](../ueberblick.md#überblick) und zur [Startseite](../../README.md).\n',
    });
    expect(checkLinks(root, tracked, nothingIgnored)).toEqual({
      problems: [],
      checked: 4,
      files: 3,
    });
  });

  it('meldet fehlende Dateien, Überschriften und Pfade mit Datei und Zeile', () => {
    const { root, tracked } = repository({
      'README.md': '# Start\n',
      'apps/web/main.ts': '',
      'docs/ablauf/schritte.md':
        '# Schritte\n\n[Fehlt](../fehlt.md), [Anker](../../README.md#gibt-es-nicht), `apps/web/fehlt.ts`\n',
    });
    expect(checkLinks(root, tracked, nothingIgnored).problems).toEqual([
      'docs/ablauf/schritte.md:3: Link auf ../fehlt.md, die Datei fehlt',
      'docs/ablauf/schritte.md:3: Link auf ../../README.md#gibt-es-nicht, die Überschrift fehlt',
      'docs/ablauf/schritte.md:3: Pfad apps/web/fehlt.ts gibt es nicht',
    ]);
  });

  it('fragt Git nach einem ignorierten Verzeichnis mit / am Ende', () => {
    const { root, tracked } = repository({
      'README.md': 'Der Bau liegt in `apps/web/dist/`.\n',
      'apps/web/main.ts': '',
    });
    const asked: string[] = [];
    const ignored = (path: string) => {
      asked.push(path);
      return true;
    };
    expect(checkLinks(root, tracked, ignored).problems).toEqual([]);
    expect(asked).toEqual(['apps/web/dist/']);
  });
  it('findet genannte Testdateien auch in Kurzform und prüft die genannten Testnamen', () => {
    const { root, tracked } = repository({
      'apps/api/test/groups.test.ts': [
        "it('lässt je Gruppe nur ein Gerät zu', () => {});",
        "describe('Klassencode', () => {",
        "  it(`antwortet ${'ohne'} Hinweis`, () => {});",
        '});',
        '',
      ].join('\n'),
      'e2e/estimate.spec.ts': [
        "test('einfache Sprache tauscht die Texte der Aufgabe', async () => {});",
        'for (const look of THEMES) {',
        '  test(`Rand mit 3 : 1, ${look.name}`, async () => {});',
        '}',
        "test.each([[1], [2]])('Wert %s', () => {});",
        '',
      ].join('\n'),
      'apps/web/test/doppelt.test.ts': '',
      'tools/test/doppelt.test.ts': '',
      'docs/tests.md': [
        'Kurz `api/groups.test.ts` „lässt je Gruppe nur ein Gerät zu“ und „lässt je Gruppe …“ und „lässt je Kiste …“.',
        '`e2e/estimate.spec.ts` „einfache Sprache tauscht die Texte der Aufgabe“ und „gibt es nicht“.',
        '`estimate.spec.ts` „Rand mit 3 : 1“, `apps/api/test/groups.test.ts`, „antwortet ohne Hinweis“',
        '`api/fehlt.test.ts` „egal“ und `doppelt.test.ts`, dazu `estimate.spec.ts` „Wert 2“',
        '',
      ].join('\n'),
    });
    expect(checkLinks(root, tracked, nothingIgnored).problems).toEqual([
      'docs/tests.md:1: Test „lässt je Kiste …“ gibt es in apps/api/test/groups.test.ts nicht',
      'docs/tests.md:2: Test „gibt es nicht“ gibt es in e2e/estimate.spec.ts nicht',
      'docs/tests.md:4: Testdatei api/fehlt.test.ts gibt es nicht',
      'docs/tests.md:4: Testdatei doppelt.test.ts ist nicht eindeutig: apps/web/test/doppelt.test.ts, tools/test/doppelt.test.ts',
    ]);
  });
});
