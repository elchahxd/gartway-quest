import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';
import { createDatabase } from '../src/db/client.ts';
import { runMigrations } from '../src/db/migrate.ts';
import { provisionDatabase } from './support/database.ts';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

/** Legt eine leere Datenbank an und spielt alle Migrationen ein. */
export default async function setup(project: TestProject) {
  const provisioned = await provisionDatabase('unit');
  const database = createDatabase(provisioned.url);
  await runMigrations(database.db, fileURLToPath(new URL('../drizzle', import.meta.url)));
  await database.close();
  project.provide('databaseUrl', provisioned.url);
  return async () => {
    await provisioned.release();
  };
}
