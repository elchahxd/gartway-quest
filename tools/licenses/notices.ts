import { lstatSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../lib/platform.ts';

/**
 * Lizenzhinweise der API aus dem ausgelieferten Paketbaum (`pnpm deploy --legacy`).
 * Jedes Paket steht mit seiner Lizenzdatei darin. Bringt ein Paket keine mit, stehen
 * Lizenz und Urheber aus package.json und der Abschnitt zur Lizenz aus der README darin.
 * Für Apache-2.0 und MPL-2.0 folgt dann der volle Wortlaut aus einem anderen Paket des
 * Baums, weil der Text dieser Lizenzen nicht vom Paket abhängt.
 */

type Package = {
  name: string;
  version: string;
  license: string;
  author: string;
  licenseText?: string;
  readmeSection?: string;
};

const LICENSE_FILE = /^(licen[cs]e|copying)(\.|$|-)/i;
const README_FILE = /^readme(\.|$)/i;

/** Lizenzen, deren Wortlaut für jedes Paket gleich ist, mit einem Merkmal des vollen Texts. */
const GENERIC_TEXTS: Record<string, RegExp> = {
  'Apache-2.0': /Apache License\s+Version 2\.0, January 2004/,
  'MPL-2.0': /Mozilla Public License Version 2\.0/,
};

function author(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'name' in value) return String(value.name);
  return '';
}

function license(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'type' in value) return String(value.type);
  return 'nicht angegeben';
}

/** Abschnitt „License“ einer README bis zur nächsten Überschrift gleicher oder höherer Ebene. */
export function readmeLicenseSection(readme: string): string | undefined {
  const lines = readme.split(/\r?\n/);
  const start = lines.findIndex((line) => /^#{1,6}\s*licen[cs]e\b/i.test(line));
  if (start < 0) return undefined;
  const level = /^#+/.exec(lines[start]!)![0].length;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => {
    const heading = /^#+(?=\s)/.exec(line);
    return heading !== null && heading[0].length <= level;
  });
  const section = (end < 0 ? rest : rest.slice(0, end)).join('\n').trim();
  return section || undefined;
}

function readPackage(dir: string): Package {
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as Record<
    string,
    unknown
  >;
  const files = readdirSync(dir).sort();
  const licenseFile = files.find((file) => LICENSE_FILE.test(file));
  const readmeFile = files.find((file) => README_FILE.test(file));
  return {
    name: String(pkg.name),
    version: String(pkg.version),
    license: license(pkg.license),
    author: author(pkg.author),
    licenseText: licenseFile ? readFileSync(join(dir, licenseFile), 'utf8').trim() : undefined,
    readmeSection:
      !licenseFile && readmeFile
        ? readmeLicenseSection(readFileSync(join(dir, readmeFile), 'utf8'))
        : undefined,
  };
}

const realDirectory = (path: string) => lstatSync(path).isDirectory();

/** Alle Pakete im Baum, ohne Verknüpfungen, sortiert nach Name und Version. */
export function collectPackages(nodeModules: string): Package[] {
  const store = join(nodeModules, '.pnpm');
  const roots = existsSync(store)
    ? readdirSync(store)
        .map((entry) => join(store, entry, 'node_modules'))
        .filter((dir) => existsSync(dir))
    : [nodeModules];
  const found = new Map<string, Package>();
  for (const root of roots) {
    for (const entry of readdirSync(root)) {
      if (entry.startsWith('.')) continue;
      const dirs = entry.startsWith('@')
        ? readdirSync(join(root, entry)).map((name) => join(root, entry, name))
        : [join(root, entry)];
      for (const dir of dirs) {
        if (!realDirectory(dir) || !existsSync(join(dir, 'package.json'))) continue;
        const pkg = readPackage(dir);
        found.set(`${pkg.name}@${pkg.version}`, pkg);
      }
    }
  }
  return [...found.values()].sort(
    (a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version),
  );
}

export function noticesMarkdown(packages: Package[]): string {
  const generic = new Map<string, { text: string; from: string }>();
  for (const [id, marker] of Object.entries(GENERIC_TEXTS)) {
    const source = packages.find(
      (pkg) => pkg.license === id && pkg.licenseText && marker.test(pkg.licenseText),
    );
    if (source) generic.set(id, { text: source.licenseText!, from: source.name });
  }
  const sections = packages.map((pkg) => {
    const head = `## ${pkg.name} ${pkg.version} (${pkg.license})`;
    const by = pkg.author ? `Urheber laut package.json: ${pkg.author}\n\n` : '';
    if (pkg.licenseText) return `${head}\n\n${by}${pkg.licenseText}\n`;
    const lines = [head, '', `${by}Das Paket bringt keine Lizenzdatei mit.`];
    if (pkg.readmeSection) lines.push('', 'Aus der README des Pakets:', '', pkg.readmeSection);
    const full = generic.get(pkg.license);
    if (full) lines.push('', `Wortlaut der Lizenz wie im Paket ${full.from}:`, '', full.text);
    return `${lines.join('\n')}\n`;
  });
  return [
    '# Lizenzen der Pakete in der API',
    '',
    'Erzeugt beim Bau des Abbilds aus den ausgelieferten Paketen (`tools/licenses/notices.ts`). Die eigenen Pakete `@gartway-quest/*` stehen unter der EUPL-1.2, Inhalte und Grafiken unter CC BY-SA 4.0, die Texte liegen in `LICENSES/`.',
    '',
    ...sections,
  ].join('\n');
}

if (isMain(import.meta.url)) {
  const [nodeModules, target] = process.argv.slice(2);
  if (!nodeModules || !target) {
    console.error('Aufruf: tsx tools/licenses/notices.ts <node_modules> <Zieldatei>');
    process.exit(2);
  }
  const { writeFileSync } = await import('node:fs');
  const packages = collectPackages(nodeModules).filter(
    (pkg) => !pkg.name.startsWith('@gartway-quest/'),
  );
  writeFileSync(target, noticesMarkdown(packages));
  const without = packages.filter((pkg) => !pkg.licenseText).map((pkg) => pkg.name);
  console.log(
    `Lizenzhinweise für ${packages.length} Pakete geschrieben, ohne eigene Lizenzdatei: ${without.join(', ') || 'keins'}.`,
  );
}
