import { expect, test, type Locator, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';

/**
 * Schnellweg im frischen Browser: Karte, Schätzfrage an der Bastei, Sandstein in
 * der Kiste, vorbereiteter Spielstand im Studio. Ohne Hilfe, unter 60 Sekunden,
 * ohne eine Anfrage an die Schnittstelle.
 */

function watchApi(page: Page) {
  const calls: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) calls.push(request.url());
  });
  return calls;
}

async function expectSandstoneInStudio(page: Page) {
  await expect(page).toHaveURL(/\/ausprobieren\/studio$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Euer Bild' })).toBeVisible();
  await expect(page.getByText('Vorbereiteter Spielstand', { exact: true })).toBeVisible();
  const fresh = page.locator('.studio-tray__item--new');
  await expect(fresh).toContainText('Sandstein');
  await expect(fresh).toContainText('Gerade gewonnen');
  await expect(fresh.getByRole('checkbox')).toBeChecked();
  await expect(
    page.getByTestId('collage-preview').locator('svg [data-item="bastei-sandstein"]'),
  ).toHaveCount(1);
}

async function tabTo(page: Page, target: Locator, limit = 60) {
  for (let step = 0; step < limit; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Ziel ist mit der Tabulatortaste nicht erreichbar.');
}

test.describe('mit Touch auf dem Telefon', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('Karte, Schätzfrage und Sandstein im Studio in unter 60 Sekunden @schnell', async ({
    page,
  }) => {
    const api = watchApi(page);
    const start = Date.now();
    await page.goto('/');
    const main = page.getByRole('link', { name: 'An der Bastei ausprobieren' });
    await expect(main).toBeInViewport();
    await main.tap();

    await expect(
      page.getByRole('heading', { level: 1, name: 'Wie tief ist es bis zur Elbe?' }),
    ).toBeVisible();
    const field = page.getByLabel('Eure Schätzung in Meter');
    await field.tap();
    await field.fill('190');
    await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).tap();

    const reward = page.getByRole('complementary', { name: 'Das habt ihr gewonnen' });
    await expect(reward).toContainText('Sandstein');
    await expect(reward).toContainText('Liegt in eurer Sammelkiste, 1 Item');
    const next = page.getByRole('link', { name: 'Meinen Sandstein im Bild ansehen' });
    await expect(next).toBeInViewport();
    await checkAccessibility(page);
    await next.tap();

    await expectSandstoneInStudio(page);
    const seconds = (Date.now() - start) / 1000;
    test.info().annotations.push({ type: 'Dauer', description: `${seconds.toFixed(1)} s` });
    expect(seconds).toBeLessThan(60);
    expect(api, 'Der Schnellweg sendet nichts an die Schnittstelle').toEqual([]);
  });
});

test('Karte, Schätzfrage und Sandstein im Studio nur mit der Tastatur', async ({ page }) => {
  const api = watchApi(page);
  const start = Date.now();
  await page.goto('/');
  await tabTo(page, page.getByRole('link', { name: 'An der Bastei ausprobieren' }));
  await page.keyboard.press('Enter');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Wie tief ist es bis zur Elbe?' }),
  ).toBeVisible();
  await tabTo(page, page.getByLabel('Eure Schätzung in Meter'));
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('194');
  await tabTo(page, page.getByRole('button', { name: 'Unsere Schätzung abgeben' }));
  await page.keyboard.press('Enter');

  await expect(page.getByRole('heading', { name: 'Genau getroffen' })).toBeFocused();
  await tabTo(page, page.getByRole('link', { name: 'Meinen Sandstein im Bild ansehen' }));
  await page.keyboard.press('Enter');

  await expectSandstoneInStudio(page);
  expect((Date.now() - start) / 1000).toBeLessThan(60);
  expect(api).toEqual([]);
});
