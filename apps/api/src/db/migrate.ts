import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Database } from './client.ts';

/**
 * Spielt alle Migrationen ein. Der Ordner liegt neben `src` und `dist`
 * (`apps/api/drizzle`), die Einstiegspunkte reichen ihn herein.
 */
export async function runMigrations(db: Database, migrationsFolder: string) {
  await migrate(db, { migrationsFolder });
}
