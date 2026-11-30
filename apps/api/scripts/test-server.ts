// Startet die API für End-to-End-Tests und Bildschirmfotos mit einer eigenen, leeren Datenbank.
import { writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp, DEFAULT_CONTENT_DIR } from '../src/app.ts';
import { ContentCatalog } from '../src/content/catalog.ts';
import { seedSample } from '../src/demo/sample.ts';
import { createDatabase } from '../src/db/client.ts';
import { runMigrations } from '../src/db/migrate.ts';
import { provisionDatabase } from '../test/support/database.ts';
import { seedE2e, seedPictureWall } from './e2e-seed.ts';

const port = Number(process.env.PORT ?? 3100);
const provisioned = await provisionDatabase('e2e', `gartway-quest-e2e-${port}`);
const database = createDatabase(provisioned.url);
await runMigrations(database.db, fileURLToPath(new URL('../drizzle', import.meta.url)));
await seedE2e(database.db);
const catalog = ContentCatalog.fromDirectory(DEFAULT_CONTENT_DIR);
await seedSample(database.db, catalog);
await seedPictureWall(database.db, catalog.get('was-ist-saechsisch')!.version);
// Die End-to-End-Tests lesen hier, wo sie nachzählen können, was angekommen ist.
const stateFile = join(tmpdir(), `gartway-quest-e2e-${port}.json`);
writeFileSync(stateFile, JSON.stringify({ databaseUrl: provisioned.url }));
// Viele Kopien je Lauf, weil alle Tests von derselben Adresse kommen.
const app = await buildApp({
  db: database.db,
  logLevel: process.env.LOG_LEVEL ?? 'warn',
  catalog,
  demoLogin: true,
  visitorCopiesPerHour: 1000,
});

async function shutdown() {
  rmSync(stateFile, { force: true });
  await app.close();
  await database.close();
  await provisioned.release();
  process.exit(0);
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, shutdown);

await app.listen({ port, host: '127.0.0.1' });
