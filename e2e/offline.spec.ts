import { expect, test, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { eventsOf, groupFor, joinGroup, queuedOnDevice } from './helpers/server.ts';

const flag = (page: Page) => page.locator('.sync-flag__button');

async function playEstimate(page: Page, value: string) {
  await page.getByLabel('Eure Schätzung in Meter').fill(value);
  await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
}

test('offline spielen, schließen, neu öffnen, weiterspielen und genau einmal abgleichen @schnell', async ({
  context,
  page,
}, info) => {
  const group = groupFor(info, 0);
  await joinGroup(page, group);
  // Nach dem ersten Besuch legt die App das Paket von selbst in den Cache, sobald
  // der Service Worker die Seite steuert. Der Test wartet, bis dieses Vorwärmen
  // fertig ist, und leert den Cache erst danach. Sonst könnte das Vorwärmen den
  // Cache nach dem Leeren wieder füllen, und „Für unterwegs laden“ fehlte.
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  await page.waitForFunction(async () => {
    const cache = await caches.open('gartway-quest-pakete-v1');
    const keys = await cache.keys();
    return keys.some((request) => /\/pakete\/was-ist-saechsisch-/.test(request.url));
  });
  // Eine Aktualisierung im Hintergrund kann das Paket nach dem Leeren noch einmal
  // ablegen, unter Last auch später. Deshalb leeren, bis der Cache eine Sekunde leer bleibt.
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          await caches.delete('gartway-quest-pakete-v1');
          await new Promise((resolve) => setTimeout(resolve, 1000));
          return caches.has('gartway-quest-pakete-v1');
        }),
      { timeout: 20_000 },
    )
    .toBe(false);
  await page.getByRole('link', { name: 'Bastei öffnen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Bastei' })).toBeVisible();
  await expect(page.getByText('Beispielinhalte, fachlich nicht geprüft')).toBeVisible();

  await page.getByRole('button', { name: 'Für unterwegs laden' }).click();
  await expect(page.getByText('Bereit für unterwegs')).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText('Öffnet die App vor dem Ausflug noch einmal, dann bleibt alles auf dem Gerät.'),
  ).toBeVisible();
  // Version, Dateizahl und Speicher stehen erst aufgeklappt unter „Details“
  const details = page.locator('.travel__details');
  await expect(details.getByText(/Geprüft wurden \d+ Dateien/)).toBeHidden();
  await details.getByText('Details', { exact: true }).click();
  await expect(details.getByText(/Geprüft wurden \d+ Dateien/)).toBeVisible();
  await expect(details).toContainText('Belegt auf dem Gerät');
  await checkAccessibility(page);
  // Wer die App vor dem Ausflug noch einmal öffnet, sieht, dass alles bereitliegt
  await page.reload();
  await expect(page.getByText('Bereit für unterwegs')).toBeVisible({ timeout: 20_000 });

  await context.setOffline(true);
  await expect(flag(page)).toContainText('Offline');
  await page.getByRole('link', { name: 'Spielen: Wie tief ist es bis zur Elbe?' }).click();
  await playEstimate(page, '194');
  await expect(page.getByRole('heading', { name: 'Genau getroffen' })).toBeFocused();
  await expect(flag(page)).toContainText(/Offline, \d+ warten/);
  const afterFirst = await queuedOnDevice(page);
  expect(afterFirst).toBeGreaterThan(0);

  // Seite schließen und ohne Netz neu öffnen
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto('/ort/bastei');
  await expect(reopened.getByRole('heading', { level: 1, name: 'Bastei' })).toBeVisible();
  await expect(reopened.locator('.game-row--done')).toContainText('Erledigt');
  await expect(flag(reopened)).toContainText(`Offline, ${afterFirst} warten`);

  // Weiterspielen: dieselbe Aufgabe noch einmal, mit einem Fehlversuch
  await reopened.getByRole('link', { name: 'Noch einmal: Wie tief ist es bis zur Elbe?' }).click();
  await playEstimate(reopened, '20');
  await expect(reopened.getByText('größer als 20 Meter')).toBeVisible();
  await reopened.getByRole('button', { name: 'Auflösung ansehen' }).click();
  await expect(reopened.getByRole('heading', { name: 'Die Auflösung' })).toBeFocused();
  const queued = await queuedOnDevice(reopened);
  expect(queued).toBeGreaterThan(afterFirst);

  await context.setOffline(false);
  await expect(flag(reopened)).toContainText('Abgeglichen', { timeout: 20_000 });
  expect(await queuedOnDevice(reopened)).toBe(0);

  // Alles aus der Warteschlange plus ein E10 für die Offline-Phase, jedes genau einmal
  const arrived = await eventsOf(group);
  expect(arrived.total).toBe(queued + 1);
  expect(arrived.byType.E10).toBe(1);
  expect(arrived.byType.E1).toBe(1);
  expect(arrived.byType.E3).toBe(2);

  // Ein zweiter Abgleich ändert nichts
  await flag(reopened).click();
  await reopened.getByRole('button', { name: 'Jetzt abgleichen' }).click();
  await expect(flag(reopened)).toContainText('Abgeglichen');
  expect((await eventsOf(group)).total).toBe(queued + 1);
});

test.describe('ohne Service Worker', () => {
  test.use({ serviceWorkers: 'block' });

  test('bricht die Verbindung mitten im Senden ab, entsteht keine Dublette', async ({
    page,
  }, info) => {
    const group = groupFor(info, 1);
    let aborted = 0;
    await page.route('**/api/v1/groups/*/events', async (route) => {
      if (aborted === 0) {
        aborted += 1;
        // Der Server bekommt den Stapel, die Antwort geht unterwegs verloren.
        await route.fetch();
        await route.abort('connectionreset');
        return;
      }
      await route.continue();
    });
    await joinGroup(page, group);
    await page.goto('/ort/bastei/bastei-schaetzfrage');
    await playEstimate(page, '190');
    await expect(page.getByRole('heading', { name: 'Gut geschätzt' })).toBeVisible();
    // E1 Beginn, E3, E4, E7, E8, kein E6 und kein E5, jedes genau einmal. Manche
    // Browser werten den Abbruch als kurze Offline-Phase, dann kommt ein E10 dazu.
    const taskEvents = async () => {
      const { E10: _connectivity, ...rest } = (await eventsOf(group)).byType;
      return rest;
    };
    await expect
      .poll(taskEvents, { timeout: 20_000 })
      .toEqual({ E1: 1, E3: 1, E4: 1, E7: 1, E8: 1 });
    await expect(page.locator('.sync-flag__button')).toContainText('Abgeglichen');
    expect(aborted).toBe(1);
    expect((await eventsOf(group)).byType.E10 ?? 0).toBeLessThanOrEqual(1);
  });

  test('ohne Kernzielgruppe entsteht weder ein Ereignis noch eine Warteschlange', async ({
    page,
  }, info) => {
    const group = groupFor(info, 2);
    const posted: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().includes('/events'))
        posted.push(request.url());
    });
    await joinGroup(page, group, 'AUSSEN');
    await page.goto('/ort/bastei');
    await expect(
      page.getByText('Für eure Klasse werden keine Beobachtungen übertragen.'),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Spielen: Wie tief ist es bis zur Elbe?' }).click();
    await playEstimate(page, '194');
    await expect(page.getByRole('heading', { name: 'Genau getroffen' })).toBeVisible();
    await page.goto('/ort/bastei');
    await expect(page.locator('.game-row--done')).toContainText('Erledigt');
    expect(await queuedOnDevice(page)).toBe(0);
    expect(posted).toEqual([]);
    expect((await eventsOf(group, 'AUSSEN')).total).toBe(0);
  });
});
