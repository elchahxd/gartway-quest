import { expect, type Page } from '@playwright/test';

/**
 * Wartet, bis die App ohne Netz samt Inhaltspaket startet: Der Service Worker
 * steuert die Seite, und Verzeichnis und Paket liegen in seinem Cache. Beides
 * legt die App nach dem ersten Besuch von selbst ab.
 *
 * `page.waitForFunction` wartet nicht auf ein Promise. Eine Bedingung mit
 * `async` gilt dort sofort als erfüllt, deshalb fragt `expect.poll` den Cache ab.
 */
export async function untilPackageCached(page: Page) {
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const cache = await caches.open('gartway-quest-pakete-v1');
          const paths = (await cache.keys()).map((request) => new URL(request.url).pathname);
          return (
            paths.includes('/pakete/index.json') &&
            paths.some((path) => path.startsWith('/pakete/was-ist-saechsisch-'))
          );
        }),
      { message: 'Verzeichnis und Inhaltspaket liegen im Cache', timeout: 30_000 },
    )
    .toBe(true);
}
