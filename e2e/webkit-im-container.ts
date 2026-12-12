import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import type { FullConfig, PlaywrightWorkerOptions } from '@playwright/test';

/**
 * WebKit aus einem Linux-Container, wenn die Tests nicht unter Linux laufen.
 *
 * Die Fassungen von WebKit, die Playwright für Windows und macOS mitbringt,
 * erreichen mit der Tabulatortaste keine Links. Das ist dort die Voreinstellung,
 * und Playwright hat dafür keinen Schalter. Die Windows-Fassung bringt dazu den
 * Wechsel von der Karte in einen Ort mit View Transition zum Absturz und führt
 * Cookies ohne SameSite. Deshalb läuft WebKit dort als Linux-Fassung im Abbild
 * `mcr.microsoft.com/playwright` derselben Fassung wie `@playwright/test`. Tests,
 * Server und Anwendung bleiben auf dem Rechner. Über `exposeNetwork` erreicht der
 * Browser im Container dessen Loopback, also API und Oberfläche unter 127.0.0.1
 * und localhost.
 */

const PORT = 3210;
const NAME = `gartway-quest-webkit-${PORT}`;
/** Name des WebKit-Projekts in beiden Konfigurationen */
const PROJECT = 'webkit-ipad';

export const webkitInContainer = process.platform !== 'linux';

/** Verbindung zum Server im Container, unter Linux nichts */
export function webkitUse(): Partial<Pick<PlaywrightWorkerOptions, 'connectOptions'>> {
  if (!webkitInContainer) return {};
  return {
    connectOptions: { wsEndpoint: `ws://127.0.0.1:${PORT}/`, exposeNetwork: '<loopback>' },
  };
}

/** Ordner von `playwright-core`, aufgelöst über `@playwright/test` wie beim Testlauf */
function playwrightCore(): { directory: string; version: string } {
  const fromHere = createRequire(import.meta.url);
  const test = fromHere.resolve('@playwright/test/package.json');
  const playwright = createRequire(test).resolve('playwright/package.json');
  const core = createRequire(playwright).resolve('playwright-core/package.json');
  const { version } = createRequire(playwright)('playwright-core/package.json') as {
    version: string;
  };
  return { directory: dirname(core), version };
}

function docker(args: string[]): string {
  return execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function remove() {
  spawnSync('docker', ['rm', '--force', NAME], { stdio: 'ignore' });
}

/**
 * Globales Setup beider Konfigurationen: startet den Server nur, wenn WebKit
 * im Lauf ist, und gibt das Aufräumen als globales Teardown zurück.
 */
export default async function startWebkit(config: FullConfig) {
  if (!webkitInContainer) return undefined;
  if (!config.filteredProjects.some((project) => project.name === PROJECT)) return undefined;
  const { directory, version } = playwrightCore();
  const image = `mcr.microsoft.com/playwright:v${version}-noble`;
  remove();
  try {
    docker([
      'run',
      '--detach',
      // Der Server endet, sobald seine Eingabe schließt
      '--interactive',
      '--rm',
      '--init',
      '--name',
      NAME,
      '--user',
      'pwuser',
      '--publish',
      `127.0.0.1:${PORT}:${PORT}`,
      '--mount',
      `type=bind,source=${directory},target=/playwright-core,readonly`,
      image,
      'node',
      '/playwright-core/cli.js',
      'run-server',
      '--port',
      String(PORT),
      '--host',
      '0.0.0.0',
    ]);
  } catch (error) {
    throw new Error(
      `WebKit läuft unter ${process.platform} als Linux-Fassung im Container ${image}. ` +
        `Docker muss laufen. ${(error as { stderr?: string }).stderr ?? String(error)}`,
      { cause: error },
    );
  }
  const deadline = Date.now() + 120_000;
  for (;;) {
    const logs = spawnSync('docker', ['logs', NAME], { encoding: 'utf8' });
    if (`${logs.stdout}${logs.stderr}`.includes('Listening on')) break;
    if (Date.now() > deadline) {
      remove();
      throw new Error(`Der WebKit-Server im Container ${NAME} meldet sich nicht.`);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return remove;
}
