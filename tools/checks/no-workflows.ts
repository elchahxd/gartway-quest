import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../lib/platform.ts';

/**
 * Scheitert, sobald eine Datei entsteht, die Actions, Pages-Builds oder
 * Dependabot-Läufe auslösen würde. Alle Prüfungen laufen lokal.
 */
export function findTriggers(root: string): string[] {
  const found: string[] = [];
  const github = join(root, '.github');
  if (!existsSync(github)) return found;
  if (existsSync(join(github, 'workflows'))) found.push('.github/workflows');
  for (const name of readdirSync(github)) {
    if (/^dependabot\.ya?ml$/i.test(name)) found.push(`.github/${name}`);
  }
  return found;
}

if (isMain(import.meta.url)) {
  const found = findTriggers(process.cwd());
  if (found.length > 0) {
    console.error(
      `Nicht erlaubt: ${found.join(', ')}. Dieses Repository nutzt keine GitHub Actions.`,
    );
    process.exit(1);
  }
  console.log('Keine Dateien für GitHub Actions oder Dependabot vorhanden.');
}
