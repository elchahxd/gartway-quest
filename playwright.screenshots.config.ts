import { defineConfig } from '@playwright/test';

/**
 * Bildschirmfotos aller Ansichten in drei Größen und bei 200 Prozent Schrift.
 * Ziel ist docs/bilder, über SCREENSHOT_DIR lässt sich ein anderes Verzeichnis wählen.
 */
const baseUrl = process.env.BASE_URL;

export default defineConfig({
  testDir: './e2e/screenshots',
  workers: 1,
  timeout: 120_000,
  reporter: [['list']],
  use: {
    baseURL: baseUrl ?? 'http://127.0.0.1:5174',
    browserName: 'chromium',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    trace: 'off',
  },
  webServer: baseUrl
    ? undefined
    : [
        {
          command: 'pnpm exec tsx apps/api/scripts/test-server.ts',
          gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
          url: 'http://127.0.0.1:3100/health/live',
          reuseExistingServer: true,
          timeout: 120_000,
          env: { PORT: '3100' },
        },
        {
          // Gebaute Fassung mit Service Worker, wie im Betrieb. Ohne Sperre von Vite wie in
          // playwright.config.ts.
          command:
            'pnpm --filter @gartway-quest/web build && pnpm --filter @gartway-quest/web exec vite preview --port 5174 --strictPort --host 127.0.0.1 --bypass-lock',
          url: 'http://127.0.0.1:5174',
          reuseExistingServer: true,
          timeout: 120_000,
        },
      ],
});
