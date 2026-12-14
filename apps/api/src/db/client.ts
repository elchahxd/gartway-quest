import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { createLogger, errorCode } from '../logging.ts';
import * as schema from './schema.ts';

export interface PoolLog {
  error: (fields: { code: string }, message: string) => void;
}

/**
 * Fehler ruhender Verbindungen, etwa beim Neustart der Datenbank, meldet pg
 * als Ereignis `error` am Pool. Ohne Empfänger beendet Node den Prozess. Ins
 * Protokoll kommt nur der Fehlercode, nie Meldung oder Verbindungsparameter.
 * Die nächste Anfrage baut eine neue Verbindung auf.
 */
export function createDatabase(url: string, log: PoolLog = createLogger('info')) {
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  pool.on('error', (error) => {
    log.error({ code: errorCode(error) }, 'Datenbankverbindung unterbrochen');
  });
  const db = drizzle({ client: pool, schema });
  return { db, pool, close: () => pool.end() };
}

export type Database = ReturnType<typeof createDatabase>['db'];
