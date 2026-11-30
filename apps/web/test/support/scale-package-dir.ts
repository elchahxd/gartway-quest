import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createScalePackageFiles } from '../../../../packages/shared/test/fixtures/scale-package.ts';

/** Schreibt das Skalierungspaket im Quellformat von `content/` in ein neues Verzeichnis und gibt es zurück. */
export function writeScalePackage(id = 'skalierung') {
  const files = createScalePackageFiles(id);
  const root = join(mkdtempSync(join(tmpdir(), 'gq-skalierung-')), 'content');
  const dir = join(root, id);
  mkdirSync(join(dir, 'places'), { recursive: true });
  writeFileSync(join(dir, 'quest.json'), JSON.stringify(files.quest));
  writeFileSync(join(dir, 'items.json'), JSON.stringify(files.items));
  writeFileSync(join(dir, 'facts.json'), JSON.stringify(files.facts));
  for (const [placeId, place] of Object.entries(files.places)) {
    writeFileSync(join(dir, 'places', `${placeId}.json`), JSON.stringify(place));
  }
  return root;
}
