import { execFileSync } from 'node:child_process';
import pg from 'pg';

/**
 * Stellt für Tests eine leere Datenbank auf PostgreSQL 18 bereit.
 * Mit TEST_DATABASE_URL wird auf diesem Server eine eigene Datenbank angelegt
 * und danach entfernt. Ohne die Variable startet ein Wegwerf-Container
 * `postgres:18-alpine` über Docker.
 */
export interface ProvisionedDatabase {
  url: string;
  release: () => Promise<void>;
}

const IMAGE = 'postgres:18-alpine';

async function waitForServer(url: string, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    const client = new pg.Client({ connectionString: url });
    try {
      await client.connect();
      await client.query('select 1');
      await client.end();
      return;
    } catch (error) {
      lastError = error;
      await client.end().catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error(`PostgreSQL ist nicht erreichbar geworden: ${String(lastError)}`);
}

async function createDatabase(adminUrl: string, name: string) {
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  await client.query(`create database "${name}"`);
  await client.end();
}

async function dropDatabase(adminUrl: string, name: string) {
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  await client.query(`drop database if exists "${name}" with (force)`);
  await client.end();
}

function withDatabase(url: string, name: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${name}`;
  return parsed.toString();
}

/**
 * `containerName` gibt dem Wegwerf-Container einen festen Namen. Ein vom
 * letzten Lauf übrig gebliebener Container gleichen Namens wird vorher entfernt.
 */
export async function provisionDatabase(
  label: string,
  containerName?: string,
): Promise<ProvisionedDatabase> {
  const name = `gq_${label}_${process.pid}_${Date.now().toString(36)}`;
  const configured = process.env.TEST_DATABASE_URL;
  if (configured) {
    await waitForServer(configured);
    await createDatabase(configured, name);
    return {
      url: withDatabase(configured, name),
      release: () => dropDatabase(configured, name),
    };
  }

  if (containerName) {
    try {
      execFileSync('docker', ['rm', '--force', containerName], { stdio: 'ignore' });
    } catch {
      // Kein übrig gebliebener Container vorhanden.
    }
  }
  const container = execFileSync(
    'docker',
    [
      'run',
      '--detach',
      '--rm',
      ...(containerName ? ['--name', containerName] : []),
      '--env',
      'POSTGRES_PASSWORD=test',
      '--publish',
      '127.0.0.1::5432',
      '--tmpfs',
      '/var/lib/postgresql',
      IMAGE,
    ],
    { encoding: 'utf8' },
  ).trim();
  const stop = async () => {
    execFileSync('docker', ['stop', '--time', '1', container], { stdio: 'ignore' });
  };
  try {
    const port = execFileSync('docker', ['port', container, '5432/tcp'], { encoding: 'utf8' })
      .trim()
      .split('\n')[0]!
      .split(':')
      .pop();
    const adminUrl = `postgres://postgres:test@127.0.0.1:${port}/postgres`;
    await waitForServer(adminUrl);
    await createDatabase(adminUrl, name);
    return { url: withDatabase(adminUrl, name), release: stop };
  } catch (error) {
    await stop();
    throw error;
  }
}
