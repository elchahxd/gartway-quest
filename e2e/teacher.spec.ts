import { expect, test, type Browser, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { chromiumTextParts } from './helpers/textteile.ts';

/**
 * Lehrkräftebereich: öffentliche Beispielklasse, isolierte Kopien,
 * Gruppenverwaltung mit Hinweis beim freien Namen, Freigabe und Beitreten.
 */

async function freshPage(browser: Browser, baseURL: string | undefined): Promise<Page> {
  const context = await browser.newContext({ baseURL, locale: 'de-DE' });
  return context.newPage();
}

async function signIn(page: Page) {
  await page.goto('/lehrkraefte');
  await page.getByRole('button', { name: 'Selbst ausprobieren' }).click();
  await expect(page.getByRole('heading', { name: 'Eure eigene Kopie' })).toBeVisible();
  await expect(page).toHaveURL(/\/lehrkraefte\/klasse\/[0-9a-f-]+\/freigabe$/);
}

async function sampleState(page: Page) {
  const response = await page.request.get('/api/v1/teacher/workspace', {
    headers: { cookie: '' },
  });
  const body = (await response.json()) as {
    classes: Array<{ groups: Array<{ name: string }>; contributions: Array<{ state: string }> }>;
  };
  return {
    groups: body.classes[0]!.groups.map((g) => g.name),
    released: body.classes[0]!.contributions.filter((c) => c.state === 'released').length,
  };
}

test('zwei Besucher: Änderungen in Kopie A sieht weder B noch die Beispielklasse @schnell', async ({
  browser,
  baseURL,
}) => {
  const a = await freshPage(browser, baseURL);
  const b = await freshPage(browser, baseURL);
  const observer = await freshPage(browser, baseURL);
  const before = await sampleState(observer);
  expect(before).toEqual({
    groups: ['Luchs', 'Fischotter', 'Eisvogel', 'Feuersalamander', 'Wanderfalke'],
    released: 3,
  });

  await b.goto('/lehrkraefte');
  await expect(
    b.getByRole('heading', { name: 'Beispielklasse mit erfundenen Daten' }),
  ).toBeVisible();
  await expect(b.getByRole('link', { name: 'Klasse 6b (Beispiel)' })).toBeVisible();
  await checkAccessibility(b);

  await signIn(a);
  const code = (await a.locator('.teacher-join__code').textContent())!.trim();
  expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
  expect(code).not.toBe('MUSTER');
  await expect(a.getByRole('img', { name: /QR-Code zum Beitreten/ })).toBeVisible();
  await checkAccessibility(a);

  const cookies = await a.context().cookies();
  const session = cookies.find((cookie) => cookie.name === 'gq_lehrkraft');
  expect(session).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/api' });

  await a.getByRole('link', { name: 'Gruppen', exact: true }).click();
  await a.getByRole('button', { name: 'Uhu anlegen' }).click();
  await expect(a.getByRole('rowheader', { name: /Uhu/ })).toBeVisible();
  await a.getByRole('button', { name: 'Umbenennen Luchs' }).click();
  await a.getByLabel('Neuer Name für Luchs').fill('Specht');
  await a.getByRole('button', { name: 'Speichern' }).click();
  await expect(a.getByRole('rowheader', { name: /Specht/ })).toBeVisible();
  await checkAccessibility(a);

  await a.getByRole('link', { name: 'Bildbeiträge' }).click();
  await a
    .getByRole('button', { name: /^Widerrufen/ })
    .first()
    .click();
  await expect(a.getByText('Widerrufen', { exact: true })).toBeVisible();
  await checkAccessibility(a);

  await b.reload();
  await b.getByRole('link', { name: 'Klasse 6b (Beispiel)' }).click();
  await b.getByRole('link', { name: 'Gruppen', exact: true }).click();
  await expect(b.getByRole('rowheader', { name: /Luchs/ })).toBeVisible();
  await expect(b.getByRole('rowheader', { name: /Uhu/ })).toHaveCount(0);
  await signIn(b);
  await b.getByRole('link', { name: 'Gruppen', exact: true }).click();
  await expect(b.getByRole('rowheader', { name: /Luchs/ })).toBeVisible();
  await expect(b.getByRole('rowheader', { name: /Specht|Uhu/ })).toHaveCount(0);
  await b.getByRole('link', { name: 'Bildbeiträge' }).click();
  await expect(b.getByText('Freigegeben', { exact: true })).toHaveCount(3);

  expect(await sampleState(observer)).toEqual(before);
});

test('ein frei gewählter Name braucht die Bestätigung des Hinweises', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Gruppen', exact: true }).click();
  await page.getByLabel('Oder ein eigener Name').fill('Sternschnuppe');
  await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Frei gewählter Name' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('keine Namen von Kindern');
  await checkAccessibility(page);
  await dialog.getByRole('button', { name: 'Zurück zur Liste' }).click();
  await expect(page.getByRole('rowheader', { name: /Sternschnuppe/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
  await page.getByRole('button', { name: 'Name ist neutral, speichern' }).click();
  const row = page.getByRole('rowheader', { name: /Sternschnuppe/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText('frei gewählt');
});

test('Fehler hängen am Feld: Klassencode und Gruppennamen tragen aria-invalid und die Meldung', async ({
  page,
}) => {
  await page.goto('/beitreten');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Mit Klassencode beitreten' }),
  ).toBeVisible();
  const code = page.getByRole('textbox', { name: 'Klassencode' });
  await code.fill('ZZZZZZ');
  await expect(code).toHaveValue('ZZZZZZ');
  await page.getByRole('button', { name: 'Code prüfen' }).click();
  await expect(code).toHaveAttribute('aria-invalid', 'true');
  await expect(code).toHaveAccessibleDescription(/Diesen Klassencode gibt es nicht/);

  await signIn(page);
  await page.getByRole('link', { name: 'Gruppen', exact: true }).click();
  const own = page.getByLabel('Oder ein eigener Name');
  await expect(own).not.toHaveAttribute('aria-invalid');
  await own.fill('X');
  await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
  await expect(own).toHaveAttribute('aria-invalid', 'true');
  await expect(own).toHaveAccessibleDescription('Der Name braucht mindestens zwei Zeichen.');

  // Den Namen gibt es schon, das meldet der Server
  await own.fill('Luchs');
  await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
  await expect(own).toHaveAccessibleDescription('Diesen Namen hat schon eine Gruppe der Klasse.');
  await expect(own).toHaveAttribute('aria-invalid', 'true');

  await page.getByRole('button', { name: 'Umbenennen Luchs' }).click();
  const rename = page.getByLabel('Neuer Name für Luchs');
  await expect(rename).not.toHaveAttribute('aria-invalid');
  await rename.fill('Y');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(rename).toHaveAttribute('aria-invalid', 'true');
  await expect(rename).toHaveAccessibleDescription('Der Name braucht mindestens zwei Zeichen.');
  await checkAccessibility(page);
});

test('Klassencode der Kopie: eine Gruppe tritt in einem zweiten Fenster bei', async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page);
  const code = (await page.locator('.teacher-join__code').textContent())!.trim();
  const device = await freshPage(browser, baseURL);
  await device.goto(`/beitreten?code=${code}`);
  await device.getByRole('button', { name: 'Code prüfen' }).click();
  await device.getByRole('radio', { name: 'Wanderfalke', exact: true }).check();
  await device.getByRole('button', { name: 'Weiter' }).click();
  await device.getByRole('radio', { name: 'Wanderfalke', exact: true }).check();
  await device.getByRole('button', { name: 'Beitreten' }).click();
  await expect(device.getByRole('heading', { name: 'Ihr seid Gruppe Wanderfalke' })).toBeVisible();

  await page.getByRole('link', { name: 'Gruppen', exact: true }).click();
  await page.reload();
  const row = page.getByRole('row', { name: /Wanderfalke/ });
  await expect(row).toContainText('angemeldet');
});

test('Freigabe: Klassencode Zeichen für Zeichen, Beitrittslink mit Zweck, benannte Angaben', async ({
  page,
}) => {
  await signIn(page);
  const code = (await page.locator('.teacher-join__code').textContent())!.trim();
  // Der Code steht groß zum Abschreiben und für Screenreader Zeichen für Zeichen,
  // ohne aria-label an einem Absatz
  await expect(page.getByText(code.split('').join(' '), { exact: true })).toHaveCount(1);
  await expect(page.locator('p[aria-label]')).toHaveCount(0);
  // Der Link nennt seinen Zweck, die Adresse steht als Text daneben
  const link = page.getByRole('link', { name: 'Beitrittsseite öffnen' });
  await expect(link).toHaveAttribute('href', new RegExp(`/beitreten\\?code=${code}$`));
  const address = page.locator('.teacher-join__url');
  await expect(address).toHaveText(new RegExp(`/beitreten\\?code=${code}$`));
  await expect(address.getByRole('link')).toHaveCount(0);
  // Die Angaben der Freigabe bilden eine benannte Gruppe
  await expect(page.getByRole('group', { name: 'Angaben zur Questfreigabe' })).toBeVisible();
  await checkAccessibility(page);
});

test('Ablauf der Freigabe: zwischen Zeit und Schritt steht ein Wortabstand', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Die Textteile des Barrierebaums liefert nur Chromium.');
  // NVDA mit Chrome las „0 bis 20 Min.Einstieg“ als „0 bis 20 Min Punkt Einstieg“
  await signIn(page);
  await expect(page.locator('.teacher-plan__steps li').first()).toBeVisible();
  const steps = (await chromiumTextParts(page, 'listitem')).filter((text) => / Min\./.test(text));
  expect(steps.length).toBeGreaterThan(0);
  for (const text of steps) expect(text).toMatch(/Min\.\s\S/);
});

test('Questfreigabe: fehlende Bezeichnung und fehlende Orte hängen am Feld', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Lerngruppen', exact: true }).click();
  await page.getByRole('link', { name: 'Neue Lerngruppe' }).click();
  const label = page.getByLabel('Bezeichnung der Lerngruppe');
  await expect(label).not.toHaveAttribute('aria-invalid');
  await page.getByRole('button', { name: 'Lerngruppe anlegen' }).click();
  await expect(label).toHaveAttribute('aria-invalid', 'true');
  await expect(label).toHaveAccessibleDescription('Gebt der Lerngruppe eine Bezeichnung.');

  await label.fill('Klasse 5b');
  await page.getByRole('button', { name: 'Lerngruppe anlegen' }).click();
  const places = page.getByRole('group', { name: 'Freigegebene Orte' });
  await expect(places).toHaveAccessibleDescription('Wählt mindestens einen Ort.');
  await expect(page.getByRole('checkbox', { name: /Bastei/ })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(label).not.toHaveAttribute('aria-invalid');
  await checkAccessibility(page);
});

test('Questfreigabe: neue Lerngruppe mit Orten, Zeitbudget und Einwilligung', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Lerngruppen', exact: true }).click();
  await page.getByRole('link', { name: 'Neue Lerngruppe' }).click();
  await page.getByLabel('Bezeichnung der Lerngruppe').fill('Klasse 5a');
  await page.getByRole('checkbox', { name: /Bastei/ }).check();
  await page.getByRole('radio', { name: /Unterrichtsstunde/ }).check();
  await page.getByRole('switch', { name: 'Werkstatt-Modus' }).click();
  await page
    .getByRole('checkbox', { name: /Die Einwilligungen der Erziehungsberechtigten liegen vor/ })
    .check();
  await checkAccessibility(page);
  await page.getByRole('button', { name: 'Lerngruppe anlegen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Klasse 5a' })).toBeVisible();
  await page.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
  await expect(page.locator('.teacher-join__code')).toHaveText(/^[A-HJKMNP-Z2-9]{6}$/);
  await expect(page.getByRole('switch', { name: 'Werkstatt-Modus' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
});
