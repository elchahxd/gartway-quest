import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { z } from 'zod';
import {
  contentPackage,
  validateContent,
  type ContentPackage,
  type Finding,
} from '@gartway-quest/shared/content';
import { isMain, toPosix } from '../lib/platform.ts';
import { loadPackageDirectory, packageDirectories } from './load.ts';
import { renderSourcesMarkdown } from './sources-md.ts';

/**
 * Prüft alle Inhaltspakete unter `content/`: Schema, Vollständigkeit
 * (beide Sprachfassungen, Alternativtexte, alle fünf Formate je Ort),
 * Verweise und Quellenliste. Mit `--write` werden die erzeugten Dateien
 * `content/quellen.md` und `docs/inhaltsformat.schema.json` neu geschrieben.
 */
export interface CheckResult {
  findings: Finding[];
  packages: ContentPackage[];
  outdated: string[];
}

export function renderJsonSchema(): string {
  const schema = z.toJSONSchema(contentPackage, { target: 'draft-2020-12', io: 'input' });
  return `${JSON.stringify({ title: 'Inhaltsformat Gartway Quest', ...schema }, null, 2)}\n`;
}

export function checkContent(
  root: string,
  options: { write?: boolean; knownSlots?: ReadonlySet<string> } = {},
): CheckResult {
  const contentRoot = join(root, 'content');
  const findings: Finding[] = [];
  const packages: ContentPackage[] = [];
  for (const dir of packageDirectories(contentRoot)) {
    const name = toPosix(relative(root, dir));
    const loaded = loadPackageDirectory(dir);
    const found =
      loaded.pkg === undefined
        ? loaded.findings
        : [...loaded.findings, ...validateContent(loaded.pkg, options)];
    findings.push(...found.map((f) => ({ path: `${name}: ${f.path}`, message: f.message })));
    if (found.length === 0) packages.push(contentPackage.parse(loaded.pkg));
  }
  if (packages.length === 0 && findings.length === 0) {
    findings.push({ path: 'content', message: 'Kein Inhaltspaket gefunden.' });
  }

  const outdated: string[] = [];
  const generated = [
    { path: join(contentRoot, 'quellen.md'), content: renderSourcesMarkdown(packages) },
    { path: join(root, 'docs', 'inhaltsformat.schema.json'), content: renderJsonSchema() },
  ];
  if (findings.length === 0) {
    for (const file of generated) {
      const current = existsSync(file.path) ? readFileSync(file.path, 'utf8') : '';
      if (current === file.content) continue;
      if (options.write) writeFileSync(file.path, file.content);
      else outdated.push(toPosix(relative(root, file.path)));
    }
  }
  return { findings, packages, outdated };
}

/** Bildstellen aus dem Illustrations-Manifest der Oberfläche */
export function manifestSlots(root: string): ReadonlySet<string> {
  const path = join(root, 'apps', 'web', 'public', 'illustrationen', 'manifest.json');
  const manifest = JSON.parse(readFileSync(path, 'utf8')) as { slots: Record<string, unknown> };
  return new Set(Object.keys(manifest.slots));
}

if (isMain(import.meta.url)) {
  const root = join(import.meta.dirname, '..', '..');
  const write = process.argv.includes('--write');
  const { findings, packages, outdated } = checkContent(root, {
    write,
    knownSlots: manifestSlots(root),
  });
  for (const finding of findings) console.error(`✗ ${finding.path}  ${finding.message}`);
  for (const file of outdated)
    console.error(`✗ ${file} ist veraltet. Neu erzeugen mit pnpm content:check --write.`);
  if (findings.length > 0 || outdated.length > 0) {
    console.error(
      `Inhaltsprüfung fehlgeschlagen: ${findings.length} Befunde, ${outdated.length} veraltete Dateien.`,
    );
    process.exit(1);
  }
  const games = packages.reduce(
    (sum, pkg) =>
      sum +
      pkg.places.reduce((n, p) => n + p.stations.reduce((m, s) => m + s.minigames.length, 0), 0),
    0,
  );
  const facts = packages.reduce((sum, pkg) => sum + pkg.facts.length, 0);
  console.log(
    `Inhaltsprüfung bestanden: ${packages.length} Paket(e), ${games} Minigames, ${facts} Sachaussagen mit je zwei Quellen.`,
  );
}
