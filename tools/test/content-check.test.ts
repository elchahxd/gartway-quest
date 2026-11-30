import { cpSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createScalePackageFiles } from '../../packages/shared/test/fixtures/scale-package.ts';
import { checkContent } from '../content/check.ts';

const root = join(import.meta.dirname, '..', '..');

/** Kopiert die echten Inhalte samt erzeugter Dateien in ein leeres Verzeichnis. */
function copyOfRealContent() {
  const dir = mkdtempSync(join(tmpdir(), 'gq-inhalte-'));
  cpSync(join(root, 'content'), join(dir, 'content'), { recursive: true });
  mkdirSync(join(dir, 'docs'));
  cpSync(
    join(root, 'docs', 'inhaltsformat.schema.json'),
    join(dir, 'docs', 'inhaltsformat.schema.json'),
  );
  return dir;
}

function writePackage(dir: string, files: ReturnType<typeof createScalePackageFiles>) {
  const pkgDir = join(dir, 'content', 'skalierung');
  mkdirSync(join(pkgDir, 'places'), { recursive: true });
  writeFileSync(join(pkgDir, 'quest.json'), JSON.stringify(files.quest));
  writeFileSync(join(pkgDir, 'items.json'), JSON.stringify(files.items));
  writeFileSync(join(pkgDir, 'facts.json'), JSON.stringify(files.facts));
  for (const [id, place] of Object.entries(files.places)) {
    writeFileSync(join(pkgDir, 'places', `${id}.json`), JSON.stringify(place));
  }
}

describe('pnpm content:check', () => {
  it('ist für die Beispielinhalte grün und die erzeugten Dateien sind aktuell', () => {
    const result = checkContent(root);
    expect(result.findings).toEqual([]);
    expect(result.outdated).toEqual([]);
    expect(result.packages.map((pkg) => pkg.id)).toEqual(['was-ist-saechsisch']);
  });

  it('scheitert, wenn in den Beispielinhalten eine Sprachfassung fehlt', () => {
    const dir = copyOfRealContent();
    const file = join(dir, 'content', 'was-ist-saechsisch', 'places', 'bastei.json');
    const place = JSON.parse(readFileSync(file, 'utf8'));
    delete place.stations[0].minigames[0].prompt.plain;
    writeFileSync(file, JSON.stringify(place));
    const result = checkContent(dir);
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        path: expect.stringContaining('stations.0.minigames.0.prompt.plain'),
      }),
    );
  });

  it('liest das Skalierungspaket aus Dateien und schreibt die Quellenliste', () => {
    const dir = mkdtempSync(join(tmpdir(), 'gq-skalierung-'));
    mkdirSync(join(dir, 'docs'));
    writePackage(dir, createScalePackageFiles());
    const first = checkContent(dir);
    expect(first.findings).toEqual([]);
    expect(first.outdated).toEqual(['content/quellen.md', 'docs/inhaltsformat.schema.json']);
    checkContent(dir, { write: true });
    expect(checkContent(dir).outdated).toEqual([]);
    const sources = readFileSync(join(dir, 'content', 'quellen.md'), 'utf8');
    expect(sources).toContain('#### Aussage `platzhalter-15-fakt`');
  });

  it('meldet eine Ortsdatei, die in der Reihenfolge fehlt', () => {
    const dir = mkdtempSync(join(tmpdir(), 'gq-skalierung-'));
    mkdirSync(join(dir, 'docs'));
    const files = createScalePackageFiles();
    files.quest.placeOrder = files.quest.placeOrder.slice(1);
    writePackage(dir, files);
    expect(checkContent(dir).findings).toContainEqual({
      path: 'content/skalierung: places/platzhalter-1.json',
      message: 'Ort fehlt in placeOrder.',
    });
  });
});
