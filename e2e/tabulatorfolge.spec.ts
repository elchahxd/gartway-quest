import { expect, test, type Page } from '@playwright/test';
import { FULL_CLASS, groupFor, joinGroup } from './helpers/server.ts';
import { placeGames, solveGame } from './helpers/solve.ts';
import { PUBLIC_VIEWS } from './helpers/views.ts';

/**
 * Tabulatorfolge je Ansicht. Der Test drückt vom Anfang der Seite an die
 * Tabulatortaste, bis der Fokus die Seite verlässt oder wieder vorn steht, und
 * hält jede Station mit Rolle und Namen fest. Die Folge liegt je Engine unter
 * `e2e/tabulatorfolge.spec.ts-snapshots/` und wird mit jedem Lauf verglichen.
 * Jede Station muss sichtbar sein, gleiche Namen dürfen nicht überwiegen, und
 * die erste ist der Sprunglink zum Inhalt. Nach einer gewollten Änderung neu
 * aufzeichnen:
 *
 *   pnpm exec playwright test tabulatorfolge --update-snapshots
 */

const VIEWS: Array<[string, string, string | RegExp]> = [
  ['karte', '/', 'Was ist sächsisch?'],
  ['karte-liste', '/?ansicht=liste', 'Was ist sächsisch?'],
  ['schaetzfrage', '/ausprobieren/bastei', 'Wie tief ist es bis zur Elbe?'],
  ['studio-vorbereitet', '/ausprobieren/studio', 'Euer Bild'],
  ['ort-bastei', '/ort/bastei', 'Bastei'],
  ['puzzle', '/ort/bastei/bastei-puzzle', 'Die Brücke aus Stein'],
  ['zeitstrahl', '/ort/bastei/bastei-zeitstrahl', /./],
  ['zuordnen', '/ort/bautzen/bautzen-zuordnen', /./],
  ['dilemma', '/ort/bastei/bastei-dilemma', /./],
  ['kiste', '/kiste', 'Eure Sammelkiste'],
  ['galeriewand', '/galerie', /^Galeriewand/],
  ['beitreten', '/beitreten', /./],
  ['barrierefreiheit', '/barrierefreiheit', /Barrierefreiheit/],
  ['unbekannte-adresse', '/gibt-es-nicht', 'Diese Seite gibt es hier nicht'],
  ['lehrkraefte', '/lehrkraefte', 'Lerngruppen'],
];

/** Rolle und Name des fokussierten Elements, wie Playwright den Barrierebaum liest */
async function focused(page: Page): Promise<string | undefined> {
  const isBody = await page.evaluate(
    () => !document.activeElement || document.activeElement === document.body,
  );
  if (isBody) return undefined;
  const snapshot = await page.locator(':focus').ariaSnapshot();
  // Nur die erste Zeile: Rolle und Name, ohne Inhalt. Uhrzeiten wechseln je Lauf.
  return snapshot
    .split('\n')[0]!
    .replace(/^- /, '')
    .replace(/:$/, '')
    .replace(/\b\d{1,2}:\d{2}\b/g, 'hh:mm');
}

async function record(page: Page, limit = 200): Promise<string[]> {
  // Vom Anfang des Dokuments aus, auch wenn die Ansicht den Fokus selbst setzt,
  // etwa auf ihre Überschrift: ein vorübergehender Anker vor allem anderen
  await page.evaluate(() => {
    const anchor = document.createElement('div');
    anchor.tabIndex = -1;
    document.body.prepend(anchor);
    anchor.focus();
    anchor.addEventListener('blur', () => anchor.remove(), { once: true });
  });
  const steps: string[] = [];
  for (let step = 0; step < limit; step += 1) {
    await page.keyboard.press('Tab');
    const current = await focused(page);
    if (!current || (steps.length > 0 && current === steps[0])) return steps;
    await expect(page.locator(':focus'), `Station ${step + 1}: ${current}`).toBeVisible();
    steps.push(current);
  }
  throw new Error(`Nach ${limit} Stationen steht der Fokus noch immer in der Seite.`);
}

for (const [name, path, heading] of VIEWS) {
  test(`Tabulatorfolge ${name}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const steps = await record(page);
    // Die erste Station springt über Kopfleiste und Bedienelemente zum Inhalt
    expect(steps[0]).toBe('link "Zum Inhalt springen"');
    const repeated = steps.filter((step, index) => steps.indexOf(step) !== index);
    // Gleich benannte Elemente dürfen mehrfach vorkommen, etwa „Spielen“ je Station,
    // aber nicht so oft, dass der Fokus im Kreis liefe
    expect(repeated.length, repeated.join('\n')).toBeLessThan(steps.length / 2);
    expect(steps.join('\n') + '\n').toMatchSnapshot(`${name}.txt`);
  });
}

/** Vom Anfang der Seite: Die erste Station ist der Sprunglink */
async function expectSkipFirst(page: Page, where: string) {
  await expect(page.locator('#inhalt h1').first(), where).toBeVisible();
  await page.evaluate(() => {
    const anchor = document.createElement('div');
    anchor.tabIndex = -1;
    document.body.prepend(anchor);
    anchor.focus();
    anchor.addEventListener('blur', () => anchor.remove(), { once: true });
  });
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Zum Inhalt springen' }),
    `${where}: erste Station`,
  ).toBeFocused();
}

test('der Sprunglink ist in jeder Ansicht die erste Station', async ({ page }, info) => {
  test.setTimeout(240_000);
  const games = [
    ...['bastei', 'freiberg', 'bautzen'].flatMap((place) => placeGames(place)),
    ...placeGames('meissen'),
  ];
  for (const [path] of PUBLIC_VIEWS) {
    await page.goto(path);
    await expectSkipFirst(page, path);
  }
  for (const game of games) {
    const path = `/ort/${game.id.split('-')[0]}/${game.id}`;
    await page.goto(path);
    await expectSkipFirst(page, path);
  }

  // Lehrkräftebereich: Lerngruppen, neue Lerngruppe, Druckbogen, Werkstatt, Bereiche, Gruppe, Bericht
  for (const path of [
    '/lehrkraefte',
    '/lehrkraefte/neu',
    '/lehrkraefte/qr-codes',
    '/lehrkraefte/werkstatt',
    '/lehrkraefte/werkstatt/bogen',
  ]) {
    await page.goto(path);
    await expectSkipFirst(page, path);
  }
  const classPath = await page
    .goto('/lehrkraefte')
    .then(() => page.locator('a[href^="/lehrkraefte/klasse/"]').first().getAttribute('href'));
  const classId = /\/klasse\/([0-9a-f-]+)/.exec(classPath!)![1]!;
  for (const section of ['uebersicht', 'freigabe', 'gruppen', 'beitraege']) {
    const path = `/lehrkraefte/klasse/${classId}/${section}`;
    await page.goto(path);
    await expectSkipFirst(page, path);
  }
  await page.goto(`/lehrkraefte/klasse/${classId}/uebersicht`);
  const groupPath = await page
    .locator(`a[href^="/lehrkraefte/klasse/${classId}/gruppe/"]`)
    .first()
    .getAttribute('href');
  for (const path of [groupPath!, `${groupPath!}/bericht`]) {
    await page.goto(path);
    await expectSkipFirst(page, path);
  }

  // Mit beigetretener Gruppe: Begrüßung, Sammelkiste und Studio
  await joinGroup(page, groupFor(info, 5), FULL_CLASS);
  await expectSkipFirst(page, 'Begrüßung nach dem Beitreten');
  for (const path of ['/kiste', '/studio']) {
    await page.goto(path);
    await expectSkipFirst(page, path);
  }
});

/**
 * Auf schmalen Geräten folgt der Fokus der sichtbaren Folge von oben nach
 * unten (WCAG 2.4.3): Keine Station liegt ganz über der vorigen.
 */
async function expectFocusTopDown(page: Page, where: string) {
  await page.locator('#inhalt').evaluate((main) => {
    const anchor = document.createElement('div');
    anchor.tabIndex = -1;
    main.prepend(anchor);
    anchor.focus();
    anchor.addEventListener('blur', () => anchor.remove(), { once: true });
  });
  const boxes: Array<{ name: string; top: number; bottom: number }> = [];
  for (let step = 0; step < 80; step += 1) {
    await page.keyboard.press('Tab');
    const box = await page.evaluate(() => {
      const active = document.activeElement as HTMLElement | null;
      if (!active || !document.getElementById('inhalt')!.contains(active)) return null;
      const rect = active.getBoundingClientRect();
      return {
        name: (active.getAttribute('aria-label') ?? active.textContent ?? '').trim().slice(0, 60),
        top: rect.top + window.scrollY,
        bottom: rect.bottom + window.scrollY,
      };
    });
    if (!box) break;
    boxes.push(box);
  }
  expect(boxes.length, `${where}: Stationen im Inhalt`).toBeGreaterThan(1);
  for (const [index, box] of boxes.entries()) {
    if (index === 0) continue;
    const before = boxes[index - 1]!;
    expect(box.bottom > before.top, `${where}: „${box.name}“ liegt über „${before.name}“`).toBe(
      true,
    );
  }
}

test.describe('Lesefolge auf schmalen Geräten', () => {
  test.use({ viewport: { width: 360, height: 780 } });

  test('Liste der Orte: erst die Lesefläche, dann die Orte', async ({ page }) => {
    await page.goto('/?ansicht=liste');
    await expect(page.getByRole('heading', { level: 1, name: 'Was ist sächsisch?' })).toBeVisible();
    await expectFocusTopDown(page, 'Liste der Orte');
  });

  /**
   * Der Gewinn steht als Leiste über der Aufgabe, damit seine Aktion nach dem
   * Gewinn sichtbar ist. In der Folge kommt sie nach dem Ergebnis, dorthin geht
   * der Fokus nach dem Gewinn (Entscheidung vom 2026-12-14).
   */
  test('Schnellweg nach dem Gewinn: die Aktion ist sichtbar und folgt auf das Ergebnis', async ({
    page,
  }) => {
    const estimate = placeGames('bastei').find((game) => game.id === 'bastei-schaetzfrage')!;
    await page.goto('/ausprobieren/bastei');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Wie tief ist es bis zur Elbe?' }),
    ).toBeVisible();
    await solveGame(page, estimate);
    await expect(page.locator('.play-page__reward--won')).toBeVisible();
    const action = page.locator('.play-page__reward-action').getByRole('link');
    await expect(action).toBeInViewport();
    const inTask = () =>
      page.evaluate(() => Boolean(document.activeElement?.closest('.play-page__task')));
    await expect
      .poll(inTask, { message: 'Der Fokus steht nach dem Gewinn im Ergebnis' })
      .toBe(true);
    for (let step = 0; step < 30; step += 1) {
      await page.keyboard.press('Tab');
      if (await action.evaluate((node) => node === document.activeElement)) break;
      expect(await inTask(), 'Bis zur Aktion nur Stationen der Aufgabe').toBe(true);
    }
    await expect(action).toBeFocused();
  });
});
