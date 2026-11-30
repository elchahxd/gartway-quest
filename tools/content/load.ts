import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { assemblePackage, type Finding } from '@gartway-quest/shared/content';

function readJson(path: string, findings: Finding[]): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    findings.push({ path, message: `Datei nicht lesbar: ${(error as Error).message}` });
    return undefined;
  }
}

/** Liest ein Inhaltspaket aus `content/<paket>/` und setzt es zusammen. */
export function loadPackageDirectory(dir: string): { pkg: unknown; findings: Finding[] } {
  const findings: Finding[] = [];
  const placesDir = join(dir, 'places');
  const places: Record<string, unknown> = {};
  if (existsSync(placesDir)) {
    for (const file of readdirSync(placesDir)
      .filter((name) => name.endsWith('.json'))
      .sort()) {
      places[basename(file, '.json')] = readJson(join(placesDir, file), findings);
    }
  } else {
    findings.push({ path: placesDir, message: 'Verzeichnis places fehlt.' });
  }
  const files = {
    quest: readJson(join(dir, 'quest.json'), findings),
    items: readJson(join(dir, 'items.json'), findings),
    facts: readJson(join(dir, 'facts.json'), findings),
    places,
  };
  if (findings.length > 0) return { pkg: undefined, findings };
  return assemblePackage(files);
}

/** Alle Paketverzeichnisse unter `content/`. */
export function packageDirectories(contentRoot: string): string[] {
  return readdirSync(contentRoot, { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && existsSync(join(contentRoot, entry.name, 'quest.json')),
    )
    .map((entry) => join(contentRoot, entry.name))
    .sort();
}
