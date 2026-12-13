import { expect, test, type Locator, type Page } from '@playwright/test';
import { prepareFinalState } from './helpers/final-state.ts';
import { FULL_CLASS, groupFor, joinGroup } from './helpers/server.ts';
import { placeGames } from './helpers/solve.ts';
import { teacherWithCopy } from './helpers/teacher.ts';

/**
 * Statusmeldungen (WCAG 4.1.3). Angesagt wird über eine Region, die schon vor
 * der Meldung im DOM steht. Entsteht eine Region mit ihrem Text, sagen NVDA mit
 * Firefox und Chrome nichts. Je Meldung: Das Element der Region steht vor der
 * Aktion im Dokument, nach ihr trägt dasselbe Element den Text.
 */

const appRegion = (page: Page) => page.locator('#ansagen [data-ansage="status"]');

async function expectAnnounced(region: Locator, action: () => Promise<unknown>, text: string) {
  await expect(region, 'Die Region steht vor der Meldung im DOM').toBeAttached();
  const before = (await region.elementHandle())!;
  await action();
  await expect
    .poll(() => before.evaluate((node) => (node.isConnected ? node.textContent : '')), {
      message: `Angesagt wird „${text}“`,
      timeout: 30_000,
    })
    .toContain(text);
}

test('„Freigabe gespeichert“', async ({ page }) => {
  await teacherWithCopy(page);
  await page.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
  const save = page.getByRole('button', { name: 'Freigabe speichern' });
  await expectAnnounced(appRegion(page), () => save.click(), 'Freigabe gespeichert.');
  await expect(page.locator('.status-message')).toContainText('Freigabe gespeichert.');
  await expect(page.locator('.status-message[role]')).toHaveCount(0);
});

test('„Euer Bild ist eingereicht …“', async ({ page }, info) => {
  const group = groupFor(info, 7);
  await joinGroup(page, group, FULL_CLASS);
  await page.goto('/studio');
  await prepareFinalState(page);
  await expect(
    page.getByRole('heading', { level: 1, name: `Euer Bild, Gruppe ${group}` }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Bild einreichen' }).click();
  await expectAnnounced(
    appRegion(page),
    () =>
      page
        .getByRole('dialog', { name: 'Bild einreichen?' })
        .getByRole('button', { name: 'Jetzt einreichen' })
        .click(),
    'Euer Bild ist eingereicht. Es wartet auf die Freigabe durch eure Lehrkraft.',
  );
});

test('„Bereit für unterwegs“ und „Station erreicht“', async ({ page }, info) => {
  await joinGroup(page, groupFor(info, 6), FULL_CLASS);
  await page.goto('/ort/bastei');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  const travel = page.getByRole('button', { name: 'Für unterwegs laden' });
  await expect(travel).toBeVisible();
  await expectAnnounced(appRegion(page), () => travel.click(), 'Bereit für unterwegs.');
  await expect(page.getByText('Bereit für unterwegs', { exact: true })).toBeVisible();

  await expectAnnounced(
    appRegion(page),
    () => page.getByRole('button', { name: 'Ort simulieren' }).click(),
    'Station erreicht. Bestätigt mit „Ort simulieren“ (Demo-Funktion).',
  );
  await expect(page.getByRole('heading', { level: 2, name: 'Station erreicht' })).toBeVisible();
});

test('„Entscheidung gespeichert.“', async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000);
  const estimate = placeGames('bastei').find((game) => game.id === 'bastei-schaetzfrage')!;
  const code = await teacherWithCopy(page);
  await page.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
  await page.getByRole('switch', { name: 'Werkstatt-Modus' }).click();
  await page.getByRole('button', { name: 'Freigabe speichern' }).click();
  await expect(page.locator('.status-message--success')).toBeVisible();

  // Ein Gerät spielt die Schätzfrage und bewertet sie im Werkstatt-Feld
  const context = await browser.newContext({ baseURL, locale: 'de-DE' });
  const device = await context.newPage();
  await joinGroup(device, 'Wanderfalke', code);
  await device.goto('/ort/bastei/bastei-schaetzfrage');
  await device.getByLabel('Eure Schätzung in Meter').fill(String(estimate.answer));
  await device.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
  const panel = device.getByRole('region', { name: 'Werkstatt: Wie war dieses Spiel?' });
  for (const [question, answer] of [
    ['Wie viel Spaß hat es gemacht?', 'Viel'],
    ['Wie schwer war es?', 'Passend'],
    ['War klar, was zu tun ist?', 'Ja'],
  ] as const) {
    await panel
      .getByRole('group', { name: question })
      .getByRole('radio', { name: answer, exact: true })
      .check();
  }
  const sent = device.waitForRequest(
    (entry) => entry.url().endsWith('/workshop-feedback') && entry.method() === 'POST',
  );
  await panel.getByRole('button', { name: 'Rückmeldung senden' }).click();
  await sent;
  await expect(device.locator('.sync-flag__button')).toContainText('Abgeglichen', {
    timeout: 20_000,
  });
  await context.close();

  await page.goto('/lehrkraefte/werkstatt');
  const card = page.locator('.workshop-task', { hasText: estimate.title.standard });
  await card.getByRole('radio', { name: 'Beibehalten' }).check();
  await expectAnnounced(
    appRegion(page),
    () => card.getByRole('button', { name: 'Entscheidung speichern' }).click(),
    'Entscheidung gespeichert.',
  );
});

test('die Übersicht sagt nur Wechsel des Modus an, nicht jeden Abruf', async ({ page }) => {
  test.setTimeout(60_000);
  await teacherWithCopy(page);
  const status = page.locator('.dashboard-status');
  const region = status.getByRole('status');
  await expect(region).toHaveCount(1);
  await expect(region).toHaveText('Aktuell, neue Stationen erscheinen ohne Neuladen.');
  // Uhrzeit, Knopf und Klassencode stehen neben der Region
  await expect(region.getByRole('button')).toHaveCount(0);
  await expect(region).not.toContainText('Klassencode');
  await expect(region).not.toContainText('Zuletzt aktualisiert');
  await expect(status).toContainText(/Zuletzt aktualisiert um \d{2}:\d{2} Uhr\./);
  await expect(status).not.toContainText(/\d{2}:\d{2}:\d{2}/);

  // Zwölf Sekunden ohne Wechsel des Modus: In der Region ändert sich nichts
  await region.evaluate((node) => {
    const changes: string[] = [];
    (window as unknown as { gqChanges: string[] }).gqChanges = changes;
    new MutationObserver(() => changes.push(node.textContent ?? '')).observe(node, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
  await page.waitForTimeout(12_000);
  expect(
    await page.evaluate(() => (window as unknown as { gqChanges: string[] }).gqChanges),
  ).toEqual([]);

  // Der Wechsel des Modus wird angesagt
  await page.getByRole('button', { name: 'Aktualisierung anhalten' }).click();
  await expect(region).toHaveText(
    'Angehalten, neue Stationen erscheinen erst nach „Weiter aktualisieren“.',
  );
});
