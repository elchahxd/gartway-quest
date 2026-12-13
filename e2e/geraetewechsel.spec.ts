import { expect, test, type Browser, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { untilPackageCached } from './helpers/offline.ts';
import { eventsOf, queuedOnDevice } from './helpers/server.ts';
import { teacherWithCopy } from './helpers/teacher.ts';

/**
 * Rückfrage vor Datenverlust (WCAG 3.3.4). „Neues Gerät“ und „Kopie jetzt
 * löschen“ fragen nach. Das bisherige Gerät erfährt mit einer 401, dass der
 * Server nichts mehr von ihm annimmt, zeigt nie „Abgeglichen“ und bietet den
 * Neubeitritt an. Dieselbe Gruppe behält, was wartet, eine andere löscht es
 * erst nach einer Rückfrage.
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
  await untilPackageCached(device);
  await device.context().setOffline(true);
  await expect(flag(device)).toContainText('Offline');
  await device.getByLabel('Eure Schätzung in Meter').fill('194');
  await device.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
  await expect(flag(device)).toContainText(/Offline, \d+ warten/);
}

/** Merkt sich jeden Text des Fähnchens, auch kurze Zwischenstände */
async function watchFlag(page: Page) {
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { gqFlag: string[] }).gqFlag = seen;
    const read = () => {
      const text = document.querySelector('.sync-flag__short')?.textContent ?? '';
      if (text && seen.at(-1) !== text) seen.push(text);
    };
    read();
    new MutationObserver(read).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
}

const flagTexts = (page: Page) =>
  page.evaluate(() => (window as unknown as { gqFlag: string[] }).gqFlag);

/** Lehrkraft lässt für die Gruppe ein neues Gerät zu */
async function releaseDevice(teacher: Page, group: string) {
  await teacher.getByRole('link', { name: 'Gruppen', exact: true }).click();
  await teacher.getByRole('button', { name: `Neues Gerät für ${group}` }).click();
  await teacher
    .getByRole('dialog', { name: `Neues Gerät für ${group}?` })
    .getByRole('button', { name: 'Neues Gerät zulassen' })
    .click();
  await expect(teacher.getByRole('button', { name: `Neues Gerät für ${group}` })).toHaveCount(0);
}

/** Bisheriges Gerät mit wartenden Ereignissen, danach „Neues Gerät“ und wieder Netz */
async function revokedWithWaiting(browser: Browser, baseURL: string | undefined) {
  const teacher = await open(browser, baseURL);
  const device = await open(browser, baseURL);
  const code = await teacherWithCopy(teacher);
  await joinCopy(device, code, 'Eisvogel');
  await playEstimateOffline(device);
  const waiting = await queuedOnDevice(device);
  expect(waiting).toBeGreaterThan(0);
  const arrived = (await eventsOf('Eisvogel', code)).total;
  await releaseDevice(teacher, 'Eisvogel');
  await watchFlag(device);
  await device.context().setOffline(false);
  await expect(flag(device)).toContainText('Neu anmelden', { timeout: 20_000 });
  expect(await flagTexts(device)).not.toContain('Abgeglichen');
  expect(await queuedOnDevice(device)).toBe(waiting);
  return { teacher, device, code, waiting, arrived };
}

test('„Neues Gerät“ und „Kopie jetzt löschen“ fragen nach, Abbrechen ändert nichts', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const teacher = await open(browser, baseURL);
  const device = await open(browser, baseURL);
  const code = await teacherWithCopy(teacher);
  await joinCopy(device, code, 'Eisvogel');

  await teacher.getByRole('link', { name: 'Gruppen', exact: true }).click();
  const newDevice = teacher.getByRole('button', { name: 'Neues Gerät für Eisvogel' });
  const row = teacher.getByRole('row', { name: /Eisvogel/ });
  await expect(row).toContainText('angemeldet');
  await newDevice.click();
  const deviceDialog = teacher.getByRole('dialog', { name: 'Neues Gerät für Eisvogel?' });
  await expect(deviceDialog).toContainText('Was dort noch auf den Abgleich wartet');
  await checkAccessibility(teacher);
  await deviceDialog.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(deviceDialog).toBeHidden();
  await expect(newDevice).toBeFocused();
  await teacher.reload();
  await expect(row).toContainText('angemeldet');
  await newDevice.click();
  await deviceDialog.getByRole('button', { name: 'Neues Gerät zulassen' }).click();
  await expect(newDevice).toHaveCount(0);
  await expect(row).toContainText('frei');

  const remove = teacher.getByRole('button', { name: 'Kopie jetzt löschen' });
  await remove.click();
  const copyDialog = teacher.getByRole('dialog', { name: 'Kopie jetzt löschen?' });
  await expect(copyDialog).toContainText('nimmt der Server nicht mehr an');
  await checkAccessibility(teacher);
  await copyDialog.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(copyDialog).toBeHidden();
  await expect(remove).toBeFocused();
  await teacher.reload();
  await expect(teacher.getByRole('heading', { name: 'Eure eigene Kopie' })).toBeVisible();
  await remove.click();
  await copyDialog.getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(
    teacher.getByRole('heading', { name: 'Beispielklasse mit erfundenen Daten' }),
  ).toBeVisible();
  await expect(teacher.getByRole('heading', { name: 'Eure eigene Kopie' })).toHaveCount(0);
});

test('X-02: nach „Neues Gerät“ zeigt das bisherige Gerät nie „Abgeglichen“, auch ohne wartende Ereignisse', async ({
  browser,
  baseURL,
}) => {
  const teacher = await open(browser, baseURL);
  const device = await open(browser, baseURL);
  const code = await teacherWithCopy(teacher);
  await joinCopy(device, code, 'Eisvogel');
  await device.goto('/ort/bastei');
  await expect(flag(device)).toContainText('Abgeglichen', { timeout: 20_000 });
  await releaseDevice(teacher, 'Eisvogel');

  await device.reload();
  await watchFlag(device);
  await expect(flag(device)).toContainText('Neu anmelden', { timeout: 20_000 });
  await flag(device).click();
  await expect(device.locator('.sync-flag__panel')).toContainText(
    'Der Server nimmt von diesem Gerät nichts mehr an',
  );
  await expect(device.getByRole('button', { name: 'Jetzt abgleichen' })).toHaveCount(0);
  // Auch nach dem Neuladen bleibt es dabei
  await device.reload();
  await watchFlag(device);
  await expect(flag(device)).toContainText('Neu anmelden');
  await device.waitForTimeout(2000);
  expect(await flagTexts(device)).not.toContain('Abgeglichen');
});

test('X-02: dieselbe Gruppe tritt neu bei und behält, was auf dem Gerät wartet', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { device, code, waiting, arrived } = await revokedWithWaiting(browser, baseURL);

  await flag(device).click();
  await expect(device.locator('.sync-flag__panel')).toContainText(
    waiting === 1
      ? 'Ein Ereignis wartet auf dem Gerät'
      : `${waiting} Ereignisse warten auf dem Gerät`,
  );
  await device.getByRole('link', { name: 'Gerät neu anmelden' }).click();
  await expect(device.getByRole('heading', { name: 'Mit Klassencode beitreten' })).toBeFocused();
  await expect(device.getByRole('main')).toContainText('Dieses Gerät war Gruppe Eisvogel');
  await checkAccessibility(device);

  await device.getByLabel('Klassencode', { exact: true }).fill(code);
  await device.getByRole('button', { name: 'Code prüfen' }).click();
  await device.getByRole('radio', { name: 'Eisvogel', exact: true }).check();
  await device.getByRole('button', { name: 'Weiter' }).click();
  await device.getByRole('radio', { name: 'Biber' }).check();
  await device.getByRole('button', { name: 'Beitreten' }).click();
  await expect(device.getByRole('heading', { name: 'Ihr seid Gruppe Eisvogel' })).toBeFocused();
  await expect(device.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => queuedOnDevice(device), { timeout: 20_000 }).toBe(0);
  await expect(flag(device)).toContainText('Abgeglichen');
  expect((await eventsOf('Eisvogel', code)).total).toBeGreaterThan(arrived);
});

test('X-02: eine andere Gruppe löscht, was auf dem Gerät wartet, erst nach einer Rückfrage', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { device, code, waiting, arrived } = await revokedWithWaiting(browser, baseURL);

  await device.goto(`/beitreten?code=${code}`);
  await device.getByRole('button', { name: 'Code prüfen' }).click();
  await device.getByRole('radio', { name: 'Fischotter', exact: true }).check();
  await device.getByRole('button', { name: 'Weiter' }).click();
  await device.getByRole('radio', { name: 'Biber' }).check();
  const join = device.getByRole('button', { name: 'Beitreten' });
  await join.click();
  const dialog = device.getByRole('dialog', { name: 'Gruppe wechseln?' });
  await expect(dialog).toContainText('Stand von Gruppe Eisvogel');
  await expect(dialog).toContainText(/(wartet|warten) noch auf den Abgleich/);
  await checkAccessibility(device);
  await dialog.getByRole('button', { name: 'Zurück' }).click();
  await expect(dialog).toBeHidden();
  await expect(join).toBeFocused();
  expect(await queuedOnDevice(device)).toBe(waiting);

  await join.click();
  await dialog.getByRole('button', { name: 'Wechseln und löschen' }).click();
  await expect(device.getByRole('heading', { name: 'Ihr seid Gruppe Fischotter' })).toBeFocused();
  await expect.poll(() => queuedOnDevice(device)).toBe(0);
  await expect(flag(device)).toContainText('Abgeglichen', { timeout: 20_000 });
  expect((await eventsOf('Eisvogel', code)).total).toBe(arrived);
});
