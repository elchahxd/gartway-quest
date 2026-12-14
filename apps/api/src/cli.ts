import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_NAME } from '@gartway-quest/shared';
import { API_VERSION, DEFAULT_CONTENT_DIR } from './app.ts';
import { ContentCatalog } from './content/catalog.ts';
import { seedSample } from './demo/sample.ts';
import { resetDemo, startDemoService } from './demo/operations.ts';
import { loadConfig } from './config.ts';
import { createDatabase } from './db/client.ts';
import { runMigrations } from './db/migrate.ts';
import { createLogger } from './logging.ts';
import { writeOpenApiDocument } from './openapi.ts';
import { applyDeletionLog, exportDeletionLog, importDeletionLog } from './services/deletion-log.ts';
import { applyRetention } from './services/retention.ts';
import {
  exportHandover,
  HandoverError,
  handoverGraphics,
  handoverLicenses,
  importHandover,
  PUBLIC_SETTINGS,
} from './services/handover.ts';
import type { Config } from './config.ts';

const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url));
/** Wurzel des Quellstands, im Abbild /app. Dort liegen Inhalte und eigene Grafiken gleich. */
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** Liest eine Datei oder mit "-" die Standardeingabe vollständig */
async function readInput(path: string): Promise<Buffer> {
  if (path !== '-') return readFileSync(path);
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

/** Schreibt in eine Datei oder mit "-" auf die Standardausgabe */
async function writeOutput(path: string, data: Uint8Array | string) {
  if (path !== '-') {
    writeFileSync(path, data, { mode: 0o600 });
    return;
  }
  await new Promise<void>((resolve, reject) =>
    process.stdout.write(data, (error) => (error ? reject(error) : resolve())),
  );
}

function publicSettings(config: Config) {
  return Object.fromEntries(PUBLIC_SETTINGS.map((name) => [name, config[name]])) as Record<
    (typeof PUBLIC_SETTINGS)[number],
    string | number | boolean
  >;
}

function databaseState(): string {
  const journal = JSON.parse(
    readFileSync(join(migrationsFolder, 'meta/_journal.json'), 'utf8'),
  ) as {
    entries: Array<{ tag: string }>;
  };
  return journal.entries.at(-1)?.tag ?? 'leer';
}

const CONTENT_STATE: Record<string, string> = {
  gleich: 'gleich wie in dieser Instanz',
  abweichend: 'weicht von dieser Instanz ab',
  fehlt: 'fehlt in dieser Instanz',
};

/** Demo-Daten nur dort, wo die Demo eingeschaltet ist, nie auf einer Schulinstanz. */
function requireDemo(config: { DEMO_LOGIN: boolean }, what: string) {
  if (config.DEMO_LOGIN) return;
  console.error(
    `${what} läuft nur auf einer Demo-Instanz (COMPOSE_PROFILES=demo, in der Entwicklung DEMO_LOGIN=true).`,
  );
  process.exit(1);
}

const [name, ...args] = process.argv.slice(2);
const commands: Record<string, () => Promise<void>> = {
  version: async () => {
    console.warn(`${APP_NAME} ${API_VERSION}, Datenbankstand ${databaseState()}`);
  },
  migrate: async () => {
    const config = loadConfig();
    const database = createDatabase(config.DATABASE_URL);
    await runMigrations(database.db, migrationsFolder);
    await database.close();
    console.warn('Migrationen eingespielt.');
  },
  'seed:demo': async () => {
    const config = loadConfig();
    requireDemo(config, 'Das Einspielen der Beispielklasse');
    const database = createDatabase(config.DATABASE_URL);
    await runMigrations(database.db, migrationsFolder);
    await seedSample(
      database.db,
      ContentCatalog.fromDirectory(config.CONTENT_DIR ?? DEFAULT_CONTENT_DIR),
    );
    await database.close();
    console.warn('Beispielklasse eingespielt.');
  },
  'demo:reset': async () => {
    const config = loadConfig();
    requireDemo(config, 'Der Reset der Demo');
    const database = createDatabase(config.DATABASE_URL);
    await runMigrations(database.db, migrationsFolder);
    const result = await resetDemo(
      database.db,
      ContentCatalog.fromDirectory(config.CONTENT_DIR ?? DEFAULT_CONTENT_DIR),
    );
    await database.close();
    console.warn(
      `Demo zurückgesetzt: ${result.copies} Kopien entfernt, ${result.reapplied} Löschungen erneut angewandt.`,
    );
  },
  demo: async () => {
    const config = loadConfig();
    requireDemo(config, 'Der Demo-Dienst setzt jede Nacht alles zurück und');
    // Der Demo-Dienst läuft dauerhaft im Container und schreibt wie die API JSON-Zeilen
    const log = createLogger(config.LOG_LEVEL);
    const database = createDatabase(config.DATABASE_URL, log);
    await runMigrations(database.db, migrationsFolder);
    const timer = await startDemoService(
      database.db,
      ContentCatalog.fromDirectory(config.CONTENT_DIR ?? DEFAULT_CONTENT_DIR),
      {
        info: (message) => log.info(message),
        error: (message) => log.error(message),
      },
    );
    log.info('Demo-Dienst läuft, Reset täglich um 03:30 Uhr (Europe/Berlin).');
    await new Promise<void>((resolve) => {
      for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => resolve());
    });
    clearInterval(timer);
    await database.close();
  },
  /** Löschprotokoll als JSON-Zeilen sichern, etwa vor einer Wiederherstellung. "-" für die Standardausgabe. */
  'deletion-log:export': async () => {
    const target = args[0];
    if (!target) throw new Error('Aufruf: deletion-log:export <datei|->');
    const config = loadConfig();
    const database = createDatabase(config.DATABASE_URL);
    const text = await exportDeletionLog(database.db);
    await database.close();
    await writeOutput(target, text);
    const count = text.split('\n').filter(Boolean).length;
    console.warn(
      target === '-'
        ? `Löschprotokoll ausgegeben, Einträge: ${count}.`
        : `Löschprotokoll nach ${target} geschrieben, Einträge: ${count}.`,
    );
  },
  /**
   * Nach einer Wiederherstellung: gesicherte Einträge einlesen (optional) und
   * alle Einträge erneut anwenden, bevor die API wieder startet.
   */
  'deletion-log:apply': async () => {
    const config = loadConfig();
    const database = createDatabase(config.DATABASE_URL);
    await runMigrations(database.db, migrationsFolder);
    const added = args[0]
      ? await importDeletionLog(database.db, (await readInput(args[0])).toString('utf8'))
      : 0;
    const removed = await applyDeletionLog(database.db);
    await database.close();
    console.warn(
      `Löschprotokoll eingelesen, neue Einträge: ${added}, erneut gelöschte Datensätze: ${removed}.`,
    );
  },
  /** Löschregel sofort anwenden, ohne auf den stündlichen Lauf zu warten */
  'retention:apply': async () => {
    const config = loadConfig();
    const database = createDatabase(config.DATABASE_URL);
    const removed = await applyRetention(database.db, new Date(), config.SCHOOL_YEAR_END);
    await database.close();
    console.warn(`Löschregel angewandt, ${removed} Lerngruppen gelöscht.`);
  },
  /** Übergabepaket als ZIP schreiben, "-" für die Standardausgabe */
  'export:uebergabe': async () => {
    const target = args[0];
    if (!target) throw new Error('Aufruf: export:uebergabe <datei.zip|->');
    const config = loadConfig();
    const database = createDatabase(config.DATABASE_URL);
    const { zip, manifest, sumsDigest } = await exportHandover(database.db, {
      contentDir: config.CONTENT_DIR ?? DEFAULT_CONTENT_DIR,
      graphics: handoverGraphics(ROOT),
      licenses: handoverLicenses(ROOT),
      settings: publicSettings(config),
      appVersion: API_VERSION,
      databaseState: databaseState(),
      schoolYearEnd: config.SCHOOL_YEAR_END,
    });
    await database.close();
    await writeOutput(target, zip);
    console.warn(
      `Übergabepaket ${target === '-' ? 'auf die Standardausgabe' : `nach ${target}`} geschrieben. Dateien: ${manifest.dateien.length}, Inhaltspakete: ${manifest.inhalte.length}, Bildbeiträge: ${manifest.beitraege.length}.`,
    );
    console.warn(
      `Prüfsumme von SHA256SUMS: ${sumsDigest}. Teilt sie dem Empfänger getrennt vom Paket mit, etwa am Telefon oder per Brief.`,
    );
  },
  /**
   * Übergabepaket einspielen, "-" liest von der Standardeingabe. Mit
   * --inhalte <verzeichnis> werden die Inhaltspakete zusätzlich dorthin geschrieben.
   * Mit --pruefsumme <sha256> muss SHA256SUMS die getrennt übermittelte Prüfsumme haben.
   */
  'import:uebergabe': async () => {
    const source = args[0];
    const flag = args.indexOf('--inhalte');
    const writeContentTo = flag >= 0 ? args[flag + 1] : undefined;
    const digestFlag = args.indexOf('--pruefsumme');
    const expectedSumsDigest = digestFlag >= 0 ? args[digestFlag + 1] : undefined;
    if (
      !source ||
      (flag >= 0 && !writeContentTo) ||
      (digestFlag >= 0 && !/^[0-9a-fA-F]{64}$/.test(expectedSumsDigest ?? ''))
    ) {
      throw new Error(
        'Aufruf: import:uebergabe <datei.zip|-> [--inhalte <verzeichnis>] [--pruefsumme <sha256 von SHA256SUMS>]',
      );
    }
    const config = loadConfig();
    const zip = await readInput(source);
    const database = createDatabase(config.DATABASE_URL);
    await runMigrations(database.db, migrationsFolder);
    try {
      const report = await importHandover(database.db, new Uint8Array(zip), {
        contentDir: config.CONTENT_DIR ?? DEFAULT_CONTENT_DIR,
        settings: publicSettings(config),
        writeContentTo,
        expectedSumsDigest,
      });
      console.warn('Übergabepaket geprüft, alle Prüfsummen stimmen.');
      console.warn(
        expectedSumsDigest
          ? `Prüfsumme von SHA256SUMS: ${report.sumsDigest}, gleich wie die getrennt übermittelte.`
          : `Prüfsumme von SHA256SUMS: ${report.sumsDigest}. Vergleicht sie mit der Prüfsumme, die ihr getrennt vom Paket bekommen habt.`,
      );
      for (const entry of report.content) {
        console.warn(`Inhalt ${entry.quest} ${entry.version}: ${CONTENT_STATE[entry.state]}.`);
        if (entry.written) console.warn(`  geschrieben nach ${entry.written}`);
      }
      if (report.content.some((entry) => entry.state !== 'gleich') && !writeContentTo) {
        console.warn(
          'Die Inhalte dieser Instanz weichen ab. Mit --inhalte <verzeichnis> schreiben, mit pnpm content:check prüfen und die Abbilder neu bauen (Betriebshandbuch, Inhalte einspielen).',
        );
      }
      console.warn(
        `Bildbeiträge: ${report.imported} eingespielt, ${report.existing} schon vorhanden, ${report.expired} wegen abgelaufener Löschfrist ausgelassen. Jedes Bild entsteht hier bytegleich (${report.identical} von ${report.identical}).`,
      );
      if (report.settings.length === 0) {
        console.warn('Einstellungen: keine Abweichung zum Paket.');
      }
      for (const setting of report.settings) {
        console.warn(
          `Einstellung ${setting.name}: im Paket ${String(setting.package)}, hier ${String(setting.instance)}.`,
        );
      }
    } catch (error) {
      if (!(error instanceof HandoverError)) throw error;
      console.error(error.message);
      process.exitCode = 1;
    } finally {
      await database.close();
    }
  },
  openapi: async () => {
    const target = args[0] ?? 'docs/openapi.json';
    await writeOpenApiDocument(target);
    console.warn(`OpenAPI geschrieben nach ${target}.`);
  },
};

const command = name ? commands[name] : undefined;
if (!command) {
  console.error(
    `Unbekannter Befehl: ${name ?? '(keiner)'}. Verfügbar: ${Object.keys(commands).join(', ')}`,
  );
  process.exit(1);
}
await command();
