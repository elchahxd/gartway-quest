import { expect, test, type Locator, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';

/** Bewegt den Fokus nur mit der Tabulatortaste auf das Ziel. */
async function tabTo(page: Page, target: Locator, limit = 40) {
  for (let step = 0; step < limit; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Ziel ist mit der Tabulatortaste nicht erreichbar.');
}

async function typeNumber(page: Page, field: Locator, value: string) {
  await tabTo(page, field);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type(value);
}

test('die Schätzfrage an der Bastei geht vollständig mit der Tastatur @schnell', async ({
  page,
}) => {
  const apiRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url());
  });
  await page.goto('/ausprobieren/bastei');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Wie tief ist es bis zur Elbe?' }),
  ).toBeVisible();
  await expect(
    page.getByRole('complementary', { name: 'Das könnt ihr hier gewinnen' }),
  ).toContainText('Sandstein');
  await checkAccessibility(page);

  const slider = page.getByRole('slider', { name: 'Eure Schätzung' });
  await tabTo(page, slider);
  for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', '105 Meter');

  const number = page.getByLabel('Eure Schätzung in Meter');
  const submit = page.getByRole('button', { name: 'Unsere Schätzung abgeben' });
  await typeNumber(page, number, '320');
  await tabTo(page, submit);
  await page.keyboard.press('Enter');
  // Die Rückmeldung bekommt den Fokus, der Screenreader liest sie dort
  const feedback = page.locator('.minigame__feedback');
  await expect(feedback).toBeFocused();
  await expect(feedback).toContainText('kleiner als 320 Meter');
  await expect(page.getByRole('main').getByText('Versuch 1 von 3')).toBeVisible();
  await checkAccessibility(page);

  await tabTo(page, page.getByRole('button', { name: 'Hinweis ansehen' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('list', { name: 'Geöffnete Hilfen' })).toContainText(
    'Ein Haus mit vier Stockwerken',
  );

  await tabTo(page, page.getByRole('button', { name: 'Noch einmal schätzen' }));
  await page.keyboard.press('Enter');
  await typeNumber(page, number, '200');
  await tabTo(page, submit);
  await page.keyboard.press('Enter');

  const result = page.getByRole('heading', { name: 'Gut geschätzt' });
  await expect(result).toBeFocused();
  await expect(
    page
      .getByRole('main')
      .getByText('Gesucht waren rund 194 Meter. Eure Schätzung lag 6 Meter über dem Wert.'),
  ).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Das habt ihr gewonnen' })).toContainText(
    'Liegt in eurer Sammelkiste',
  );
  // Der Gewinn wird über eine Statusmeldung angesagt, die schon vorher im Dokument stand
  await expect(
    page.getByRole('status').filter({ hasText: 'Liegt in eurer Sammelkiste' }),
  ).toHaveCount(1);
  await checkAccessibility(page);
  expect(apiRequests, 'Ausprobieren ohne Klasse sendet nichts an die Schnittstelle').toEqual([]);
});

test('nach einem Fehlversuch lässt sich die Auflösung direkt ansehen', async ({ page }) => {
  await page.goto('/ausprobieren/bastei');
  await page.getByLabel('Eure Schätzung in Meter').fill('20');
  await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
  await expect(page.getByRole('main').getByText('größer als 20 Meter')).toBeVisible();
  await page.getByRole('button', { name: 'Auflösung ansehen' }).click();
  await expect(page.getByRole('heading', { name: 'Die Auflösung' })).toBeFocused();
  await expect(
    page.getByRole('main').getByText('Schätzen ist schwer, auch für Erwachsene.'),
  ).toBeVisible();
});

test('einfache Sprache tauscht die Texte der Aufgabe', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('gartway-quest.settings', JSON.stringify({ plainLanguage: true })),
  );
  await page.goto('/ausprobieren/bastei');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Wie tief ist es bis zum Fluss?' }),
  ).toBeVisible();
  await expect(page.getByText('Wie hoch sind die Felsen über dem Fluss Elbe?')).toBeVisible();
});

test('unten steht, wer am Gerät ist, und der Knopf nennt, an wen es weitergeht', async ({
  page,
}) => {
  await page.goto('/ausprobieren/bastei');
  const now = page.locator('.position-badge__label');
  await expect(now).toHaveText('Jetzt am Gerät: Navigation');
  await page.getByRole('button', { name: 'Gerät an Protokoll weitergeben' }).click();
  await expect(now).toHaveText('Jetzt am Gerät: Protokoll');
  await page.getByRole('button', { name: 'Gerät an Recherche weitergeben' }).click();
  await expect(now).toHaveText('Jetzt am Gerät: Recherche');
  await expect(page.getByRole('button', { name: 'Gerät an Navigation weitergeben' })).toBeVisible();
});
