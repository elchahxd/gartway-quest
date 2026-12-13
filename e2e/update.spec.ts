import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const workerFile = fileURLToPath(new URL('../apps/web/dist/sw.js', import.meta.url));

test.skip(Boolean(process.env.BASE_URL), 'braucht die lokal gebaute Fassung');

test('eine neue Fassung wartet, bis die Gruppe „Neu laden“ wählt', async ({ page }) => {
  const original = readFileSync(workerFile, 'utf8');
  try {
    await page.goto('/');
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    const first = await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL);
    await expect(page.getByText('Eine neue Fassung der App ist bereit.')).toHaveCount(0);

    // Neue Fassung auf dem Server: der Service Worker ändert sich um ein Byte.
    appendFileSync(workerFile, '\n// neue Fassung\n');
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.update()));

    const notice = page
      .locator('.update-notice')
      .filter({ hasText: 'Eine neue Fassung der App ist bereit.' });
    await expect(notice).toBeVisible({ timeout: 20_000 });
    // Angesagt über die Region der App, die schon vor dem Hinweis im DOM steht
    await expect(page.locator('#ansagen [data-ansage="status"]')).toHaveText(
      'Eine neue Fassung der App ist bereit. Euer Stand bleibt erhalten.',
    );
    // Die alte Fassung bleibt bis zum Neuladen in Betrieb.
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const waiting = await page.evaluate(async () =>
      Boolean((await navigator.serviceWorker.getRegistration())?.waiting),
    );
    expect(waiting).toBe(true);

    await Promise.all([
      page.waitForEvent('load'),
      notice.getByRole('button', { name: 'Neu laden' }).click(),
    ]);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    const registration = await page.evaluate(async () => {
      const current = await navigator.serviceWorker.getRegistration();
      return { waiting: Boolean(current?.waiting), active: current?.active?.scriptURL };
    });
    expect(registration.waiting).toBe(false);
    expect(registration.active).toBe(first);
    await expect(page.getByText('Eine neue Fassung der App ist bereit.')).toHaveCount(0);
  } finally {
    writeFileSync(workerFile, original);
  }
});
