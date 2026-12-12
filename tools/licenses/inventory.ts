import { execFileSync } from 'node:child_process';
import { pnpmCommand } from '../lib/platform.ts';
import type { Kind } from './rules.ts';

export interface Component {
  name: string;
  versions: string[];
  license: string;
  author: string;
  homepage: string;
}

interface Entry {
  name: string;
  versions: string[];
  license: string;
  author?: string;
  homepage?: string;
}

function pnpm(args: string[]): string {
  const [command, commandArgs] = pnpmCommand(args);
  return execFileSync(command, commandArgs, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

/** Eigene Pakete des Workspace gehören nicht zu den Drittkomponenten. */
const OWN = /^(@gartway-quest\/|gartway-quest$)/;

/** Pakete aus pnpm, getrennt nach Laufzeit (--prod) und Werkzeug (--dev), nach Namen sortiert. */
export function readInventory(kind: Kind): Map<string, Component> {
  const output = pnpm([
    'licenses',
    'list',
    '--json',
    '-r',
    kind === 'runtime' ? '--prod' : '--dev',
  ]);
  const data = JSON.parse(output) as Record<string, Entry[]>;
  const result = new Map<string, Component>();
  for (const [license, packages] of Object.entries(data)) {
    for (const pkg of packages) {
      if (OWN.test(pkg.name)) continue;
      result.set(pkg.name, {
        name: pkg.name,
        versions: [...pkg.versions].sort(),
        license,
        author: pkg.author ?? '',
        homepage: pkg.homepage ?? '',
      });
    }
  }
  return new Map([...result].sort(([a], [b]) => a.localeCompare(b, 'en')));
}

/** CycloneDX-SBOM aus pnpm, ohne Zeitstempel und Seriennummer, damit sie nachprüfbar gleich bleibt. */
export function readSbom(kind: Kind): string {
  const output = pnpm([
    'sbom',
    '--sbom-format',
    'cyclonedx',
    '--sbom-type',
    'application',
    '--sbom-supplier',
    'Gartway',
    kind === 'runtime' ? '--prod' : '--dev',
  ]);
  const bom = JSON.parse(output) as {
    serialNumber?: string;
    metadata?: { timestamp?: string };
    components?: { 'bom-ref': string }[];
    dependencies?: { ref: string; dependsOn?: string[] }[];
  };
  delete bom.serialNumber;
  if (bom.metadata) delete bom.metadata.timestamp;
  // pnpm gibt Komponenten in wechselnder Reihenfolge aus.
  const byRef = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  bom.components?.sort((a, b) => byRef(a['bom-ref'], b['bom-ref']));
  bom.dependencies?.sort((a, b) => byRef(a.ref, b.ref));
  for (const dependency of bom.dependencies ?? []) dependency.dependsOn?.sort(byRef);
  return `${JSON.stringify(bom, null, 2)}\n`;
}
