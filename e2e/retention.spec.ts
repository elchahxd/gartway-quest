import { expect, test, type Browser, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { teacherWithCopy } from './helpers/teacher.ts';

/**
 * Löschfristen auf dem Gerät: Nach Ablauf entfernt das Gerät beim
 * nächsten Öffnen alle Daten der Gruppe, auch ohne Netz. Nach dem Löschen
 * einer Gruppe (F8) und nach „Quest abschließen“ beim nächsten Kontakt.
 * Ausstehende Ereignisse legen auf dem Server nichts neu an.
 */

const flag = (page: Page) => page.locator('.sync-flag__button');

async function open(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({ baseURL, locale: 'de-DE' });
  return context.newPage();
}

async function joinCopy(device: Page, code: string, group: string) {
  await device.goto(`/beitreten?code=${code}`);
  await device.getByRole('button', { name: 'Code prüfen' }).click();
  await device.getByRole('radio', { name: group, exact: true }).check();
  await device.getByRole('button', { name: 'Weiter' }).click();
  await device.getByRole('radio', { name: 'Biber' }).check();
  await device.getByRole('button', { name: 'Beitreten' }).click();
  await expect(device.getByRole('heading', { name: `Ihr seid Gruppe ${group}` })).toBeVisible();
}

async function playEstimateOffline(device: Page) {
  await device.goto('/ort/bastei/bastei-schaetzfrage');
  await expect(flag(device)).toContainText('Abgeglichen', { timeout: 20_000 });
  // Ohne Netz öffnet nur der Service Worker die App, samt zwischengespeichertem Paket.
  await device.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  await device.waitForFunction(async () => {
    const cache = await caches.open('gartway-quest-pakete-v1');
    const keys = await cache.keys();
    return keys.some((request) => /\/pakete\/was-ist-saechsisch-/.test(request.url));
  });
  await device.context().setOffline(true);
  await expect(flag(device)).toContainText('Offline');
  await device.getByLabel('Eure Schätzung in Meter').fill('194');
  await device.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
  await expect(flag(device)).toContainText(/Offline, \d+ warten/);
}

/** Anzahl der Einträge je Speicher der App in IndexedDB */
function storedOnDevice(page: Page) {
  return page.evaluate(
    () =>
      new Promise<Record<string, number>>((resolve, reject) => {
        const request = indexedDB.open('gartway-quest');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const names = [...db.objectStoreNames];
          const tx = db.transaction(names);
          const counts: Record<string, number> = {};
          for (const name of names) {
            const read = tx.objectStore(name).count();
            read.onsuccess = () => (counts[name] = read.result);
          }
          tx.oncomplete = () => {
            db.close();
            resolve(counts);
          };
        };
      }),
  );
}

const EMPTY = { access: 0, progress: 0, queue: 0, meta: 0 };

test('nach Ablauf entfernt das Gerät beim nächsten Öffnen alles, auch ohne Netz', async ({
  browser,
  baseURL,
}) => {
  const teacher = await open(browser, baseURL);
  const device = await open(browser, baseURL);
  const code = await teacherWithCopy(teacher);
  await joinCopy(device, code, 'Wanderfalke');
  await playEstimateOffline(device);
  const before = await storedOnDevice(device);
  expect(before.access).toBe(1);
  expect(before.queue).toBeGreaterThan(0);

  // Die Kopie läuft 24 Stunden. Die Uhr des Geräts steht danach, das Netz bleibt aus.
  const context = device.context();
  await device.close();
  await context.clock.install({ time: new Date(Date.now() + 25 * 60 * 60 * 1000) });
  const reopened = await context.newPage();
  await reopened.goto('/ort/bastei');
  await expect(reopened.getByRole('heading', { level: 1, name: 'Bastei' })).toBeVisible();
  await expect.poll(() => storedOnDevice(reopened)).toEqual(EMPTY);
  await expect(reopened.locator('.game-row--done')).toHaveCount(0);
});

test('nach dem Löschen der Gruppe entfernt das Gerät beim nächsten Kontakt alles, ohne zu senden', async ({
  browser,
  baseURL,
}) => {
  const teacher = await open(browser, baseURL);
  const device = await open(browser, baseURL);
  const code = await teacherWithCopy(teacher);
  await joinCopy(device, code, 'Wanderfalke');
  await playEstimateOffline(device);
  const sent: string[] = [];
  device.on('response', (response) => {
    if (response.url().includes('/events')) sent.push(`${response.status()}`);
  });

  await teacher.getByRole('link', { name: 'Wanderfalke' }).click();
  await teacher.getByRole('button', { name: 'Gruppe löschen' }).click();
  await teacher.getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(teacher.getByText('Gruppe Wanderfalke ist gelöscht')).toBeVisible();

  await device.context().setOffline(false);
  await expect.poll(() => storedOnDevice(device), { timeout: 20_000 }).toEqual(EMPTY);
  // Das Gerät fragt zuerst nach seiner Sitzung, erfährt von der Löschung und sendet nichts.
  expect(sent.filter((status) => status.startsWith('2'))).toEqual([]);
  await device.goto('/beitreten');
  await expect(device.getByRole('button', { name: 'Code prüfen' })).toBeVisible();
});

test('Quest abschließen: Löschdatum sichtbar, Geräte verlieren beim nächsten Kontakt den Zugang', async ({
  browser,
  baseURL,
}) => {
  const teacher = await open(browser, baseURL);
  const device = await open(browser, baseURL);
  const code = await teacherWithCopy(teacher);
  await joinCopy(device, code, 'Wanderfalke');
  await expect(teacher.locator('.teacher-retention')).toContainText(
    /Alle Daten dieser Lerngruppe werden spätestens am \d+\. \S+ \d{4} gelöscht\./,
  );

  await teacher.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
  await teacher.getByRole('button', { name: 'Quest abschließen' }).click();
  const dialog = teacher.getByRole('dialog', { name: /Quest für .* abschließen\?/ });
  await expect(dialog).toContainText('zwölf Wochen, höchstens bis zum Ende des Schuljahres');
  await checkAccessibility(teacher);
  await dialog.getByRole('button', { name: 'Jetzt abschließen' }).click();
  await expect(teacher.getByText('Quest abgeschlossen').first()).toBeVisible();
  await expect(teacher.getByRole('button', { name: 'Freigabe speichern' })).toHaveCount(0);
  await expect(teacher.locator('.teacher-retention')).toContainText('Geräte senden nichts mehr');

  await device.reload();
  await expect.poll(() => storedOnDevice(device), { timeout: 20_000 }).toEqual(EMPTY);
});
