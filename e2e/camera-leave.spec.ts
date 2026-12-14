import { expect, test } from '@playwright/test';
import { cameraState, watchCamera } from './helpers/camera.ts';

/** Wer die Seite verlässt, schaltet die Kamera aus. Nachgebildete Kamera ohne QR-Code. */
test.skip(({ browserName }) => browserName !== 'chromium', 'Nachgebildete Kamera nur in Chromium.');
test.use({
  permissions: ['camera'],
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
});
test('wer die Seite verlässt, schaltet die Kamera aus', async ({ page }) => {
  await watchCamera(page);
  await page.goto('/ort/freiberg');
  await page.getByRole('button', { name: 'Kamera einschalten und QR-Code lesen' }).click();
  await expect(page.getByText('Haltet den QR-Code am Ort vor die Kamera.')).toBeVisible();
  expect(await cameraState(page)).toEqual({ opened: 1, live: 1 });
  await page.getByRole('link', { name: 'Zur Karte', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Was ist sächsisch?' })).toBeVisible();
  expect(await cameraState(page)).toEqual({ opened: 1, live: 0 });
});

test('„Kamera ausschalten“ gibt den Fokus an „Kamera einschalten …“ zurück', async ({ page }) => {
  await watchCamera(page);
  await page.goto('/ort/freiberg');
  const on = page.getByRole('button', { name: 'Kamera einschalten und QR-Code lesen' });
  await on.press('Enter');
  await expect(page.getByText('Haltet den QR-Code am Ort vor die Kamera.')).toBeVisible();
  await page.getByRole('button', { name: 'Kamera ausschalten' }).press('Enter');
  await expect(on).toBeFocused();
  expect(await cameraState(page)).toEqual({ opened: 1, live: 0 });
});
