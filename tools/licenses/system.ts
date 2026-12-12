/**
 * Liste der Drittkomponenten und Stücklisten beschreiben die Abhängigkeiten so, wie
 * pnpm sie unter Linux auf x64 mit glibc installiert, dem System der Abbilder.
 * Für einige Pakete installiert pnpm je System eine eigene Fassung mit Binärdatei,
 * etwa für esbuild, Rollup, Lightning CSS und resvg, unter Windows andere als unter
 * Linux. Diese Pakete tragen im Lockfile `os`, `cpu` oder `libc`.
 */

/** Wahr unter Linux auf x64 mit glibc, wo Liste und Stücklisten entstehen */
export function describesThisSystem(): boolean {
  const report = process.report.getReport() as { header?: { glibcVersionRuntime?: string } };
  return (
    process.platform === 'linux' &&
    process.arch === 'x64' &&
    Boolean(report.header?.glibcVersionRuntime)
  );
}

/** Namen der Pakete, die pnpm nur für bestimmte Systeme installiert */
export function platformPackages(lockfile: string): Set<string> {
  const names = new Set<string>();
  const entries = /^ {2}'?((?:@[^/\s']+\/)?[^@\s']+)@[^\s']+'?:\n((?: {4}.*\n)+)/gm;
  for (const [, name, body] of lockfile.matchAll(entries)) {
    if (/^ {4}(os|cpu|libc):/m.test(body!)) names.add(name!);
  }
  return names;
}

/** THIRD_PARTY_LICENSES.md ohne die Zeilen dieser Pakete und ohne Zahl in den Überschriften */
export function comparableMarkdown(text: string, skip: ReadonlySet<string>): string {
  return text
    .split('\n')
    .filter((line) => !skip.has(/^\| (.+?) \|/.exec(line)?.[1] ?? ''))
    .map((line) => line.replace(/^(## .+ )\(\d+ Pakete\)$/, '$1(Pakete)'))
    .join('\n');
}

function packageName(ref: string): string {
  const purl = decodeURIComponent(ref.replace(/^pkg:npm\//, '')).replace(/[?#].*$/, '');
  const at = purl.lastIndexOf('@');
  return at > 0 ? purl.slice(0, at) : purl;
}

interface Bom {
  components?: Array<{ 'bom-ref': string }>;
  dependencies?: Array<{ ref: string; dependsOn?: string[] }>;
}

/** Stückliste ohne diese Pakete und ohne Abhängigkeiten auf sie */
export function comparableSbom(text: string, skip: ReadonlySet<string>): string {
  const bom = JSON.parse(text) as Bom;
  const bound = (ref: string) => skip.has(packageName(ref));
  bom.components = bom.components?.filter((component) => !bound(component['bom-ref']));
  bom.dependencies = bom.dependencies
    ?.filter((dependency) => !bound(dependency.ref))
    .map((dependency) => ({
      ...dependency,
      dependsOn: dependency.dependsOn?.filter((ref) => !bound(ref)),
    }));
  return JSON.stringify(bom, null, 2);
}
