import { expect, test, type Browser, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { teacherWithCopy } from './helpers/teacher.ts';

/**
 * Dashboard: Lehrkraft und Gruppengerät in zwei Browserkontexten. Die neue
 * Station erscheint ohne Neuladen, auch nach einer unterbrochenen Verbindung.
 */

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

test('die neue Station erscheint ohne Neuladen, auch nach unterbrochener Verbindung @schnell', async ({
  browser,
  baseURL,
}) => {
  const teacher = await open(browser, baseURL);
  const device = await open(browser, baseURL);
  const code = await teacherWithCopy(teacher);
  await checkAccessibility(teacher);
  const row = teacher.locator('tr[data-group="Wanderfalke"]');
  await expect(row).toContainText('noch nicht beigetreten');
  let reloads = 0;
  teacher.on('framenavigated', (frame) => {
    if (frame === teacher.mainFrame()) reloads += 1;
  });

  await joinCopy(device, code, 'Wanderfalke');
  await expect(row).toContainText('beigetreten, noch nicht begonnen');
  await device.goto('/ort/bastei/bastei-schaetzfrage');
  await device.getByLabel('Eure Schätzung in Meter').fill('194');
  await device.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
  await expect(row).toContainText('Bastei, An der Aussicht');
  await expect(teacher.locator('.dashboard-place', { hasText: 'Bastei' })).toContainText(
    'Wanderfalke',
  );

  // Verbindung der Lehrkraft unterbrochen, die Gruppe spielt an der nächsten Station weiter
  await teacher.context().setOffline(true);
  await expect(teacher.locator('.dashboard-status')).toContainText('Verbindung unterbrochen', {
    timeout: 15_000,
  });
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

test('Gruppenansicht und Kompetenzraster mit Herkunft, Einordnung durch die Lehrkraft', async ({
  page,
}) => {
  await teacherWithCopy(page);
  await page.getByRole('link', { name: 'Fischotter' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gruppe Fischotter' })).toBeVisible();
  await expect(page.getByText(/bewertet nicht und schlägt keine Stufe vor/)).toBeVisible();
  const area = (name: string) =>
    page.locator('.teacher-card', { has: page.getByRole('heading', { name, exact: true }) });
  const origins = (name: string) => area(name).locator('.dashboard-origin abbr').allTextContents();
  // Teamleistung aus E1 und E2, Problemlösung aus E3 bis E6, Beteiligung aus E7 und E8
  await expect(area('Teamleistung')).toContainText('6 Stationen begonnen und 6 abgeschlossen');
  expect(new Set(await origins('Teamleistung'))).toEqual(new Set(['E1', 'E2']));
  expect(await origins('Problemlösung')).toContain('E3');
  for (const type of await origins('Problemlösung')) {
    expect(['E3', 'E4', 'E5', 'E6']).toContain(type);
  }
  await expect(area('Beteiligung')).toContainText('gemeinsam entschieden');
  await expect(area('Beteiligung')).toContainText('Eingaben kamen von allen drei Positionen');
  expect(new Set(await origins('Beteiligung'))).toEqual(new Set(['E7', 'E8']));
  // E9 und E10 nur als Hinweis zum Kontext, getrennt von den drei Bereichen
  await expect(page.getByRole('group', { name: 'Hinweise zum Kontext' })).toContainText(
    'keine Beobachtung zu Teamleistung',
  );
  expect(await page.locator('.dashboard-context .dashboard-origin abbr').allTextContents()).toEqual(
    ['E9', 'E10'],
  );
  const select = page.getByLabel('Einordnung für Wie tief ist es bis zur Elbe?');
  await expect(select).toHaveValue('');
  await checkAccessibility(page);
  await select.selectOption({ label: 'Anwenden' });
  await expect(select).toHaveValue('application');
  const cell = select.locator('xpath=ancestor::td[1]');
  await cell.getByRole('button', { name: /Einordnung speichern/ }).click();
  await expect(cell.getByRole('status')).toHaveText('Einordnung gespeichert.');
  await page.reload();
  await expect(page.getByLabel('Einordnung für Wie tief ist es bis zur Elbe?')).toHaveValue(
    'application',
  );
});

test('Einordnung: die Auswahl ändert nur den Entwurf, gespeichert wird mit dem Knopf', async ({
  page,
}) => {
  await teacherWithCopy(page);
  await page.getByRole('link', { name: 'Fischotter' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gruppe Fischotter' })).toBeVisible();
  const task = 'Die Brücke aus Stein';
  const select = page.getByLabel(`Einordnung für ${task}`);
  const save = page.getByRole('button', { name: `Einordnung speichern für ${task}`, exact: true });
  const saved: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'PUT' && request.url().includes('/assessments')) {
      saved.push(request.postData() ?? '');
    }
  });
  await expect(select).toHaveValue('');
  // Mit Pfeiltasten durch die Werte gehen speichert nichts und behält den Fokus
  await select.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await select.selectOption({ label: 'Anwenden' });
  await expect(select).toHaveValue('application');
  await expect(select).toBeEnabled();
  await expect(select).toBeFocused();
  await expect(save).toHaveAttribute('aria-disabled', 'false');
  expect(saved).toEqual([]);

  await save.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Einordnung gespeichert.' })).toHaveCount(
    1,
  );
  await expect(save).toBeFocused();
  await expect(save).toHaveAttribute('aria-disabled', 'true');
  expect(saved.map((body) => JSON.parse(body) as { level: string })).toEqual([
    expect.objectContaining({ level: 'application' }),
  ]);
  await page.reload();
  await expect(page.getByLabel(`Einordnung für ${task}`)).toHaveValue('application');
});

test('in der Beispielklasse lässt sich nichts einordnen', async ({ page }) => {
  await page.goto('/lehrkraefte');
  await page.getByRole('link', { name: 'Klasse 6b (Beispiel)' }).click();
  await expect(page.locator('tr[data-group="Eisvogel"]')).toContainText(
    'Bastei, Auf der Basteibrücke',
  );
  await page.getByRole('link', { name: 'Wanderfalke' }).click();
  await expect(page.getByText('Dazu liegt keine Beobachtung vor.').first()).toBeVisible();
  await expect(page.getByLabel('Einordnung für Wie tief ist es bis zur Elbe?')).toBeDisabled();
  await checkAccessibility(page);
});

test('angehalten bleibt die Übersicht stehen, bis die Lehrkraft weiter aktualisiert', async ({
  browser,
  baseURL,
}) => {
  const teacher = await open(browser, baseURL);
  const device = await open(browser, baseURL);
  const code = await teacherWithCopy(teacher);
  const row = teacher.locator('tr[data-group="Wanderfalke"]');
  await joinCopy(device, code, 'Wanderfalke');
  await expect(row).toContainText('beigetreten, noch nicht begonnen');

  await teacher.getByRole('button', { name: 'Aktualisierung anhalten' }).click();
  await expect(teacher.locator('.dashboard-status')).toContainText('Angehalten');
  await device.goto('/ort/bastei/bastei-schaetzfrage');
  await device.getByLabel('Eure Schätzung in Meter').fill('194');
  await device.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
  await expect(device.locator('.sync-flag__button')).toContainText('Abgeglichen', {
    timeout: 20_000,
  });
  // Der Kanal meldet die Station, die angehaltene Übersicht zeigt sie nicht
  await teacher.waitForTimeout(3000);
  await expect(row).toContainText('beigetreten, noch nicht begonnen');

  await teacher.getByRole('button', { name: 'Weiter aktualisieren' }).click();
  await expect(row).toContainText('Bastei, An der Aussicht');
  await expect(teacher.locator('.dashboard-status')).toContainText('Aktuell');
  await checkAccessibility(teacher);
});
