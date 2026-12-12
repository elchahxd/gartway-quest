import { defineConfig, devices } from '@playwright/test';
import { webkitUse } from './e2e/webkit-im-container.ts';

/**
 * End-to-End-Tests gegen API und gebaute Oberfläche.
 * BASE_URL zeigt auf einen laufenden Stand (etwa den Container), dann startet hier kein Server.
 */
const baseUrl = process.env.BASE_URL;
const skipBuild = process.env.E2E_SKIP_BUILD === '1';
const apiPort = 3100;
const webPort = 4173;
// Ohne Sperre von Vite: Unter Windows beendet Playwright die Server mit taskkill, die
// Sperrdatei bleibt liegen und blockiert den nächsten Start, wenn ihre Prozessnummer
// inzwischen einem Systemprozess gehört. Einen zweiten Server verhindert --strictPort.
const preview = `pnpm --filter @gartway-quest/web exec vite preview --port ${webPort} --strictPort --host 127.0.0.1 --bypass-lock`;

export default defineConfig({
  testDir: './e2e',
  testIgnore: ['**/screenshots/**', '**/container/**'],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  // WebKit außerhalb von Linux aus einem Container (e2e/webkit-im-container.ts)
  globalSetup: './e2e/webkit-im-container.ts',
  // Aufgezeichnete Folgen ohne Betriebssystem im Namen, damit sie überall gelten
  snapshotPathTemplate: '{testDir}/{testFilePath}-snapshots/{arg}-{projectName}{ext}',
  use: {
    baseURL: baseUrl ?? `http://127.0.0.1:${webPort}`,
    trace: 'off',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit-ipad', use: { ...devices['iPad Pro 11 landscape'], ...webkitUse() } },
  ],
  webServer: baseUrl
    ? undefined
    : [
        {
          command: 'pnpm exec tsx apps/api/scripts/test-server.ts',
          gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
          url: `http://127.0.0.1:${apiPort}/health/live`,
          reuseExistingServer: false,
          timeout: 120_000,
          env: { PORT: String(apiPort) },
        },
        {
          command: skipBuild ? preview : `pnpm --filter @gartway-quest/web build && ${preview}`,
          url: `http://127.0.0.1:${webPort}`,
          reuseExistingServer: false,
          timeout: 180_000,
        },
      ],
});
