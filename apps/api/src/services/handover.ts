import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { eq, inArray } from 'drizzle-orm';
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { z } from 'zod';
import { APP_NAME } from '@gartway-quest/shared';
import { collageInput, collageMetadata, RENDERER_VERSION } from '@gartway-quest/shared/collage';
import { GRAPHICS_VERSIONS, graphicsFor } from '@gartway-quest/shared/graphics';
import type { Database } from '../db/client.ts';
import {
  classSession,
  group,
  imageContribution,
  releaseDecision,
  workspace,
} from '../db/schema.ts';
import { renderPng } from './collage-image.ts';
import { inputOf } from './contributions.ts';
import { metadataOf, releasedContributions } from './public-contributions.ts';
import { RETENTION_WEEKS } from './retention.ts';
import { deletionDate, freeClassCode } from './teacher-area.ts';

/**
 * Übergabepaket: ein ZIP mit allem, was eine andere Stelle braucht, um
 * die Anwendung ohne die bisherige Betreiberin weiterzuführen. Inhalte, eigene
 * Grafiken, öffentliche Konfiguration und freigegebene Bildbeiträge mit
 * Prüfsummen. Gruppen, Ereignisse, Sitzungen, Lehrkräfte und Geheimnisse
 * gehören nicht hinein. Das Format beschreibt docs/uebergabe.md.
 */

export const HANDOVER_FORMAT = 'gartway-quest-uebergabe';
export const HANDOVER_FORMAT_VERSION = 1;
const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Was das Paket ausdrücklich nicht enthält, so auch im Manifest */
export const NOT_INCLUDED = [
  'Gruppen, ihre Namen und Figuren',
  'Ereignisse und Beobachtungen',
  'Einordnungen und Gruppenberichte',
  'Lehrkräfte und ihre Pseudonyme',
  'Sitzungen, Zugangs-Token und Klassencodes',
  'Werkstatt-Rückmeldungen und Entscheidungen',
  'Besucherkopien und die Beispielklasse der Demo',
  'Geheimnisse wie Passwörter, Schlüssel und die Adresse der Datenbank',
] as const;

/**
 * Einstellungen ohne Geheimnis, die das Verhalten einer Instanz bestimmen.
 * `DEMO_LOGIN` gehört nicht dazu: Es folgt dem Profil der Instanz und soll bei
 * einer Übernahme gerade nicht mitwandern.
 */
export const PUBLIC_SETTINGS = [
  'SCHOOL_YEAR_END',
  'VISITOR_COPIES_PER_HOUR',
  'VISITOR_COPIES_MAX',
  'LOG_LEVEL',
] as const;
type PublicSetting = (typeof PUBLIC_SETTINGS)[number];

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const posix = (path: string) => path.split(sep).join('/');

const isoDate = z.iso.datetime({ offset: true });
const fileEntry = z.strictObject({
  pfad: z.string().min(1),
  bytes: z.number().int().min(0),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});
const contributionEntry = z.strictObject({
  id: z.uuid(),
  quest: z.string().min(1),
  freigegebenAm: isoDate,
  loeschenAm: isoDate,
  png: z.string().min(1),
  json: z.string().min(1),
});
export const handoverManifest = z.strictObject({
  format: z.literal(HANDOVER_FORMAT),
  formatVersion: z.literal(HANDOVER_FORMAT_VERSION),
  erstelltAm: isoDate,
  anwendung: z.strictObject({
    name: z.string(),
    version: z.string(),
    datenbankstand: z.string(),
    grafikstaende: z.array(z.number().int()),
    rendererstand: z.number().int(),
  }),
  inhalte: z.array(
    z.strictObject({ quest: z.string(), version: z.string(), verzeichnis: z.string() }),
  ),
  beitraege: z.array(contributionEntry),
  nichtEnthalten: z.array(z.string()),
  dateien: z.array(fileEntry),
});
export type HandoverManifest = z.infer<typeof handoverManifest>;

export interface HandoverSources {
  /** Verzeichnis der Inhaltspakete, wie CONTENT_DIR */
  contentDir: string;
  /** Eigene SVG-Dateien: Pfad im Paket unter grafik/ und Pfad auf der Platte */
  graphics: Array<{ archive: string; path: string }>;
  /** Lizenztexte: Pfad im Paket unter lizenzen/ und Pfad auf der Platte */
  licenses: Array<{ archive: string; path: string }>;
  /** Wert jeder öffentlichen Einstellung, wie die Instanz sie verwendet */
  settings: Record<PublicSetting, string | number | boolean>;
  appVersion: string;
  /** Kennung der jüngsten Migration, etwa 0004_retention */
  databaseState: string;
  schoolYearEnd: string;
}

/**
 * Eigene SVG im Quellstand. Das Abbild der API legt sie unter /app an
 * denselben Pfaden ab (Dockerfile).
 */
export function handoverGraphics(root: string) {
  return [
    { archive: 'illustrationen', path: join(root, 'apps/web/public/illustrationen') },
    { archive: 'icon.svg', path: join(root, 'apps/web/public/icon.svg') },
    { archive: 'karte/sachsen.svg', path: join(root, 'apps/web/src/map/saxony.svg') },
  ];
}

/**
 * Lizenztexte, die das Paket für seine Teile mitliefert. Das Abbild der API legt
 * LICENSES/ unter /app ab (Dockerfile).
 */
export function handoverLicenses(root: string) {
  return [{ archive: 'CC-BY-SA-4.0.txt', path: join(root, 'LICENSES/CC-BY-SA-4.0.txt') }];
}

/** Alle Dateien unter einem Verzeichnis, sortiert, als Pfade relativ dazu */
function filesBelow(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) found.push(posix(relative(root, path)));
    }
  };
  walk(root);
  return found.sort();
}

/** Eigene SVG aus Datei oder Verzeichnis, mit den Pfaden im Paket */
export function graphicsFiles(
  roots: Array<{ archive: string; path: string }>,
): Array<{ archive: string; path: string }> {
  const list: Array<{ archive: string; path: string }> = [];
  for (const root of roots) {
    if (!existsSync(root.path)) throw new Error(`Grafik fehlt: ${root.archive}`);
    if (statSync(root.path).isDirectory()) {
      for (const file of filesBelow(root.path)) {
        list.push({ archive: `${root.archive}/${file}`, path: join(root.path, file) });
      }
    } else {
      list.push(root);
    }
  }
  return list;
}

/** Quests im Inhaltsverzeichnis mit ihrer Version */
function contentPackages(contentDir: string) {
  return readdirSync(contentDir, { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && existsSync(join(contentDir, entry.name, 'quest.json')),
    )
    .map((entry) => {
      const quest = JSON.parse(
        readFileSync(join(contentDir, entry.name, 'quest.json'), 'utf8'),
      ) as {
        id: string;
        version: string;
      };
      return { quest: quest.id, version: quest.version, directory: entry.name };
    })
    .sort((a, b) => a.quest.localeCompare(b.quest));
}

const csvCell = (text: string) => (/[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);
const csv = (rows: string[][]) =>
  `${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;

const LICENSES = `# Lizenzen im Übergabepaket

| Teil | Inhalt | Lizenz |
| --- | --- | --- |
| \`inhalte/\` | Inhaltspakete mit Texten, Aufgaben, Sachaussagen und Quellenangaben | CC BY-SA 4.0 |
| \`grafik/illustrationen/\`, \`grafik/items/\`, \`grafik/icon.svg\` | eigene Zeichnungen | CC BY-SA 4.0 |
| \`grafik/karte/sachsen.svg\` | eigene Gestaltung nach Natural Earth (gemeinfrei) | CC BY-SA 4.0 |
| \`beitraege/\` | Item-Collagen aus den Grafiken, ohne Namen und Gruppenbezeichnungen | CC BY-SA 4.0 |

Namensnennung: Gartway Quest, Chahid El Aaouadi, Gartway.
Lizenztext: \`lizenzen/CC-BY-SA-4.0.txt\`, auf Deutsch unter
https://creativecommons.org/licenses/by-sa/4.0/legalcode.de

Die Software selbst ist nicht Teil des Pakets. Sie steht im Repository unter der
EUPL-1.2. Die Quellen der Sachaussagen stehen in \`inhalte/quellen.md\`.
`;

function readme(manifest: HandoverManifest) {
  const lines = [
    `# Übergabepaket ${APP_NAME}`,
    '',
    `Erstellt am ${manifest.erstelltAm} mit Version ${manifest.anwendung.version}, Datenbankstand ${manifest.anwendung.datenbankstand}.`,
    '',
    '## Inhalt',
    '',
    '- `manifest.json`: Inhaltsverzeichnis mit Größe und SHA-256 jeder Datei',
    '- `SHA256SUMS`: dieselben Prüfsummen zum Prüfen mit `sha256sum -c SHA256SUMS`',
    '- `konfiguration.json`: öffentliche Einstellungen der Instanz, ohne Geheimnisse',
    '- `inhalte/`: die Inhaltspakete im Format aus docs/inhalte-einspielen.md',
    '- `grafik/`: eigene SVG, die Item-Grafiken je Grafikstand',
    '- `beitraege/`: freigegebene Bildbeiträge als PNG und JSON, Übersicht in `beitraege.csv`',
    '- `LIZENZEN.md`: Lizenzen aller Teile, die Lizenztexte in `lizenzen/`',
    '',
    '## Nicht enthalten',
    '',
    ...manifest.nichtEnthalten.map((entry) => `- ${entry}`),
    '',
    '## Einspielen',
    '',
    '```bash',
    'docker compose exec -T api node apps/api/dist/cli.js import:uebergabe - < uebergabe.zip',
    '```',
    '',
    'Jeder Bildbeitrag trägt in `manifest.json` das Datum, an dem er nach den Löschregeln',
    'gelöscht wird (`loeschenAm`). Die neue Instanz löscht ihn an diesem Tag. Das Paket',
    'selbst ist für die Übergabe gedacht und nach dem Import zu löschen.',
    '',
  ];
  return lines.join('\n');
}

export interface HandoverExport {
  zip: Uint8Array;
  manifest: HandoverManifest;
  /** SHA-256 von SHA256SUMS, für den Empfänger auf einem getrennten Weg */
  sumsDigest: string;
}

/** Erzeugt das Übergabepaket aus Datenbank, Inhaltsverzeichnis und Grafiken. */
export async function exportHandover(
  db: Database,
  sources: HandoverSources,
  now = new Date(),
): Promise<HandoverExport> {
  const files = new Map<string, Uint8Array>();
  const add = (path: string, bytes: Uint8Array) => {
    if (files.has(path)) throw new Error(`Doppelter Pfad im Paket: ${path}`);
    files.set(path, bytes);
  };

  // Inhalte im Quellformat, dazu die Quellenübersicht
  const packages = contentPackages(sources.contentDir);
  for (const entry of packages) {
    const dir = join(sources.contentDir, entry.directory);
    for (const file of filesBelow(dir)) {
      add(`inhalte/${entry.directory}/${file}`, readFileSync(join(dir, file)));
    }
  }
  const sourcesList = join(sources.contentDir, 'quellen.md');
  if (existsSync(sourcesList)) add('inhalte/quellen.md', readFileSync(sourcesList));

  // Eigene Grafiken, die Item-Grafiken je Grafikstand aus dem Archiv des Renderers
  for (const entry of graphicsFiles(sources.graphics)) {
    add(`grafik/${entry.archive}`, readFileSync(entry.path));
  }
  for (const version of GRAPHICS_VERSIONS) {
    for (const [id, graphic] of Object.entries(graphicsFor(version) ?? {}).sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      add(
        `grafik/items/stand-${version}/${id}.svg`,
        strToU8(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${graphic.svg}</svg>\n`,
        ),
      );
    }
  }

  // Freigegebene Bildbeiträge von Schulen mit ihrer Löschfrist
  const released = (await releasedContributions(db, undefined, now)).filter(
    (entry) => entry.kind === 'school',
  );
  const sessions = released.length
    ? await db
        .select({ session: classSession, space: workspace })
        .from(classSession)
        .innerJoin(workspace, eq(workspace.id, classSession.workspaceId))
        .where(
          inArray(
            classSession.id,
            released.map((entry) => entry.row.classSessionId),
          ),
        )
    : [];
  const byClass = new Map(sessions.map((entry) => [entry.session.id, entry]));
  const contributions: HandoverManifest['beitraege'] = [];
  const csvRows = [
    [
      'id',
      'quest',
      'inhaltsversion',
      'grafikstand',
      'rendererstand',
      'entstanden',
      'freigegeben',
      'loeschen_am',
      'items',
      'png_sha256',
    ],
  ];
  for (const entry of released) {
    const owner = byClass.get(entry.row.classSessionId)!;
    const deletesAt = deletionDate(owner.session, owner.space, sources.schoolYearEnd)!;
    const png = new Uint8Array(renderPng(inputOf(entry.row)));
    const base = `beitraege/${entry.row.id}`;
    add(`${base}.png`, png);
    add(`${base}.json`, strToU8(`${JSON.stringify(metadataOf(entry), null, 2)}\n`));
    contributions.push({
      id: entry.row.id,
      quest: entry.row.questId,
      freigegebenAm: entry.releasedAt.toISOString(),
      loeschenAm: deletesAt.toISOString(),
      png: `${base}.png`,
      json: `${base}.json`,
    });
    csvRows.push([
      entry.row.id,
      entry.row.questId,
      entry.row.contentVersion,
      String(entry.row.graphicsVersion),
      String(entry.row.rendererVersion),
      entry.row.createdAt.toISOString(),
      entry.releasedAt.toISOString(),
      deletesAt.toISOString(),
      entry.row.itemIds.join(' '),
      sha256(png),
    ]);
  }
  add('beitraege/beitraege.csv', strToU8(csv(csvRows)));

  add(
    'konfiguration.json',
    strToU8(
      `${JSON.stringify(
        {
          hinweis:
            'Öffentliche Einstellungen der Instanz. Sie gelten nur über Umgebungsvariablen, siehe .env.example. Geheimnisse sind nicht enthalten.',
          einstellungen: sources.settings,
        },
        null,
        2,
      )}\n`,
    ),
  );
  add('LIZENZEN.md', strToU8(LICENSES));
  for (const license of sources.licenses) {
    add(`lizenzen/${license.archive}`, readFileSync(license.path));
  }

  const content = [...files.entries()].sort(([a], [b]) => a.localeCompare(b));
  const manifest: HandoverManifest = {
    format: HANDOVER_FORMAT,
    formatVersion: HANDOVER_FORMAT_VERSION,
    erstelltAm: now.toISOString(),
    anwendung: {
      name: APP_NAME,
      version: sources.appVersion,
      datenbankstand: sources.databaseState,
      grafikstaende: [...GRAPHICS_VERSIONS],
      rendererstand: RENDERER_VERSION,
    },
    inhalte: packages.map((entry) => ({
      quest: entry.quest,
      version: entry.version,
      verzeichnis: `inhalte/${entry.directory}`,
    })),
    beitraege: contributions,
    nichtEnthalten: [...NOT_INCLUDED],
    dateien: content.map(([path, bytes]) => ({
      pfad: path,
      bytes: bytes.byteLength,
      sha256: sha256(bytes),
    })),
  };
  const manifestBytes = strToU8(`${JSON.stringify(manifest, null, 2)}\n`);
  const readmeBytes = strToU8(readme(manifest));
  const sums = [
    ...content,
    ['LIESMICH.md', readmeBytes] as const,
    ['manifest.json', manifestBytes] as const,
  ]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, bytes]) => `${sha256(bytes)}  ${path}`)
    .join('\n');

  const sumsBytes = strToU8(`${sums}\n`);
  const zippable: Zippable = {
    'LIESMICH.md': readmeBytes,
    'manifest.json': manifestBytes,
    SHA256SUMS: sumsBytes,
  };
  for (const [path, bytes] of content) {
    zippable[path] = path.endsWith('.png') ? [bytes, { level: 0 }] : bytes;
  }
  return { zip: zipSync(zippable, { mtime: now }), manifest, sumsDigest: sha256(sumsBytes) };
}

export class HandoverError extends Error {}

/**
 * Ein Pfad im Paket ist relativ und mit `/` getrennt. Er enthält weder `.`
 * noch `..`, keinen Backslash, kein Laufwerk und keine Steuerzeichen.
 */
function safeArchivePath(path: string): boolean {
  if (path.includes('\\') || /^[A-Za-z]:/.test(path)) return false;
  if ([...path].some((char) => char.charCodeAt(0) < 0x20 || char.charCodeAt(0) === 0x7f)) {
    return false;
  }
  return path.split('/').every((part) => part !== '' && part !== '.' && part !== '..');
}

/** Verzeichnis eines Inhaltspakets: genau eine Ebene unter `inhalte/` */
const CONTENT_DIRECTORY = /^inhalte\/(?!\.\.?$)[A-Za-z0-9._-]+$/;
/** Die einzige Datei unter `inhalte/`, die zu keinem Inhaltspaket gehört */
const SOURCES_LIST = 'inhalte/quellen.md';

/** Liegt `child` innerhalb von `parent`, nicht darauf und nicht darüber? */
function inside(parent: string, child: string): boolean {
  const path = relative(parent, child);
  return path !== '' && !isAbsolute(path) && path.split(sep)[0] !== '..';
}

/**
 * Entpackt und prüft jede Datei gegen Manifest und SHA256SUMS. Die Prüfsummen
 * schützen vor Beschädigung, nicht vor Veränderung: Wer das Paket ändert,
 * rechnet sie neu. Mit `expectedSumsDigest` wird SHA256SUMS deshalb mit der
 * Prüfsumme verglichen, die der Empfänger getrennt vom Paket bekommen hat.
 */
export function readHandover(
  zip: Uint8Array,
  expectedSumsDigest?: string,
): {
  manifest: HandoverManifest;
  files: Map<string, Uint8Array>;
  sumsDigest: string;
} {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(zip);
  } catch {
    throw new HandoverError('Die Datei ist kein lesbares ZIP-Archiv.');
  }
  const files = new Map(
    Object.entries(entries).filter(([path]) => !path.endsWith('/')) as Array<[string, Uint8Array]>,
  );
  for (const path of files.keys()) {
    if (!safeArchivePath(path)) {
      throw new HandoverError(`Unzulässiger Pfad im Paket: ${JSON.stringify(path)}`);
    }
  }
  const manifestBytes = files.get('manifest.json');
  const sumsBytes = files.get('SHA256SUMS');
  if (!manifestBytes || !sumsBytes) {
    throw new HandoverError('manifest.json oder SHA256SUMS fehlt, das ist kein Übergabepaket.');
  }
  const sumsDigest = sha256(sumsBytes);
  if (expectedSumsDigest !== undefined && expectedSumsDigest.toLowerCase() !== sumsDigest) {
    throw new HandoverError(
      'Die Prüfsumme von SHA256SUMS weicht von der getrennt übermittelten ab. Das Paket wurde verändert oder ist ein anderes. Nichts wurde eingespielt.',
    );
  }
  const parsed = handoverManifest.safeParse(JSON.parse(strFromU8(manifestBytes)));
  if (!parsed.success) {
    throw new HandoverError(
      `manifest.json passt nicht zum Format ${HANDOVER_FORMAT} ${HANDOVER_FORMAT_VERSION}.`,
    );
  }
  const manifest = parsed.data;
  for (const entry of manifest.inhalte) {
    if (!CONTENT_DIRECTORY.test(entry.verzeichnis)) {
      throw new HandoverError(
        `Unzulässiges Verzeichnis eines Inhaltspakets in manifest.json: ${JSON.stringify(entry.verzeichnis)}`,
      );
    }
  }
  const directories = manifest.inhalte.map((entry) => `${entry.verzeichnis}/`);
  for (const path of files.keys()) {
    if (
      path.startsWith('inhalte/') &&
      path !== SOURCES_LIST &&
      !directories.some((prefix) => path.startsWith(prefix))
    ) {
      throw new HandoverError(`Datei gehört zu keinem Inhaltspaket in manifest.json: ${path}`);
    }
  }

  const sums = new Map<string, string>();
  for (const line of strFromU8(sumsBytes).split('\n').filter(Boolean)) {
    const match = /^([0-9a-f]{64}) {2}(.+)$/.exec(line);
    if (!match) throw new HandoverError(`SHA256SUMS hat eine ungültige Zeile: ${line}`);
    sums.set(match[2]!, match[1]!);
  }
  const expected = new Set([...sums.keys(), 'SHA256SUMS']);
  for (const path of files.keys()) {
    if (!expected.has(path)) throw new HandoverError(`Unbekannte Datei im Paket: ${path}`);
  }
  for (const [path, hash] of sums) {
    const bytes = files.get(path);
    if (!bytes) throw new HandoverError(`Datei fehlt im Paket: ${path}`);
    if (sha256(bytes) !== hash) throw new HandoverError(`Prüfsumme stimmt nicht: ${path}`);
  }
  for (const entry of manifest.dateien) {
    if (
      sums.get(entry.pfad) !== entry.sha256 ||
      files.get(entry.pfad)?.byteLength !== entry.bytes
    ) {
      throw new HandoverError(`manifest.json und SHA256SUMS widersprechen sich: ${entry.pfad}`);
    }
  }
  const listed = new Set(manifest.dateien.map((entry) => entry.pfad));
  for (const path of sums.keys()) {
    if (!listed.has(path) && path !== 'manifest.json' && path !== 'LIESMICH.md') {
      throw new HandoverError(`Datei fehlt in manifest.json: ${path}`);
    }
  }
  return { manifest, files, sumsDigest };
}

export type ContentState = 'gleich' | 'abweichend' | 'fehlt';

export interface HandoverImportReport {
  /** SHA-256 von SHA256SUMS, zum Vergleich mit dem getrennt übermittelten Wert */
  sumsDigest: string;
  content: Array<{ quest: string; version: string; state: ContentState; written?: string }>;
  imported: number;
  existing: number;
  expired: number;
  identical: number;
  settings: Array<{ name: string; package: unknown; instance: unknown }>;
}

export interface HandoverImportOptions {
  contentDir: string;
  settings: Record<PublicSetting, string | number | boolean>;
  /** Schreibt die Inhalte des Pakets in dieses Verzeichnis, etwa content/ eines Quellstands */
  writeContentTo?: string;
  /** SHA-256 von SHA256SUMS, getrennt vom Paket übermittelt */
  expectedSumsDigest?: string;
}

/**
 * Legt die Inhalte des Pakets in ein temporäres Verzeichnis neben dem Ziel.
 * Jeder Pfad entsteht mit `resolve` und muss im temporären Verzeichnis liegen.
 * Zurück kommen das Verzeichnis und die Umbenennungen ins Ziel.
 */
function stageContent(
  files: Map<string, Uint8Array>,
  manifest: HandoverManifest,
  writeContentTo: string,
) {
  const root = resolve(writeContentTo);
  mkdirSync(dirname(root), { recursive: true });
  const staging = mkdtempSync(join(dirname(root), `.${basename(root)}-uebergabe-`));
  try {
    for (const [path, bytes] of files) {
      if (!path.startsWith('inhalte/')) continue;
      const staged = resolve(staging, path.slice('inhalte/'.length));
      if (!inside(staging, staged)) throw new HandoverError(`Unzulässiger Pfad im Paket: ${path}`);
      mkdirSync(dirname(staged), { recursive: true });
      writeFileSync(staged, bytes);
    }
    const names = [
      ...manifest.inhalte.map((entry) => entry.verzeichnis.slice('inhalte/'.length)),
      ...(files.has(SOURCES_LIST) ? [SOURCES_LIST.slice('inhalte/'.length)] : []),
    ];
    const moves = names.map((name) => {
      const destination = resolve(root, name);
      if (!inside(root, destination)) throw new HandoverError(`Unzulässiges Ziel: ${name}`);
      return { from: join(staging, name), to: destination };
    });
    return { root, staging, moves };
  } catch (error) {
    rmSync(staging, { recursive: true, force: true });
    throw error;
  }
}

/** Ersetzt jedes Inhaltspaket im Ziel als Ganzes und räumt das temporäre Verzeichnis weg */
function commitContent(staged: ReturnType<typeof stageContent>) {
  mkdirSync(staged.root, { recursive: true });
  staged.moves.forEach(({ from, to }, index) => {
    if (existsSync(to) && statSync(to).isDirectory()) {
      renameSync(to, join(staged.staging, `.vorher-${index}`));
    }
    renameSync(from, to);
  });
  rmSync(staged.staging, { recursive: true, force: true });
}

/** Vergleicht ein Inhaltspaket im Archiv mit dem Inhaltsverzeichnis der Instanz */
function compareContent(
  files: Map<string, Uint8Array>,
  prefix: string,
  target: string,
): ContentState {
  if (!existsSync(target)) return 'fehlt';
  const own = filesBelow(target);
  const theirs = [...files.keys()]
    .filter((path) => path.startsWith(`${prefix}/`))
    .map((path) => path.slice(prefix.length + 1))
    .sort();
  if (own.join('\n') !== theirs.join('\n')) return 'abweichend';
  return theirs.every(
    (file) => sha256(readFileSync(join(target, file))) === sha256(files.get(`${prefix}/${file}`)!),
  )
    ? 'gleich'
    : 'abweichend';
}

/**
 * Spielt ein Übergabepaket in eine Instanz ein. Erst wird alles geprüft und
 * jeder Beitrag gerendert und mit dem PNG im Paket verglichen. Weicht ein Byte
 * ab, wird nichts geschrieben, weder Inhalte noch Beiträge. Inhalte gehen in ein
 * temporäres Verzeichnis und werden erst am Ende ins Ziel umbenannt.
 * Übernommene Beiträge liegen in einem eigenen Mandanten und werden zu ihrem
 * Löschdatum aus dem Paket gelöscht.
 */
export async function importHandover(
  db: Database,
  zip: Uint8Array,
  options: HandoverImportOptions,
  now = new Date(),
): Promise<HandoverImportReport> {
  const { manifest, files, sumsDigest } = readHandover(zip, options.expectedSumsDigest);

  const content: HandoverImportReport['content'] = manifest.inhalte.map((entry) => {
    const directory = entry.verzeichnis.slice('inhalte/'.length);
    const state = compareContent(files, entry.verzeichnis, join(options.contentDir, directory));
    return { quest: entry.quest, version: entry.version, state };
  });

  // Jeden Beitrag zuerst rendern und vergleichen, erst dann schreiben
  const pending: Array<{
    entry: HandoverManifest['beitraege'][number];
    metadata: z.infer<typeof collageMetadata>;
  }> = [];
  for (const entry of manifest.beitraege) {
    const metadata = collageMetadata.parse(JSON.parse(strFromU8(files.get(entry.json)!)));
    if (metadata.id !== entry.id) throw new HandoverError(`Kennung passt nicht: ${entry.json}`);
    const input = collageInput.parse({
      questId: metadata.questId,
      itemIds: metadata.items,
      params: metadata.params,
      versions: metadata.versions,
    });
    let png: Buffer;
    try {
      png = renderPng(input);
    } catch {
      throw new HandoverError(
        `Beitrag ${entry.id} braucht Grafikstand ${input.versions.graphics} und Rendererstand ${input.versions.renderer}, diese Instanz kennt sie nicht.`,
      );
    }
    if (sha256(png) !== sha256(files.get(entry.png)!)) {
      throw new HandoverError(
        `Beitrag ${entry.id} ergäbe hier ein anderes Bild als im Paket. Nichts wurde eingespielt.`,
      );
    }
    pending.push({ entry, metadata });
  }

  const known = pending.length
    ? new Set(
        (
          await db
            .select({ id: imageContribution.id })
            .from(imageContribution)
            .where(
              inArray(
                imageContribution.id,
                pending.map((item) => item.entry.id),
              ),
            )
        ).map((row) => row.id),
      )
    : new Set<string>();
  const due = (item: (typeof pending)[number]) =>
    Date.parse(item.entry.loeschenAm) <= now.getTime();
  const expired = pending.filter((item) => !known.has(item.entry.id) && due(item));
  const fresh = pending.filter((item) => !known.has(item.entry.id) && !due(item));

  // Alles ist geprüft. Inhalte zuerst neben das Ziel, ins Ziel erst nach den Beiträgen.
  const staged = options.writeContentTo
    ? stageContent(files, manifest, options.writeContentTo)
    : undefined;
  try {
    await insertContributions(db, fresh, now);
  } catch (error) {
    if (staged) rmSync(staged.staging, { recursive: true, force: true });
    throw error;
  }
  if (staged) {
    commitContent(staged);
    for (const entry of content) entry.written = options.writeContentTo;
  }

  const configured = JSON.parse(strFromU8(files.get('konfiguration.json')!)) as {
    einstellungen?: Record<string, unknown>;
  };
  const settings = PUBLIC_SETTINGS.filter(
    (name) =>
      configured.einstellungen?.[name] !== undefined &&
      configured.einstellungen[name] !== options.settings[name],
  ).map((name) => ({
    name,
    package: configured.einstellungen?.[name],
    instance: options.settings[name],
  }));

  return {
    sumsDigest,
    content,
    imported: fresh.length,
    existing: pending.filter((item) => known.has(item.entry.id)).length,
    expired: expired.length,
    identical: pending.length,
    settings,
  };
}

/** Legt die neuen Beiträge in einem eigenen Mandanten an, in einer Transaktion */
async function insertContributions(
  db: Database,
  fresh: Array<{
    entry: HandoverManifest['beitraege'][number];
    metadata: z.infer<typeof collageMetadata>;
  }>,
  now: Date,
) {
  if (fresh.length > 0) {
    await db.transaction(async (tx) => {
      const [space] = await tx
        .insert(workspace)
        .values({ kind: 'school', readOnly: true, createdAt: now })
        .returning();
      // Eine Lerngruppe je Löschdatum. Die Löschregel löscht sie genau dann: zwölf
      // Wochen nach ihrem Ende, also endet sie zwölf Wochen vor dem Löschdatum.
      // Der Zugang der Gruppe ist abgelaufen, niemand kann beitreten oder senden.
      const byDate = new Map<string, typeof fresh>();
      for (const item of fresh) {
        byDate.set(item.entry.loeschenAm, [...(byDate.get(item.entry.loeschenAm) ?? []), item]);
      }
      for (const [deletesAt, items] of byDate) {
        const [session] = await tx
          .insert(classSession)
          .values({
            workspaceId: space!.id,
            label: 'Übernommene Bildbeiträge',
            coreTargetGroup: false,
            classCode: await freeClassCode(tx),
            createdAt: now,
            expiresAt: new Date(Date.parse(deletesAt) - RETENTION_WEEKS * WEEK),
          })
          .returning();
        const [holder] = await tx
          .insert(group)
          .values({
            classSessionId: session!.id,
            name: 'Übergabe',
            accessExpiresAt: now,
            createdAt: now,
          })
          .returning();
        for (const { entry, metadata } of items) {
          await tx.insert(imageContribution).values({
            id: entry.id,
            groupId: holder!.id,
            classSessionId: session!.id,
            questId: metadata.questId,
            itemIds: metadata.items,
            params: metadata.params,
            contentVersion: metadata.versions.content,
            graphicsVersion: metadata.versions.graphics,
            rendererVersion: metadata.versions.renderer,
            createdAt: new Date(metadata.createdAt),
          });
          await tx.insert(releaseDecision).values({
            contributionId: entry.id,
            decision: 'released',
            decidedAt: new Date(entry.freigegebenAm),
          });
        }
      }
    });
  }
}
