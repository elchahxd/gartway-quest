import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { pnpmCommand, toPosix } from '../lib/platform.ts';
import { CORE_MODULES, LINE_THRESHOLD } from './core-modules.ts';

/**
 * Erzeugt `docs/tests.md` mit der Zahl der Tests je Ebene und der Abdeckung der
 * Kernmodule. Die Einheitentests zählt ein Lauf von `pnpm test:abdeckung`, die
 * End-to-End-Tests listet Playwright je Engine auf. Mit `--check` scheitert der
 * Aufruf, wenn die Zahlen in der Datei nicht mehr stimmen, und nutzt dafür den
 * letzten Lauf, wenn es ihn gibt. Die Schwelle der Abdeckung prüft
 * `pnpm test:abdeckung` selbst.
 *
 *   pnpm tests:bericht
 *   pnpm tests:bericht --check
 */

const root = process.cwd();
const target = join(root, 'docs/tests.md');
const check = process.argv.includes('--check');
const ENGINES = ['chromium', 'firefox', 'webkit-ipad'] as const;
const ENGINE_NAMES: Record<(typeof ENGINES)[number], string> = {
  chromium: 'Chromium',
  firefox: 'Firefox',
  'webkit-ipad': 'WebKit, iPad quer',
};
const UNIT_PROJECTS = [
  [
    'shared',
    '`packages/shared`: Ereignisse, Formate, Inhaltsformat, Renderer, Indikatoren',
    'packages/shared/',
  ],
  [
    'api',
    '`apps/api` gegen PostgreSQL: Schnittstelle, Löschregeln, Übergabe, Sicherheit',
    'apps/api/',
  ],
  ['web', '`apps/web` mit jsdom: Ablage, Abgleich, Karte, Vorlesen, Skalierung', 'apps/web/'],
  ['tools', '`tools`: Inhaltsprüfung, Kontraste, Lizenzregeln, Lasttest-Skripte', 'tools/'],
] as const;

function pnpm(args: string[], env: Record<string, string> = {}): string {
  const [command, commandArgs] = pnpmCommand(args);
  return execFileSync(command, commandArgs, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, ...env },
  });
}

/**
 * Zahl der Tests je Vitest-Projekt aus dem letzten Lauf von `pnpm test:abdeckung`.
 * `vitest list` zählt mit `it.each` erzeugte Tests nur einmal, der Lauf jeden.
 */
function unitCounts(): Record<string, number> {
  const file = join(root, 'coverage/vitest.json');
  if (!check || !existsSync(file)) pnpm(['test:abdeckung']);
  const run = JSON.parse(readFileSync(file, 'utf8')) as {
    testResults: Array<{ name: string; assertionResults: unknown[] }>;
  };
  const counts: Record<string, number> = {};
  for (const result of run.testResults) {
    const path = toPosix(relative(root, result.name));
    const project =
      UNIT_PROJECTS.find(([, , prefix]) => path.startsWith(prefix))?.[0] ?? 'unbekannt';
    counts[project] = (counts[project] ?? 0) + result.assertionResults.length;
  }
  return counts;
}

interface Suite {
  specs?: Array<{ tests: Array<{ projectName: string }> }>;
  suites?: Suite[];
}

function playwrightCounts(args: string[], env: Record<string, string> = {}) {
  const report = JSON.parse(
    pnpm(['exec', 'playwright', 'test', ...args, '--list', '--reporter=json'], env),
  ) as { suites: Suite[] };
  const counts: Record<string, number> = Object.fromEntries(ENGINES.map((name) => [name, 0]));
  const walk = (suite: Suite) => {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests) counts[test.projectName] = (counts[test.projectName] ?? 0) + 1;
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const suite of report.suites) walk(suite);
  return counts;
}

/** Tests, die sich in einzelnen Engines oder Läufen selbst überspringen, mit Grund */
function skips(): string[] {
  const lines: string[] = [];
  const visit = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'screenshots') visit(path);
      } else if (entry.name.endsWith('.spec.ts')) {
        const source = readFileSync(path, 'utf8');
        for (const match of source.matchAll(/test\.skip\(([\s\S]*?)\);\n/g)) {
          const reason = [...match[1]!.matchAll(/'([^']+)'/g)].at(-1)?.[1];
          if (reason) lines.push(`- \`${toPosix(relative(root, path))}\`: ${reason}`);
        }
      }
    }
  };
  visit(join(root, 'e2e'));
  return lines.sort();
}

function countsSection(): string {
  const unit = unitCounts();
  const e2e = playwrightCounts([]);
  const demo = playwrightCounts(['-c', 'playwright.container.config.ts']);
  const empty = playwrightCounts(['-c', 'playwright.container.config.ts'], {
    CONTAINER_PHASE: 'leer',
  });
  const unitTotal = UNIT_PROJECTS.reduce((sum, [name]) => sum + (unit[name] ?? 0), 0);
  const row = (label: string, counts: Record<string, number>) =>
    `| ${label} | ${ENGINES.map((name) => counts[name] ?? 0).join(' | ')} |`;
  return [
    '## Zahl der Tests je Ebene',
    '',
    '### Einheiten und Schnittstelle (Vitest)',
    '',
    '| Bereich | Tests |',
    '| --- | ---: |',
    ...UNIT_PROJECTS.map(([name, label]) => `| ${label} | ${unit[name] ?? 0} |`),
    `| Zusammen | ${unitTotal} |`,
    '',
    '### End-to-End (Playwright), je Engine',
    '',
    `| Ebene | ${ENGINES.map((name) => ENGINE_NAMES[name]).join(' | ')} |`,
    `| --- | ${ENGINES.map(() => '---:').join(' | ')} |`,
    row('Gegen API und gebaute Oberfläche (`pnpm test:e2e`)', e2e),
    row('Gegen den Container mit Demo-Daten (`pnpm test:container`)', demo),
    row(
      'Gegen eine leere Instanz ohne Demo: Zugang, Protokolle, Übergabepaket (`pnpm test:container`)',
      empty,
    ),
    '',
    'Gezählt sind die angelegten Tests. Diese überspringen sich selbst, mit dem Grund aus dem Test:',
    '',
    ...skips(),
  ].join('\n');
}

interface Summary {
  [file: string]: { lines: { total: number; covered: number; pct: number } };
}

/** Abdeckung aus demselben Lauf wie die Zahl der Einheitentests */
function coverageSection(): string {
  const summaryFile = join(root, 'coverage/coverage-summary.json');
  const summary = JSON.parse(readFileSync(summaryFile, 'utf8')) as Summary;
  // Schlüssel sind absolute Pfade, je nach System mit `/` oder `\`
  const byFile = new Map(
    Object.entries(summary).map(([file, value]) => [toPosix(relative(root, file)), value]),
  );
  const lines = (file: string) => byFile.get(file)?.lines;
  const percent = (covered: number, total: number) =>
    `${((covered / total) * 100).toFixed(1).replace('.', ',')} %`;
  const rows = Object.entries(CORE_MODULES).map(([module, files]) => {
    const parts = files.map((file) => ({ file, value: lines(file) }));
    const covered = parts.reduce((sum, part) => sum + (part.value?.covered ?? 0), 0);
    const total = parts.reduce((sum, part) => sum + (part.value?.total ?? 0), 0);
    const lowest = Math.min(...parts.map((part) => part.value?.pct ?? 0));
    const names = parts.map((part) => `\`${part.file}\``).join(', ');
    return `| ${module} | ${names} | ${percent(covered, total)} | ${lowest.toFixed(1).replace('.', ',')} % |`;
  });
  return [
    '## Abdeckung der Kernmodule',
    '',
    `\`pnpm test:abdeckung\` misst die Zeilen der Kernmodule mit V8 und scheitert, sobald eine Datei unter ${LINE_THRESHOLD} Prozent liegt. \`pnpm check\` führt diesen Lauf aus. Die Werte unten stammen aus dem Lauf, mit dem diese Datei erzeugt wurde.`,
    '',
    '| Modul | Dateien | Zeilen zusammen | Schwächste Datei |',
    '| --- | --- | ---: | ---: |',
    ...rows,
  ].join('\n');
}

const INTRO = `# Tests

Diese Datei erzeugt \`pnpm tests:bericht\`. \`pnpm check\` prüft, dass die Zahl der Tests hier aktuell ist. Zahlen an anderer Stelle stammen von hier.`;

const LEVELS = `## Was die Ebenen prüfen

| Ebene | Befehl | Was sie belegt |
| --- | --- | --- |
| Statische Prüfungen | \`pnpm check:schnell\` | Lint, strenge Typprüfung, Lizenzen der Abhängigkeiten, REUSE, Kontraste aller festgelegten Farbpaare, Inhaltsprüfung mit zwei Quellen je Sachaussage, keine Actions-Dateien |
| Einheiten und Schnittstelle | \`pnpm test\`, \`pnpm test:abdeckung\` | Formate, Ereignisse und ihre Idempotenz, Renderer bytegleich und gegen festgehaltene Stände, Indikatoren, Löschregeln mit gestellter Uhr, Übergabepaket, Schnittstelle gegen eine echte PostgreSQL-Datenbank |
| End-to-End | \`pnpm test:e2e\` | Alle Ansichten in drei Engines, Tastaturbedienung, axe-core, Offline-Neustart mit Abgleich, Dashboard ohne Neuladen, Galeriewand und Widerruf |
| Container | \`pnpm test:container\` | Start mit \`COMPOSE_PROFILES=demo docker compose up -d\`, Hauptweg in drei Engines, Durchstich, Köder-Test, Sicherung und Rücksicherung, in einer leeren Instanz Ablehnung der Demo-Anmeldung, Fehlereinträge ohne Anfragedaten und Import des Übergabepakets |
| Hauptweg kurz | \`pnpm check:schnell\` | Die mit \`@schnell\` markierten End-to-End-Tests in Chromium |

\`pnpm check:schnell\` läuft nach jedem Arbeitsschritt, \`pnpm check\` mit allen Engines und dem Container vor jeder Veröffentlichung. Beide laufen unter Linux und unter Windows 11, jeweils mit Node.js 26.13, pnpm 12.23, Docker und \`reuse\`, \`pnpm check\` dazu mit \`age\` für den Test der Sicherung. Die Zahl der Tests ist auf beiden Systemen gleich, und \`pnpm tests:bericht\` schreibt diese Datei auf beiden Systemen bytegleich. WebKit läuft außerhalb von Linux als Linux-Fassung in einem Container (\`e2e/webkit-im-container.ts\`).

## Hauptweg

\`e2e/container/hauptweg.spec.ts\` läuft gegen den Container in Chromium, Firefox und WebKit mit dem Profil iPad quer, in WebKit mit Touch-Eingabe. Die Lehrkraft gibt in einer eigenen Kopie alle Orte frei und legt eine Gruppe an. Die Gruppe tritt bei, lädt die Bastei für unterwegs, spielt sie offline mit allen fünf Formaten, schließt die App, öffnet sie ohne Netz wieder und gleicht danach ab, jedes Ereignis genau einmal. Freiberg und Bautzen spielt sie online, dann die finale Quest in Meißen, und reicht ihr Bild ein. Die Lehrkraft sieht Übersicht, Gruppenansicht und Kompetenzraster, ordnet eine Aufgabe ein, druckt den Gruppenbericht und gibt das Bild frei. Galeriewand und Schnittstelle zeigen es, nach dem Widerruf fehlt es überall.

## Was die Tests nicht belegen

- WebKit unter Linux mit dem Profil iPad quer ist kein Test auf iPadOS. Auf echten Geräten ist nur die Bedienung von Hand geprüft, siehe \`docs/erprobung.md\`.
- Ein Lauf ohne axe-Verstoß ist keine Konformität mit WCAG 2.1. Screenreader sind nicht geprüft, siehe \`docs/barrierefreiheit.md\`.
- Der Lasttest lief nur als lokaler Kurzlauf, siehe \`docs/leistung.md\`.`;

function section(text: string, heading: string): string | undefined {
  const start = text.indexOf(heading);
  if (start < 0) return undefined;
  const next = text.indexOf('\n## ', start + heading.length);
  return text.slice(start, next < 0 ? undefined : next).trim();
}

/** Gleiche Form wie `prettier --write`, damit Prüfung und Datei übereinstimmen */
async function pretty(text: string): Promise<string> {
  const options = (await resolveConfig(target)) ?? {};
  return format(text, { ...options, filepath: target });
}

const counts = section(await pretty(countsSection()), '## Zahl der Tests je Ebene')!;
if (check) {
  const current = existsSync(target) ? readFileSync(target, 'utf8') : '';
  if (section(current, '## Zahl der Tests je Ebene') !== counts) {
    console.error('docs/tests.md ist nicht aktuell. Neu erzeugen mit „pnpm tests:bericht“.');
    process.exit(1);
  }
  console.log('Testbericht aktuell: docs/tests.md nennt die Zahl der angelegten Tests.');
} else {
  writeFileSync(target, await pretty([INTRO, counts, coverageSection(), LEVELS].join('\n\n')));
  console.log('docs/tests.md geschrieben.');
}
