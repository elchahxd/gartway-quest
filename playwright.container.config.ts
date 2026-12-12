import { defineConfig, devices } from '@playwright/test';
import { webkitUse } from './e2e/webkit-im-container.ts';

/**
 * End-to-End gegen den laufenden Container. Vorher:
 *   COMPOSE_PROFILES=demo docker compose up -d
 * Der Aufruf `pnpm test:container` erledigt Start, Test und Abbau. Mit
 * CONTAINER_PHASE=leer laufen nur die Prüfungen gegen eine leere Instanz
 * ohne Demo-Dienst (e2e/container/leer).
 */
const empty = process.env.CONTAINER_PHASE === 'leer';

export default defineConfig({
  testDir: empty ? './e2e/container/leer' : './e2e/container',
  testIgnore: empty ? [] : ['**/leer/**'],
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  // WebKit außerhalb von Linux aus einem Container (e2e/webkit-im-container.ts)
  globalSetup: './e2e/webkit-im-container.ts',
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    trace: 'off',
    // Eine Aktion, deren Ziel nicht erscheint, scheitert mit Hinweis statt erst am Ende des Tests
    actionTimeout: 30_000,
  },
  // Der Hauptweg läuft in allen drei Engines, in WebKit mit iPad quer und Touch.
  // Die übrigen Prüfungen betreffen den Server und laufen einmal in Chromium.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', testMatch: /hauptweg\.spec\.ts$/, use: { ...devices['Desktop Firefox'] } },
    {
      name: 'webkit-ipad',
      testMatch: /hauptweg\.spec\.ts$/,
      use: { ...devices['iPad Pro 11 landscape'], ...webkitUse() },
    },
  ],
});
