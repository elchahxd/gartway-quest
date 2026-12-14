import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp, DEFAULT_CONTENT_DIR } from './app.ts';
import { loadConfig } from './config.ts';
import { ContentCatalog } from './content/catalog.ts';
import { createDatabase } from './db/client.ts';
import { runMigrations } from './db/migrate.ts';
import { createLogger } from './logging.ts';
import { applyDeletionLog } from './services/deletion-log.ts';
import { startRetention } from './services/retention.ts';

const config = loadConfig();
const database = createDatabase(config.DATABASE_URL, createLogger(config.LOG_LEVEL));
const migrations = fileURLToPath(new URL('../drizzle', import.meta.url));
await runMigrations(database.db, migrations);
const journal = JSON.parse(readFileSync(join(migrations, 'meta/_journal.json'), 'utf8')) as {
  entries: Array<{ tag: string }>;
};
// Vor der Freischaltung: alles erneut löschen, was schon einmal gelöscht war,
// etwa nach einer Wiederherstellung aus der Sicherung.
const reapplied = await applyDeletionLog(database.db);
const catalog = ContentCatalog.fromDirectory(config.CONTENT_DIR ?? DEFAULT_CONTENT_DIR);
const app = await buildApp({
  db: database.db,
  logLevel: config.LOG_LEVEL,
  catalog,
  demoLogin: config.DEMO_LOGIN,
  visitorCopiesPerHour: config.VISITOR_COPIES_PER_HOUR,
  visitorCopiesMax: config.VISITOR_COPIES_MAX,
  schoolYearEnd: config.SCHOOL_YEAR_END,
  proxyHops: config.PROXY_HOPS,
});
app.log.info(`Migrationen eingespielt, Datenbankstand ${journal.entries.at(-1)?.tag ?? 'leer'}.`);
app.log.info(`Löschprotokoll angewandt, erneut gelöschte Datensätze: ${reapplied}.`);
app.log.info(`Demo-Anmeldung ${config.DEMO_LOGIN ? 'eingeschaltet' : 'ausgeschaltet'}.`);
const retention = startRetention(
  database.db,
  { info: (message) => app.log.info(message), error: (message) => app.log.error(message) },
  config.SCHOOL_YEAR_END,
);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    clearInterval(retention);
    await app.close();
    await database.close();
    process.exit(0);
  });
}

await app.listen({ port: config.PORT, host: config.HOST });
