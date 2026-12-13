import { expect, test } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { cameraState, qrVideo, watchCamera } from './helpers/camera.ts';
import { groupFor, joinGroup } from './helpers/server.ts';

/** QR-Code am Ort über eine nachgebildete Kamera mit einem erzeugten QR-Bild. */
test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'Nachgebildete Kamera mit eigenem Video gibt es nur in Chromium.',
);
test.use({
  permissions: ['camera'],
  launchOptions: {
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      `--use-file-for-fake-video-capture=${qrVideo('http://127.0.0.1:4173/ort/bastei?ort=gq-bastei')}`,
    ],
  },
});
test('ein erzeugtes QR-Bild als Kameraeingabe bestätigt den Ort, danach ist die Kamera aus', async ({
  page,
}, info) => {
  await watchCamera(page);
  await joinGroup(page, groupFor(info, 6));
  await page.goto('/ort/bastei');
  await expect(page.getByRole('heading', { name: 'Seid ihr am Ort?' })).toBeVisible();
  expect((await cameraState(page)).opened).toBe(0);
  await checkAccessibility(page);
  await page.getByRole('button', { name: 'Kamera einschalten und QR-Code lesen' }).click();
  await expect(page.getByRole('heading', { name: 'Station erreicht' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole('main').getByText('Bestätigt mit dem QR-Code am Ort.')).toBeVisible();
  expect(await cameraState(page)).toEqual({ opened: 1, live: 0 });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Station erreicht' })).toBeVisible();
});
