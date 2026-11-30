import { expect, test } from '@playwright/test';

/**
 * Laufende Übersicht über den ausgelieferten Proxy (Caddy im Container): zwei
 * Browserkontexte, eine unterbrochene Verbindung der Lehrkraft, die neue
 * Station erscheint ohne Neuladen.
 */
test('Dashboard über Caddy: neue Station ohne Neuladen, auch nach unterbrochener Verbindung', async ({
  browser,
  baseURL,
}) => {
  const teacher = await (await browser.newContext({ baseURL, locale: 'de-DE' })).newPage();
  const device = await (await browser.newContext({ baseURL, locale: 'de-DE' })).newPage();
  await teacher.goto('/lehrkraefte');
  await teacher.getByRole('button', { name: 'Selbst ausprobieren' }).click();
  const code = (await teacher.locator('.teacher-join__code').textContent())!.trim();
  await teacher.getByRole('link', { name: 'Übersicht' }).click();
  await expect(teacher.locator('.dashboard-status')).toContainText('Aktuell', { timeout: 15_000 });
  let reloads = 0;
  teacher.on('framenavigated', (frame) => {
    if (frame === teacher.mainFrame()) reloads += 1;
  });
  const row = teacher.locator('tr[data-group="Wanderfalke"]');

  await device.goto(`/beitreten?code=${code}`);
  await device.getByRole('button', { name: 'Code prüfen' }).click();
  await device.getByRole('radio', { name: 'Wanderfalke', exact: true }).check();
  await device.getByRole('button', { name: 'Weiter' }).click();
  await device.getByRole('radio', { name: 'Biber' }).check();
  await device.getByRole('button', { name: 'Beitreten' }).click();
  await expect(device.getByRole('heading', { name: 'Ihr seid Gruppe Wanderfalke' })).toBeVisible();
  await device.goto('/ort/bastei/bastei-schaetzfrage');
  await device.getByLabel('Eure Schätzung in Meter').fill('194');
  await device.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
  await expect(device.getByRole('heading', { name: 'Genau getroffen' })).toBeVisible();
  await expect(device.locator('.sync-flag__button')).toContainText('Abgeglichen', {
    timeout: 20_000,
  });
  await expect(row).toContainText('Bastei, An der Aussicht');

  await teacher.context().setOffline(true);
  await expect(teacher.locator('.dashboard-status')).toContainText('Verbindung unterbrochen');
  await device.goto('/ort/bastei/bastei-zeitstrahl');
  await device.getByRole('button', { name: 'Reihenfolge prüfen' }).click();
  await device.getByRole('button', { name: 'Auflösung ansehen' }).click();
  await expect(device.locator('.sync-flag__button')).toContainText('Abgeglichen', {
    timeout: 20_000,
  });
  await teacher.context().setOffline(false);
  await expect(row).toContainText('Bastei, Auf der Basteibrücke', { timeout: 20_000 });
  expect(reloads).toBe(0);
});
