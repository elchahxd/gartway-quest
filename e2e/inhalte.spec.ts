import { expect, test, type Locator } from '@playwright/test';
import { placeGames } from './helpers/solve.ts';
import { presetSettings } from './helpers/speech.ts';
import { teacherWithCopy } from './helpers/teacher.ts';

/**
 * Inhalte, die etwas beschreiben: Anweisungen nennen Bedienelemente bei ihrem
 * Namen und nicht nur über ihre Form (WCAG 1.3.3), Collagen sind überall gleich
 * und vollständig beschrieben, in der gewählten Sprachfassung (WCAG 1.1.1), und
 * die Erklärung zur Barrierefreiheit beschreibt die Szenen so, wie sie gebaut sind.
 */

const timeline = placeGames('bastei').find((game) => game.format === 'timeline')!;

test('die einfache Fassung im Zeitstrahl nennt die Knöpfe „nach oben“ und „nach unten“', async ({
  page,
}) => {
  await presetSettings(page, { plainLanguage: true, reduceMotion: true });
  await page.goto(`/ort/bastei/${timeline.id}`);
  const instructions = page.locator('.minigame__instructions');
  await expect(instructions).toContainText(
    'Schiebt die Karten mit den Knöpfen „nach oben“ und „nach unten“.',
  );
  await expect(instructions).not.toContainText('Pfeilen');
  // Die Knöpfe heißen so, wie die Anweisung sie nennt
  await expect(page.getByRole('button', { name: /nach oben/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /nach unten/ }).first()).toBeVisible();
});

/** Items mit Namen, dazu Anordnung, Größe und Stimmung */
const COMPLETE =
  /^Item-Collage mit [^.]+\. Anordnung (Mosaik|Kreis|Schichten|Streuung), Größe (sehr klein|klein|mittel|groß|sehr groß), Stimmung (Elbmorgen|Erzgebirgsnacht|Sandstein|Kobalt)\.$/;

const alts = (images: Locator) =>
  images.evaluateAll((list) => list.map((image) => image.getAttribute('alt') ?? ''));

test('Studio, Lehrkräftebereich und Galeriewand beschreiben eine Collage gleich, mit Items und Gestaltung', async ({
  page,
}) => {
  // Studio: die Items im Bild mit Namen
  await page.goto('/ausprobieren/studio');
  const preview = page.getByTestId('collage-preview');
  await expect(preview).toBeVisible();
  const studio = (await preview.getAttribute('aria-label'))!;
  expect(studio).toMatch(COMPLETE);
  for (const name of ['Sandstein', 'Fernglas']) expect(studio).toContain(name);

  // Lehrkräftebereich und Wand derselben Klasse
  await teacherWithCopy(page);
  await page.getByRole('link', { name: 'Bildbeiträge' }).click();
  const cards = page.locator('.teacher-contribution__image');
  await expect(cards.first()).toBeVisible();
  const teacher = await cards.evaluateAll((list) =>
    list.map((card) => card.getAttribute('aria-label') ?? ''),
  );
  for (const label of teacher) expect(label).toMatch(COMPLETE);

  const link = await page.getByRole('link', { name: 'Galeriewand' }).getAttribute('href');
  const wall = await page.context().newPage();
  await wall.goto(link!);
  const images = wall.getByRole('list', { name: /Freigegebene Bilder/ }).getByRole('img');
  await expect(images).toHaveCount(3);
  // Die Gestaltung kommt mit den Angaben zu jedem Bild nach
  await expect.poll(async () => (await alts(images)).every((alt) => COMPLETE.test(alt))).toBe(true);
  for (const alt of await alts(images)) expect(teacher).toContain(alt);
});

test('in einfacher Sprache nennen Galeriewand und Lehrkräftebereich die einfachen Namen der Items', async ({
  page,
}) => {
  await presetSettings(page, { plainLanguage: true });
  await page.goto('/galerie');
  const images = page.getByRole('list', { name: /Freigegebene Bilder/ }).getByRole('img');
  await expect(images).toHaveCount(3);
  // Jedes der drei Bilder enthält die Porzellanschale, einfach „Schale aus Porzellan“.
  // Bis die Namen der Items geladen sind, heißt es „Item-Collage mit 7 Items“.
  await expect
    .poll(async () => (await alts(images)).every((alt) => alt.includes('Schale aus Porzellan')))
    .toBe(true);
  for (const alt of await alts(images)) {
    expect(alt).toContain('Schale aus Porzellan');
    expect(alt).not.toContain('Porzellanschale');
  }

  await teacherWithCopy(page);
  await page.getByRole('link', { name: 'Bildbeiträge' }).click();
  const cards = page.locator('.teacher-contribution__image');
  await expect(cards.first()).toBeVisible();
  for (const card of await cards.all()) {
    await expect(card).toHaveAttribute('aria-label', /Schale aus Porzellan/);
    await expect(card).not.toHaveAttribute('aria-label', /Porzellanschale/);
  }
});

test('in einfacher Sprache nennt die Sammelkiste die Spiele mit ihren einfachen Titeln', async ({
  page,
}) => {
  // Einige Spiele haben einen eigenen einfachen Titel, etwa „Wie tief ist es bis zum Fluss?“
  const titles = ['bastei', 'freiberg', 'bautzen', 'meissen']
    .flatMap((place) => placeGames(place))
    .map((game) => game.title)
    .filter((title) => title.plain && title.plain !== title.standard);
  expect(titles.length).toBeGreaterThan(0);
  await presetSettings(page, { plainLanguage: true });
  await page.goto('/kiste');
  const box = page.getByRole('main');
  await expect(box.getByRole('heading', { level: 1, name: 'Eure Sammelkiste' })).toBeVisible();
  for (const title of titles) {
    await expect(box.getByRole('link', { name: `zu gewinnen bei „${title.plain}“` })).toBeVisible();
    await expect(box.getByText(title.standard)).toHaveCount(0);
  }
});

test('die Erklärung beschreibt die gezeichneten Szenen so, wie sie gebaut sind', async ({
  page,
}) => {
  // Die Szene am Ort trägt eine Bildbeschreibung, sie ist kein Schmuck
  await page.goto('/ort/bastei');
  const scene = page.locator('.paper-layers svg[role="img"]').first();
  await expect(scene).toHaveAccessibleName(/\S{3,}/);
  // Was die Szene zeigt, steht in der Einführung und an den Stationen als Text
  await expect(page.locator('.place-page__lead')).toHaveText(/\S.{18,}\S/);
  const stations = page.locator('.station__intro');
  expect(await stations.count()).toBeGreaterThan(0);
  for (const intro of await stations.all()) await expect(intro).toHaveText(/\S.{18,}\S/);

  await page.goto('/barrierefreiheit');
  const main = page.locator('main');
  await expect(main).toContainText(
    'Die gezeichneten Szenen haben eine kurze Bildbeschreibung. Was sie zeigen, nennen außerdem die Einführung und die Stationen der Orte als Text.',
  );
  await expect(main).not.toContainText('Szenen sind Schmuck');
  await expect(main).not.toContainText('als Text daneben');
});
