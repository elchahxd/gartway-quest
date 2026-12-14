import { expect, test, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { teacherWithCopy } from './helpers/teacher.ts';

/**
 * Galeriewand: freigegebene Bilder hängen als Mosaik, ein Widerruf
 * nimmt ein Bild ohne Neuladen ab und überall heraus.
 */

/** Kennungen der Bilder, die gerade an der Wand hängen */
async function wallIds(wall: Page) {
  const sources = await wall
    .getByRole('list', { name: /Freigegebene Bilder/ })
    .getByRole('img')
    .evaluateAll((images) => images.map((image) => (image as HTMLImageElement).src));
  return sources.map((source) => /contributions\/([0-9a-f-]{36})\./.exec(source)![1]!);
}

test('die öffentliche Wand zeigt die freigegebenen Bilder mit Beschreibung', async ({ page }) => {
  await page.goto('/galerie');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Galeriewand, Was ist sächsisch?',
  );
  const wall = page.getByRole('list', { name: 'Freigegebene Bilder, 3 Bilder' });
  await expect(wall.getByRole('listitem')).toHaveCount(3);
  for (const image of await wall.getByRole('img').all()) {
    await expect(image).toHaveAttribute('alt', /^Item-Collage mit [A-ZÄÖÜ]/);
  }
  await expect(page.getByText(/Ohne Namen/)).toBeVisible();
  await checkAccessibility(page);
});

test('angehalten fragt die Wand nicht mehr nach, bis sie weiter aktualisiert', async ({ page }) => {
  await page.goto('/galerie');
  await expect(page.getByRole('list', { name: /Freigegebene Bilder/ })).toBeVisible();
  let requests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/contributions') requests += 1;
  });
  await page.getByRole('button', { name: 'Aktualisierung anhalten' }).click();
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'Die Wand ist angehalten und zeigt den letzten Stand.' }),
  ).toHaveCount(1);
  // Ohne Anhalten fragt die Wand alle 10 Sekunden nach
  await page.waitForTimeout(11_000);
  expect(requests).toBe(0);
  await page.getByRole('button', { name: 'Weiter aktualisieren' }).click();
  await expect.poll(() => requests).toBeGreaterThan(0);
  await checkAccessibility(page);
});

test('angehalten bleibt die Wand auch nach einer neuen Verbindung beim letzten Stand', async ({
  page,
  context,
}) => {
  await page.goto('/galerie');
  await expect(page.getByRole('list', { name: /Freigegebene Bilder/ })).toBeVisible();
  let requests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/contributions') requests += 1;
  });
  await page.getByRole('button', { name: 'Aktualisierung anhalten' }).click();
  await context.setOffline(true);
  await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
  await context.setOffline(false);
  await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(true);
  await page.waitForTimeout(1_500);
  expect(requests).toBe(0);
  await page.getByRole('button', { name: 'Weiter aktualisieren' }).click();
  await expect.poll(() => requests).toBeGreaterThan(0);
});

test('eine Wand ohne Bilder sagt, wie Bilder dazukommen', async ({ page }) => {
  await page.goto('/galerie?wand=noch-keine-bilder');
  await expect(page.getByText('Noch hängt hier kein Bild.')).toBeVisible();
  await expect(page.getByRole('list', { name: /Freigegebene Bilder/ })).toHaveCount(0);
});

test('Widerruf nimmt das Bild von der Wand, aus Liste, Einzelabruf und ZIP', async ({
  page,
  request,
}) => {
  await teacherWithCopy(page);
  await page.getByRole('link', { name: 'Bildbeiträge' }).click();
  const wallLink = await page.getByRole('link', { name: 'Galeriewand' }).getAttribute('href');
  expect(wallLink).toMatch(/^\/galerie\?wand=[a-z0-9]+$/);
  const key = new URL(wallLink!, 'http://wand').searchParams.get('wand')!;

  const wall = await page.context().newPage();
  await wall.goto(wallLink!);
  const list = wall.getByRole('list', { name: /Freigegebene Bilder/ });
  await expect(list.getByRole('listitem')).toHaveCount(3);
  const before = await wallIds(wall);
  // Die Region der Wand steht vor ihrer ersten Meldung im DOM (WCAG 4.1.3)
  const region = wall.locator('p.visually-hidden[role="status"]');
  await expect(region).toHaveCount(1);
  const standing = (await region.elementHandle())!;
  const announced = () =>
    standing.evaluate((node) => (node.isConnected ? (node.textContent ?? '') : 'entfernt'));
  let reloads = 0;
  wall.on('framenavigated', (frame) => {
    if (frame === wall.mainFrame()) reloads += 1;
  });

  await page
    .getByRole('button', { name: /^Widerrufen/ })
    .first()
    .click();
  await expect(page.getByText('Widerrufen', { exact: true }).first()).toBeVisible();

  // Die Wand fragt regelmäßig nach und nimmt das Bild ohne Neuladen ab
  await expect(list.getByRole('listitem')).toHaveCount(2, { timeout: 20_000 });
  await expect(
    wall.getByRole('status').filter({ hasText: 'Ein Bild wurde abgenommen.' }),
  ).toBeAttached();
  await expect.poll(announced).toBe('Ein Bild wurde abgenommen.');
  const after = await wallIds(wall);
  const revoked = before.find((id) => !after.includes(id))!;
  expect(revoked).toBeTruthy();
  expect(reloads).toBe(0);

  for (const extension of ['png', 'webp', 'json']) {
    const response = await request.get(`/api/v1/contributions/${revoked}.${extension}`);
    expect(response.status()).toBe(404);
    expect(response.headers()['cache-control']).toBe('no-store');
  }
  const listed = await (await request.get(`/api/v1/contributions?wand=${key}`)).json();
  expect(listed.contributions.map((entry: { id: string }) => entry.id)).not.toContain(revoked);
  const zip = await request.get(`/api/v1/contributions/export.zip?wand=${key}`);
  expect(zip.status()).toBe(200);
  const names = (await zip.body()).toString('latin1');
  expect(names).toContain(after[0]!);
  expect(names).not.toContain(revoked);

  // Wieder freigegeben, hängt das Bild wieder an der Wand
  await page.getByRole('button', { name: /^Wieder freigeben/ }).click();
  await expect(list.getByRole('listitem')).toHaveCount(3, { timeout: 20_000 });
  await expect(
    wall.getByRole('status').filter({ hasText: 'Ein neues Bild hängt an der Wand.' }),
  ).toBeAttached();
  await expect.poll(announced).toBe('Ein neues Bild hängt an der Wand.');
  expect(reloads).toBe(0);
});
