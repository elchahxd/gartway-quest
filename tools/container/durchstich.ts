import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pnpmCommand } from '../lib/platform.ts';

/**
 * Durchstich gegen den Container: baut die Abbilder, startet mit demselben
 * Aufruf wie im Betrieb (COMPOSE_PROFILES=demo docker compose up -d) unter eigenem
 * Projektnamen und Port, führt die End-to-End-Tests aus und räumt danach auf.
 * Im zweiten Teil startet eine leere Instanz ohne Profil und damit ohne
 * Demo-Dienst und Demo-Anmeldung, in die das Übergabepaket aus dem ersten Teil
 * eingespielt wird.
 * Eine laufende Instanz unter dem Standardnamen bleibt unberührt.
 */
const project = process.env.COMPOSE_PROJECT_NAME ?? 'gartway-quest-pruefung';
const port = process.env.HTTP_PORT ?? '8180';
const env = {
  ...process.env,
  COMPOSE_PROJECT_NAME: project,
  HTTP_PORT: port,
  HTTPS_PORT: process.env.HTTPS_PORT ?? '8543',
  BASE_URL: `http://localhost:${port}`,
  HANDOVER_FILE: join(tmpdir(), `${project}-uebergabe.zip`),
  // Mehrere Tests legen eine eigene Kopie an, mehr als die fünf je Stunde im Betrieb
  VISITOR_COPIES_PER_HOUR: process.env.VISITOR_COPIES_PER_HOUR ?? '30',
};
const demo = { COMPOSE_PROFILES: 'demo' };
const empty = { COMPOSE_PROFILES: '' };

function run(command: string, args: string[], extra: Record<string, string> = {}) {
  console.log(`\n▶ ${command} ${args.join(' ')}`);
  return spawnSync(command, args, { stdio: 'inherit', env: { ...env, ...extra } }).status ?? 1;
}

/** pnpm ohne Shell, damit der Aufruf auch unter Windows startet */
function runPnpm(args: string[], extra: Record<string, string> = {}) {
  console.log(`\n▶ pnpm ${args.join(' ')}`);
  const [command, commandArgs] = pnpmCommand(args);
  const run = spawnSync(command, commandArgs, { stdio: 'inherit', env: { ...env, ...extra } });
  return run.status ?? 1;
}

const playwright = ['exec', 'playwright', 'test', '-c', 'playwright.container.config.ts'];
rmSync(env.HANDOVER_FILE, { force: true });
let status = run('docker', ['compose', 'build'], demo);
if (status === 0) status = run('docker', ['compose', 'up', '-d', '--wait'], demo);
if (status === 0) status = runPnpm(playwright, { ...demo, CONTAINER_PHASE: 'demo' });
// Zweiter Teil: leere Instanz ohne Profil, Import des Übergabepakets
if (status === 0) status = run('docker', ['compose', 'down', '--volumes'], demo);
if (status === 0) status = run('docker', ['compose', 'up', '-d', '--wait'], empty);
if (status === 0) status = runPnpm(playwright, { ...empty, CONTAINER_PHASE: 'leer' });
if (status !== 0) run('docker', ['compose', 'logs', '--tail', '50'], demo);
run('docker', ['compose', 'down', '--volumes'], demo);
rmSync(env.HANDOVER_FILE, { force: true });
process.exit(status);
