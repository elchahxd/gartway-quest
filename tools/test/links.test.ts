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
});
