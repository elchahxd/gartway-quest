import { expect, test, type Page } from '@playwright/test';
import { queuedOnDevice, sql } from '../helpers/container.ts';
import { choose, placeGames, press, solveGame, type Input } from '../helpers/solve.ts';

/**
 * Hauptweg gegen den laufenden Container, in Chromium, Firefox und WebKit mit
 * iPad quer und Touch: Die Lehrkraft gibt alle Orte frei, eine Gruppe tritt
 * bei, spielt Bastei, Freiberg und Bautzen mit allen fünf Formaten, die Bastei
 * offline mit Neustart, danach die finale Quest in Meißen und gestaltet ihr
 * Bild. Die Lehrkraft sieht Gruppenansicht und Kompetenzraster, ordnet ein,
 * druckt den Gruppenbericht und gibt das Bild frei. Galeriewand und
 * Schnittstelle zeigen es, ein Widerruf nimmt es überall heraus.
 */

const CLASS_LABEL = 'Klasse 5c';
const GROUP = 'Uhu';
const PLACES = [
  ['bastei', 'Bastei'],
  ['freiberg', 'Freiberg'],
  ['bautzen', 'Bautzen'],
] as const;

const flag = (page: Page) => page.locator('.sync-flag__button');

/** Bestätigt den Ort ohne Kamera und Standort, wie im Klassenzimmer */
async function confirmPlace(page: Page, input: Input) {
  await press(page.getByRole('button', { name: 'Klassenzimmer-Variante nutzen' }), input);
  await expect(
    page.getByRole('main').getByText('Bestätigt in der Klassenzimmer-Variante.'),
  ).toBeVisible();
}

/** Spielt alle Minigames eines Ortes über die Links der Ortsseite */
async function playPlace(page: Page, placeId: string, input: Input) {
  const games = placeGames(placeId);
  expect(new Set(games.map((game) => game.format)).size).toBe(5);
  for (const game of games) {
    await press(page.getByRole('link', { name: `Spielen: ${game.title.standard}` }), input);
    await expect(page.getByRole('heading', { level: 1, name: game.title.standard })).toBeVisible();
    await solveGame(page, game, 'standard', input);
    await press(page.getByRole('link', { name: /^Zurück zu / }), input);
  }
  await expect(
    page.getByText(`${games.length} von ${games.length} Spielen erledigt`),
  ).toBeVisible();
}

function countEvents(code: string) {
  const [all, distinct, offline, stations] = sql(
    `select count(*), count(distinct e.id), count(*) filter (where e.type = 'E10'),
            count(*) filter (where e.type = 'E2')
       from group_event e join "group" g on g.id = e.group_id
       join class_session c on c.id = g.class_session_id
      where g.name = '${GROUP}' and c.class_code = '${code}'`,
  )
    .split('|')
    .map(Number);
  return { all: all!, distinct: distinct!, offline: offline!, stations: stations! };
}

/** Öffnet einen Ort von der Karte aus, je nach Breite über die Karte oder die Liste */
async function openFromMap(page: Page, name: string, input: Input) {
  await press(page.getByRole('link', { name: 'Zur Karte' }).first(), input);
  const main = page.locator('#inhalt');
  await press(main.getByRole('link', { name: new RegExp(`^${name}`) }).first(), input);
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

test('Hauptweg: Freigabe, Beitritt, drei Orte offline und online, finale Quest, Bild, Raster, Bericht, Galeriewand, Widerruf', async ({
  browser,
  browserName,
  baseURL,
  context,
  page,
}, info) => {
  test.setTimeout(300_000);
  const input: Input = info.project.use.hasTouch ? 'touch' : 'mouse';
  const teacherContext = await browser.newContext({
    baseURL,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
  });
  const teacher = await teacherContext.newPage();

  // Lehrkraft: eigene Kopie, Lerngruppe mit allen Orten, eine Gruppe, Klassencode
  await teacher.goto('/lehrkraefte');
  await teacher.getByRole('button', { name: 'Selbst ausprobieren' }).click();
  await expect(teacher.getByRole('heading', { name: 'Eure eigene Kopie' })).toBeVisible();
  await teacher.getByRole('link', { name: 'Lerngruppen', exact: true }).click();
  await teacher.getByRole('link', { name: 'Neue Lerngruppe' }).click();
  await teacher.getByLabel('Bezeichnung der Lerngruppe').fill(CLASS_LABEL);
  for (const place of ['Bastei', 'Freiberg', 'Bautzen', 'Meißen']) {
    await teacher.getByRole('checkbox', { name: new RegExp(place) }).check();
  }
  await teacher
    .getByRole('checkbox', { name: /Die Einwilligungen der Erziehungsberechtigten liegen vor/ })
    .check();
  await teacher.getByRole('button', { name: 'Lerngruppe anlegen' }).click();
  await expect(teacher.getByRole('heading', { level: 1, name: CLASS_LABEL })).toBeVisible();
  await teacher.getByRole('button', { name: `${GROUP} anlegen` }).click();
  await expect(teacher.getByRole('rowheader', { name: new RegExp(GROUP) })).toBeVisible();
  await teacher.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
  const code = (await teacher.locator('.teacher-join__code').textContent())!.trim();
  expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);

  // Gruppe: beitreten, Figur wählen, die Bastei für unterwegs laden
  let device = page;
  await device.goto(`/beitreten?code=${code}`);
  await press(device.getByRole('button', { name: 'Code prüfen' }), input);
  await choose(device.getByRole('radio', { name: GROUP, exact: true }), input);
  await press(device.getByRole('button', { name: 'Weiter' }), input);
  await choose(device.getByRole('radio', { name: 'Eisvogel' }), input);
  await press(device.getByRole('button', { name: 'Beitreten' }), input);
  await expect(device.getByRole('heading', { name: `Ihr seid Gruppe ${GROUP}` })).toBeVisible();
  await press(device.getByRole('link', { name: 'Bastei öffnen' }), input);
  await device.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  const travel = device.getByRole('button', { name: 'Für unterwegs laden' });
  await travel.or(device.getByText('Bereit für unterwegs')).first().waitFor();
  if (await travel.isVisible()) await press(travel, input);
  await expect(device.getByRole('main').getByText('Bereit für unterwegs')).toBeVisible({
    timeout: 30_000,
  });

  // Bastei offline: Ort bestätigen, alle fünf Formate spielen
  await context.setOffline(true);
  await confirmPlace(device, input);
  await playPlace(device, 'bastei', input);
  const queued = await queuedOnDevice(device);
  expect(queued).toBeGreaterThanOrEqual(6);

  // Neustart ohne Netz: Fortschritt und Warteschlange sind noch da
  await device.close();
  device = await context.newPage();
  await device.goto('/ort/bastei');
  await expect(device.getByRole('heading', { level: 1, name: 'Bastei' })).toBeVisible();
  await expect(device.getByText('5 von 5 Spielen erledigt')).toBeVisible();
  await expect(flag(device)).toContainText(`Offline, ${queued} warten`);

  // Abgleich: jedes Ereignis genau einmal, dazu eines für die Offline-Phase
  await context.setOffline(false);
  await expect(flag(device)).toContainText('Abgeglichen', { timeout: 30_000 });
  expect(await queuedOnDevice(device)).toBe(0);
  expect(countEvents(code)).toMatchObject({ all: queued + 1, distinct: queued + 1, offline: 1 });

  // Freiberg und Bautzen online, jeweils über die Karte
  for (const [placeId, name] of PLACES.slice(1)) {
    await openFromMap(device, name, input);
    await confirmPlace(device, input);
    await playPlace(device, placeId, input);
  }

  // Finale Quest in Meißen, danach das eigene Bild im Studio
  await openFromMap(device, 'Meißen', input);
  await confirmPlace(device, input);
  const [final] = placeGames('meissen');
  await press(device.getByRole('link', { name: `Spielen: ${final!.title.standard}` }), input);
  await solveGame(device, final!, 'standard', input);
  await expect(device.getByText('Die finale Quest ist geschafft.')).toBeVisible();
  await press(device.getByRole('link', { name: 'Unser Bild gestalten' }), input);
  await expect(
    device.getByRole('heading', { level: 1, name: `Euer Bild, Gruppe ${GROUP}` }),
  ).toBeVisible();
  await expect(device.locator('.studio-tray input[type="checkbox"]')).toHaveCount(16);
  await choose(device.getByRole('radio', { name: 'Kreis' }), input);
  await choose(device.getByRole('radio', { name: 'Erzgebirgsnacht' }), input);
  await press(device.getByRole('button', { name: 'Bild einreichen' }), input);
  await press(
    device
      .getByRole('dialog', { name: 'Bild einreichen?' })
      .getByRole('button', { name: 'Jetzt einreichen' }),
    input,
  );
  await expect(device.getByRole('main').getByText('Euer Bild ist eingereicht.')).toBeVisible();
  await expect(flag(device)).toContainText('Abgeglichen', { timeout: 30_000 });
  const counted = countEvents(code);
  expect(counted.all).toBe(counted.distinct);
  expect(counted.stations).toBe(8);

  // Lehrkraft: laufende Übersicht, Gruppenansicht und Kompetenzraster
  await teacher.getByRole('link', { name: 'Übersicht' }).click();
  const row = teacher.locator(`tr[data-group="${GROUP}"]`);
  await expect(row).toBeVisible();
  await row.getByRole('link', { name: GROUP }).click();
  await expect(teacher.getByRole('heading', { level: 1, name: `Gruppe ${GROUP}` })).toBeVisible();
  await expect(teacher.getByRole('heading', { name: 'Beobachtungen' })).toBeVisible();
  const grid = teacher.getByRole('table').filter({ hasText: 'Einordnung durch die Lehrkraft' });
  await expect.poll(() => grid.locator('tbody tr').count()).toBeGreaterThanOrEqual(15);
  const task = 'Wie tief ist es bis zur Elbe?';
  const select = teacher.getByLabel(`Einordnung für ${task}`);
  await select.selectOption({ label: 'Anwenden' });
  await expect(select).toHaveValue('application');
  const cell = select.locator('xpath=ancestor::td[1]');
  await cell.getByRole('button', { name: /Einordnung speichern/ }).click();
  await expect(cell.getByRole('status')).toHaveText('Einordnung gespeichert.');

  // Gruppenbericht mit Entwurf aus der Einordnung, gedruckt
  await teacher.getByRole('link', { name: 'Gruppenbericht' }).click();
  await expect(teacher.getByRole('heading', { level: 1, name: `Gruppe ${GROUP}` })).toBeVisible();
  const reportTask = teacher.locator('.report-task', { hasText: task });
  await expect(reportTask).toContainText('Anwenden');
  await expect(teacher.getByLabel('Formulierung für die Verbaleinschätzung')).toHaveCount(1);
  await teacher.evaluate(() => {
    const target = window as unknown as { printed: number };
    target.printed = 0;
    window.print = () => {
      target.printed += 1;
    };
  });
  await teacher.getByRole('button', { name: 'Drucken oder als PDF speichern' }).click();
  expect(await teacher.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
  await teacher.emulateMedia({ media: 'print' });
  await expect(teacher.locator('.teacher-header')).toBeHidden();
  await expect(reportTask.locator('.report-draft__print')).toHaveText(/^Beim Lernziel/);
  if (browserName === 'chromium') {
    const pdf = await teacher.pdf({ format: 'A4', preferCSSPageSize: true });
    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  }
  await teacher.emulateMedia({ media: 'screen' });

  // Freigabe: das Bild hängt an der Galeriewand und kommt über die Schnittstelle
  await teacher
    .getByRole('navigation', { name: 'Pfad' })
    .getByRole('link', { name: CLASS_LABEL })
    .click();
  await teacher.getByRole('link', { name: 'Bildbeiträge' }).click();
  await teacher
    .getByRole('button', { name: `Freigeben Bild der Gruppe ${GROUP}`, exact: true })
    .click();
  await expect(teacher.getByText('Freigegeben', { exact: true })).toBeVisible();
  const workspace = (await (await teacher.request.get('/api/v1/teacher/workspace')).json()) as {
    classes: Array<{ label: string; contributions: Array<{ id: string; state: string }> }>;
  };
  const [own] = workspace.classes.find((entry) => entry.label === CLASS_LABEL)!.contributions;
  expect(own!.state).toBe('released');
  const id = own!.id;

  // Die Wand der eigenen Kopie zeigt auch die Bilder der kopierten Beispielklasse
  const wallLink = (await teacher.getByRole('link', { name: 'Galeriewand' }).getAttribute('href'))!;
  const key = new URL(wallLink, 'http://wand').searchParams.get('wand')!;
  const wall = await teacherContext.newPage();
  await wall.goto(wallLink);
  const ownImage = wall
    .getByRole('list', { name: /Freigegebene Bilder/ })
    .locator(`img[src*="${id}"]`);
  await expect(ownImage).toHaveCount(1);
  await expect(ownImage).toHaveAttribute('alt', /^Item-Collage mit [A-ZÄÖÜ]/);
  const listed = async () =>
    (
      (await (await wall.request.get(`/api/v1/contributions?wand=${key}`)).json()) as {
        contributions: Array<{ id: string }>;
      }
    ).contributions.map((entry) => entry.id);
  expect(await listed()).toContain(id);
  const png = await wall.request.get(`/api/v1/contributions/${id}.png`);
  expect(png.status()).toBe(200);
  expect(png.headers()['content-type']).toBe('image/png');
  const meta = await (await wall.request.get(`/api/v1/contributions/${id}.json`)).json();
  expect(meta.items).toContain('bastei-sandstein');
  expect(JSON.stringify(meta)).not.toContain(GROUP);

  // Widerruf: das Bild verschwindet ohne Neuladen von der Wand, aus Liste und Einzelabruf
  await teacher
    .getByRole('button', { name: `Widerrufen Bild der Gruppe ${GROUP}`, exact: true })
    .click();
  await expect(teacher.getByText('Widerrufen', { exact: true })).toBeVisible();
  await expect(ownImage).toHaveCount(0, { timeout: 20_000 });
  expect(await listed()).not.toContain(id);
  expect((await wall.request.get(`/api/v1/contributions/${id}.png`)).status()).toBe(404);
  await teacherContext.close();
});
