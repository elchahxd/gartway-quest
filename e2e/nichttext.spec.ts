import { expect, test, type Locator, type Page } from '@playwright/test';
import { contrastRatio, decodePng } from './helpers/kontrast.ts';
import { expectLook, THEMES, useLook, type Look } from './helpers/look.ts';
import { placeGames, solveGame } from './helpers/solve.ts';
import { presetSettings } from './helpers/speech.ts';

/**
 * Nicht-Text-Kontrast und Zeichen neben der Farbe (WCAG 1.4.11 und 1.4.1): der
 * Rand der Puzzleteile gegen die Fläche des Puzzles in allen vier Themen, und
 * Zustände, die sonst nur die Farbe trägt, mit einem Zeichen in Form oder Muster.
 */

type Rgb = [number, number, number];

function rgb(value: string): Rgb {
  const match = /^rgba?\((\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)/.exec(value);
  if (!match) throw new Error(`Keine RGB-Farbe: ${value}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])].map(Math.round) as Rgb;
}

async function style(target: Locator, property: string, pseudo?: string) {
  return target.evaluate(
    (element, [name, after]) => getComputedStyle(element, after || null).getPropertyValue(name!),
    [property, pseudo ?? ''] as const,
  );
}

async function open(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
}

const puzzle = placeGames('bastei').find((game) => game.format === 'puzzle')!;
const timeline = placeGames('bastei').find((game) => game.format === 'timeline')!;

for (const look of THEMES) {
  test(`Rand der Puzzleteile mit mindestens 3 : 1 gegen die Fläche, ${look.name}`, async ({
    page,
  }) => {
    await page.goto('/');
    await useLook(page, look as Look);
    await open(page, `/ort/bastei/${puzzle.id}`, puzzle.title.standard);
    await expectLook(page, look);
    const piece = page.locator('.puzzle__piece').first();
    const ground = rgb(await style(page.locator('.puzzle__grid'), 'background-color'));
    expect(Number.parseFloat(await style(piece, 'border-top-width'))).toBeGreaterThanOrEqual(2);
    const edge = rgb(await style(piece, 'border-top-color'));
    const ratio = contrastRatio(edge, ground);
    expect(ratio, `Rand ${edge} auf ${ground}: ${ratio.toFixed(2)} : 1`).toBeGreaterThanOrEqual(3);
  });
}

test('Zuordnen: der gewählte Begriff trägt neben der Farbe einen gestrichelten Rahmen', async ({
  page,
}) => {
  const game = placeGames('bautzen').find((entry) => entry.format === 'matching')!;
  await open(page, `/ort/bautzen/${game.id}`, game.title.standard);
  const choices = page.locator('.matching__column').first().locator('.matching__choice');
  await choices.first().click();
  await expect(choices.first()).toHaveClass(/matching__choice--selected/);
  expect(await style(choices.first(), 'border-top-style', '::after')).toBe('dashed');
  expect(await style(choices.nth(1), 'border-top-style', '::after')).not.toBe('dashed');
});

test('Schätzfrage: der Bereich „gut geschätzt“ ist gestreift und beschriftet', async ({ page }) => {
  const game = placeGames('bastei').find((entry) => entry.format === 'estimate')!;
  await open(page, `/ort/bastei/${game.id}`, game.title.standard);
  // Die Skala zeigt das Ergebnis
  await solveGame(page, game);
  const band = page.locator('.estimate-scale__band');
  await expect(band).toBeVisible();
  await expect(page.locator('.estimate-scale').getByText('Gestreift: gut geschätzt')).toBeVisible();
  // Die Streifen gemessen, wie der Browser sie zeichnet: Ein guter Teil des Bands außerhalb der
  // Marken hebt sich mit mindestens 3 : 1 von der Skala ab, nicht nur einzelne dünne Linien,
  // und dazwischen bleiben hellere Lücken, sonst wäre es kein Muster.
  const track = rgb(await style(page.locator('.estimate-scale__track'), 'background-color'));
  const box = (await band.boundingBox())!;
  const markers = await page
    .locator('.estimate-scale__marker')
    .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().toJSON()));
  const clip = {
    x: Math.ceil(box.x),
    y: Math.ceil(box.y),
    width: Math.floor(box.width) - 1,
    height: Math.floor(box.height) - 1,
  };
  const bitmap = decodePng(await page.screenshot({ clip, animations: 'disabled' }));
  // Bildpixel je CSS-Pixel, auf dem iPad zwei
  const scale = bitmap.width / clip.width;
  let counted = 0;
  let strong = 0;
  for (let y = 0; y < bitmap.height; y += 1) {
    for (let x = 0; x < bitmap.width; x += 1) {
      const px = clip.x + (x + 0.5) / scale;
      const py = clip.y + (y + 0.5) / scale;
      const onMarker = markers.some(
        (m: DOMRect) =>
          px >= m.left - 1 && px <= m.right + 1 && py >= m.top - 1 && py <= m.bottom + 1,
      );
      if (onMarker) continue;
      const at = (y * bitmap.width + x) * 4;
      const color: Rgb = [bitmap.data[at]!, bitmap.data[at + 1]!, bitmap.data[at + 2]!];
      counted += 1;
      if (contrastRatio(color, track) >= 3) strong += 1;
    }
  }
  expect(counted).toBeGreaterThan(100);
  const share = strong / counted;
  expect(share, `${strong} von ${counted} Pixeln mit 3 : 1`).toBeGreaterThanOrEqual(0.25);
  expect(share, `${strong} von ${counted} Pixeln mit 3 : 1`).toBeLessThanOrEqual(0.75);
});

test('Puzzle: das Ziehziel trägt einen gestrichelten Rand, nicht nur eine Farbe', async ({
  page,
}) => {
  await open(page, `/ort/bastei/${puzzle.id}`, puzzle.title.standard);
  const piece = page.locator('.puzzle__piece').nth(1);
  expect(await style(piece, 'border-top-style')).toBe('solid');
  // Den Zustand setzt sonst das Ziehen mit dem Zeiger (`useDrag`)
  await piece.evaluate((element) => element.classList.add('puzzle__piece--over'));
  expect(await style(piece, 'border-top-style')).toBe('dashed');
});

test('Zeitstrahl: das Ziehziel trägt einen gestrichelten Rand, nicht nur eine Farbe', async ({
  page,
}) => {
  await open(page, `/ort/bastei/${timeline.id}`, timeline.title.standard);
  const card = page.locator('.timeline__card').nth(1);
  expect(await style(card, 'border-top-style')).toBe('solid');
  // Den Zustand setzt sonst das Ziehen mit dem Zeiger (`useDrag`)
  await card.evaluate((element) => element.classList.add('timeline__card--over'));
  expect(await style(card, 'border-top-style')).toBe('dashed');
});

test('Werkstatt: eine gewählte Antwort trägt ein Häkchen, nicht nur die umgekehrte Farbe', async ({
  page,
}) => {
  // Die Rückmeldung erscheint erst nach einem Spiel im Werkstatt-Modus, ihre Regeln lädt jede Spielseite
  await open(page, `/ort/bastei/${timeline.id}`, timeline.title.standard);
  await page
    .locator('main')
    .evaluate((main) =>
      main.insertAdjacentHTML(
        'beforeend',
        '<label class="workshop-chip"><input type="radio" name="probe"><span>Ja</span></label>' +
          '<label class="workshop-chip workshop-chip--tag"><input type="checkbox"><span>Rätsel</span></label>',
      ),
    );
  const chips = page.locator('.workshop-chip');
  for (const chip of await chips.all()) {
    const label = chip.locator('span');
    expect(await style(label, 'content', '::before')).toMatch(/^(none|normal)$/);
    await chip.locator('input').check();
    expect(await style(label, 'content', '::before')).toBe('""');
    expect(await style(label, 'border-bottom-style', '::before')).toBe('solid');
    expect(await style(label, 'border-left-style', '::before')).toBe('solid');
    expect(await style(label, 'border-left-width', '::before')).toBe('0px');
  }
});

test.describe('Karte mit nummerierten Marken', () => {
  // Auf dem Telefon mit 200 Prozent Schrift passen die Schilder nicht, die Karte zeigt Nummern
  test.use({ viewport: { width: 360, height: 780 } });

  test('die Marke des Finales trägt einen doppelten Rand, nicht nur einen gelben Ring', async ({
    page,
  }) => {
    await presetSettings(page, { fontScalePercent: 200, reduceMotion: true });
    await page.goto('/');
    const markers = page.getByRole('list', { name: 'Orte auf der Karte' });
    // Sind die Schriften geladen, prüft die Karte den Platz neu und baut die Marken dafür neu auf
    await page.evaluate(() => document.fonts.ready);
    await expect(markers.locator('.place-number')).toHaveCount(4);
    const finale = markers.locator('.place-number--finale');
    await expect(finale).toHaveCount(1);
    const other = markers.locator('.place-number:not(.place-number--finale)').first();
    await expect.poll(() => style(finale, 'border-top-style')).toBe('double');
    await expect.poll(() => style(other, 'border-top-style')).toBe('solid');
  });
});
