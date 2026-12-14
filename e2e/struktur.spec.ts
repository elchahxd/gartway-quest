import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { paragraphsAsHeadings, structureProblems } from './helpers/struktur.ts';
import { placeGames, solveGame } from './helpers/solve.ts';
import { teacherWithCopy } from './helpers/teacher.ts';

/**
 * Aufbau, Namen und Sprunglinks: was vnu, HTMLCS, IBM und die experimentelle
 * axe-Regel `p-as-heading` im Prüfbericht fanden, hier je Befund als Prüfung
 * des DOM. Die Tabulatorfolge aller Ansichten prüft `e2e/tabulatorfolge.spec.ts`,
 * Klassencode, Beitrittslink und die Gruppe der Freigabe `e2e/teacher.spec.ts`.
 */

// Der Service Worker beantwortete Abrufe sonst selbst, und `page.route` sähe sie nicht
test.use({ serviceWorkers: 'block' });

interface PlaceJson {
  name: string;
  region: string;
  qrId: string;
}

function place(id: string): PlaceJson {
  return JSON.parse(
    readFileSync(
      new URL(`../content/was-ist-saechsisch/places/${id}.json`, import.meta.url),
      'utf8',
    ),
  ) as PlaceJson;
}

/** In Firefox läuft axe nicht, dort prüft der Test nur die Überschriften */
async function expectNoParagraphHeadings(page: Page, state: string) {
  const found = await paragraphsAsHeadings(page);
  if (found) expect(found, state).toEqual([]);
}

async function open(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
}

test('Galeriewand: Sprunglink über die Bedienelemente zu den Bildern', async ({ page }) => {
  for (const path of ['/galerie', '/galerie?wand=noch-keine-bilder']) {
    await open(page, path, /^Galeriewand/);
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Zum Inhalt springen' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    const target = page.locator('#bilder');
    await expect(target).toBeFocused();
    // Das Ziel liegt hinter allen Bedienelementen der Wand
    const behind = await target.evaluate((element) =>
      [...document.querySelectorAll('.wall__control')].every(
        (control) =>
          (control.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      ),
    );
    expect(behind, path).toBe(true);
  }
});

test('Puzzle: jede ID nur einmal, in Start, Fehlversuch und Abschluss', async ({ page }) => {
  for (const placeId of ['bastei', 'bautzen']) {
    const game = placeGames(placeId).find((entry) => entry.format === 'puzzle')!;
    await open(page, `/ort/${placeId}/${game.id}`, game.title.standard);
    expect(await structureProblems(page), `${game.id}, Start`).toEqual([]);
    await page.getByRole('button', { name: 'Bild prüfen' }).click();
    await expect(page.locator('.minigame__feedback')).toContainText('Versuch 1 von 3');
    expect(await structureProblems(page), `${game.id}, Fehlversuch`).toEqual([]);
    await page.getByRole('button', { name: 'Weiter versuchen' }).click();
    await solveGame(page, game);
    await expect(page.locator('.puzzle__solved svg')).toBeVisible();
    expect(await structureProblems(page), `${game.id}, Abschluss`).toEqual([]);
  }
});

test('Freigabe, Rückfrage vor dem Abschluss und neue Lerngruppe ohne Fehler im Aufbau', async ({
  page,
}) => {
  await teacherWithCopy(page);
  const sections = page.getByRole('navigation', { name: 'Bereiche der Lerngruppe' });
  await sections.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
  await expect(page.locator('.teacher-join__code')).toBeVisible();
  expect(await structureProblems(page), 'Freigabe').toEqual([]);
  await page.getByRole('button', { name: 'Quest abschließen' }).click();
  await expect(page.getByRole('dialog', { name: /^Quest für .+ abschließen\?$/ })).toBeVisible();
  expect(await structureProblems(page), 'Rückfrage vor dem Abschluss').toEqual([]);
  await page.keyboard.press('Escape');
  await open(page, '/lehrkraefte/neu', 'Neue Lerngruppe');
  expect(await structureProblems(page), 'neue Lerngruppe').toEqual([]);
});

test('Überschriften statt fetter Absätze: Gewinn, leere Wand, Wand ohne Verbindung, Bildbeiträge', async ({
  page,
}) => {
  const game = placeGames('bastei').find((entry) => entry.format === 'puzzle')!;
  await open(page, `/ort/bastei/${game.id}`, game.title.standard);
  const reward = page.locator('.play-page__reward');
  const name = (await reward.locator('.play-page__reward-name').textContent())!.trim();
  await expect(reward.getByRole('heading', { level: 3, name, exact: true })).toBeVisible();
  await expectNoParagraphHeadings(page, 'Spiel');

  await open(page, '/galerie?wand=noch-keine-bilder', /^Galeriewand/);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Noch hängt hier kein Bild.' }),
  ).toBeVisible();
  await expectNoParagraphHeadings(page, 'leere Galeriewand');

  await page.route('**/api/v1/contributions**', (route) => route.abort());
  await open(page, '/galerie', /^Galeriewand/);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Die Wand wartet auf Verbindung.' }),
  ).toBeVisible();
  await expectNoParagraphHeadings(page, 'Galeriewand ohne Verbindung');
  await page.unroute('**/api/v1/contributions**');

  await teacherWithCopy(page);
  await page
    .getByRole('navigation', { name: 'Bereiche der Lerngruppe' })
    .getByRole('link', { name: 'Bildbeiträge' })
    .click();
  const cards = page.locator('.teacher-contribution');
  await expect(cards.first()).toBeVisible();
  for (const card of await cards.all()) {
    await expect(card.getByRole('heading', { level: 3, name: /^Gruppe / })).toBeVisible();
  }
  await expectNoParagraphHeadings(page, 'Bildbeiträge');
});

test('QR-Druckbogen: jeder Code mit Namen, die Orte auch als Text', async ({ page }) => {
  await open(page, '/lehrkraefte/qr-codes', 'QR-Codes der Orte');
  const sheet = page.getByRole('img', { name: /Druckbogen mit 4 QR-Codes/ });
  await expect(sheet).toBeVisible();
  const places = ['bastei', 'freiberg', 'bautzen', 'meissen'].map(place);
  const codes = await sheet
    .locator('svg svg')
    .evaluateAll((svgs) => svgs.map((svg) => svg.getAttribute('aria-label')));
  expect(codes).toEqual(places.map((entry) => `QR-Code für ${entry.name}`));
  const list = page.getByRole('list', { name: 'Orte auf dem Bogen' });
  await expect(list).toBeVisible();
  await expect(list.getByRole('listitem')).toHaveText(
    places.map((entry) => `${entry.name}, ${entry.region}, Kennung ${entry.qrId}`),
  );
  expect(await structureProblems(page)).toEqual([]);
});

test('Gruppenansicht: Legende der Herkunftskürzel sichtbar auf der Seite', async ({ page }) => {
  await teacherWithCopy(page);
  await page.getByRole('link', { name: 'Fischotter' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Gruppe Fischotter' })).toBeVisible();
  const used = await page
    .locator('.dashboard-origin abbr')
    .evaluateAll((codes) => [
      ...new Map(codes.map((code) => [code.textContent!, code.getAttribute('title')!])),
    ]);
  expect(used.length).toBeGreaterThan(0);
  const legend = page.getByRole('region', { name: 'Herkunft der Aussagen' });
  await expect(legend).toBeVisible();
  for (const [code, description] of used) {
    const term = legend.locator('dt', { hasText: new RegExp(`^${code}$`) });
    await expect(term).toBeVisible();
    await expect(term.locator('xpath=following-sibling::dd[1]')).toHaveText(description);
  }
  expect(await structureProblems(page)).toEqual([]);
});

test('Verschiedene Wege: jede Infoseite trägt „Weitere Seiten“, die Illustrationen hängen an „Über diese Demo“', async ({
  page,
}) => {
  for (const path of [
    '/ueber',
    '/impressum',
    '/datenschutz',
    '/barrierefreiheit',
    '/illustrationen',
  ]) {
    await page.goto(path);
    await expect(page.locator('#inhalt h1')).toBeVisible();
    const links = page.getByRole('navigation', { name: 'Weitere Seiten' });
    await expect(links, path).toBeVisible();
    await expect(links.getByRole('link')).toHaveText([
      'Über diese Demo',
      'Impressum',
      'Datenschutz',
      'Barrierefreiheit',
    ]);
  }
  await page.goto('/ueber');
  await page.getByRole('main').getByRole('link', { name: 'Illustrationen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Illustrationen' })).toBeVisible();
});
