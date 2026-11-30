import { expect, test, type Locator, type Page } from '@playwright/test';
import { writeScalePackage } from '../apps/web/test/support/scale-package-dir.ts';
import { buildPackages } from '../apps/web/plugins/content-packages.ts';
import { checkAccessibility } from './helpers/axe.ts';

/**
 * Karte mit dem technischen Paket aus 15 Orten. Es ersetzt das Paket der
 * Instanz und kommt über dieselben Adressen wie im Betrieb
 * (`/pakete/index.json` und die Paketdatei). Die App lädt und prüft es mit
 * ihrem normalen Ablauf. Ohne Service Worker, damit er die Antworten nicht
 * aus seinem Speicher nimmt.
 */
const [built] = buildPackages(writeScalePackage('was-ist-saechsisch'));
if (!built) throw new Error('Das Skalierungspaket wurde nicht gebaut.');
const PLACES = Array.from({ length: 15 }, (_, index) => ({
  id: `platzhalter-${index + 1}`,
  name: `Platzhalterort ${index + 1}`,
}));

test.use({ serviceWorkers: 'block' });

async function serveScalePackage(page: Page) {
  await page.route('**/pakete/index.json', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ packages: [built!.entry] }),
    }),
  );
  await page.route(`**/${built!.entry.file}`, (route) =>
    route.fulfill({ contentType: 'application/json', body: built!.body }),
  );
}

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width - 0.5 &&
  b.x < a.x + a.width - 0.5 &&
  a.y < b.y + b.height - 0.5 &&
  b.y < a.y + a.height - 0.5;

async function boxes(locator: Locator) {
  const result: Box[] = [];
  for (const element of await locator.all()) {
    const box = await element.boundingBox();
    if (box) result.push(box);
  }
  return result;
}

/**
 * Prüft die Karte: 15 Marken, keine überdeckt eine andere, ein Schild oder die
 * Lesefläche, alle liegen auf der Bühne und sind mindestens 48 × 48 px groß.
 * Gibt die Marken und die Zahl der Schilder zurück.
 */
async function checkMap(page: Page) {
  const markers = page.getByRole('list', { name: 'Orte auf der Karte' });
  await expect(markers.getByRole('link')).toHaveCount(15);
  const stage = (await page.locator('.map-stage').boundingBox())!;
  const panel = (await page.locator('.map-page__panel').boundingBox())!;
  const badges = await boxes(markers.locator('.place-number'));
  const labels = await boxes(markers.locator('.numbered-marker__label'));
  expect(badges).toHaveLength(15);
  const all = [...badges, ...labels];
  for (const [index, box] of all.entries()) {
    expect(box.x).toBeGreaterThanOrEqual(stage.x - 0.5);
    expect(box.y).toBeGreaterThanOrEqual(stage.y - 0.5);
    expect(box.x + box.width).toBeLessThanOrEqual(stage.x + stage.width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height + 0.5);
    expect(overlaps(box, panel), `Marke oder Schild ${index} unter der Lesefläche`).toBe(false);
    for (const other of all.slice(index + 1)) {
      expect(overlaps(box, other), `Überdeckung bei ${JSON.stringify(box)}`).toBe(false);
    }
  }
  for (const target of await boxes(markers.locator('.numbered-marker__link'))) {
    // Firefox rundet auf 47,99999
    expect(target.width).toBeGreaterThanOrEqual(47.9);
    expect(target.height).toBeGreaterThanOrEqual(47.9);
  }
  return { markers, labels: labels.length };
}

/** Mit SCREENSHOT_DIR entsteht ein Bild für die Bildschirmfoto-Runde */
async function capture(page: Page, name: string) {
  const dir = process.env.SCREENSHOT_DIR;
  if (!dir || test.info().project.name !== 'chromium') return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
}

async function presetSettings(page: Page, values: Record<string, unknown>) {
  await page.addInitScript((data) => {
    localStorage.setItem('gartway-quest.settings', JSON.stringify(data));
  }, values);
}

const SIZES = [
  {
    name: 'Telefon 360 px',
    file: 'telefon-360',
    viewport: { width: 360, height: 780 },
    labels: false,
  },
  { name: 'iPad quer', file: 'ipad-quer', viewport: { width: 1180, height: 820 }, labels: true },
  { name: 'iPad hoch', file: 'ipad-hoch', viewport: { width: 820, height: 1180 }, labels: true },
];

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: size.viewport });

    test('15 Orte lesbar und ohne Überdeckung, jeder Ort öffnet sich', async ({ page }) => {
      // 15 Wechsel zwischen Karte und Ort brauchen in WebKit länger als eine Minute
      test.setTimeout(180_000);
      await serveScalePackage(page);
      await presetSettings(page, { reduceMotion: true });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Funktioniert alles mit 15 Orten?',
      );
      const { markers, labels } = await checkMap(page);
      // Auf dem Telefon nur Nummern, auf dem iPad Schilder, wo Platz ist
      if (size.labels) expect(labels).toBeGreaterThanOrEqual(10);
      else expect(labels).toBe(0);

      // Die Legende nennt alle Orte mit Nummer
      const legend = page.getByRole('complementary', { name: 'Legende zur Karte' });
      await expect(legend.getByRole('link')).toHaveCount(15);
      await expect(legend.getByRole('listitem').first()).toContainText('1Platzhalterort 1offen');
      await checkAccessibility(page);
      await capture(page, `karte-15-orte-${size.file}`);

      for (const place of PLACES) {
        await markers.getByRole('link', { name: new RegExp(`^${place.name},`) }).click();
        await expect(page).toHaveURL(new RegExp(`/ort/${place.id}$`));
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(place.name);
        await page.goBack();
        await expect(markers.getByRole('link')).toHaveCount(15);
      }
    });
  });
}

test.describe('200 Prozent Schrift', () => {
  test.use({ viewport: { width: 1180, height: 820 } });

  test('bei 200 Prozent Schrift nur Nummern, nichts überdeckt sich', async ({ page }) => {
    await serveScalePackage(page);
    await presetSettings(page, { reduceMotion: true, fontScalePercent: 200 });
    await page.goto('/');
    const { labels } = await checkMap(page);
    expect(labels).toBe(0);
    await expect(
      page.getByRole('complementary', { name: 'Legende zur Karte' }).getByRole('link'),
    ).toHaveCount(15);
    await checkAccessibility(page);
    await capture(page, 'karte-15-orte-schrift-200');
  });
});

test('die Liste der Orte nennt alle 15 mit Nummer und öffnet jeden', async ({ page }) => {
  test.setTimeout(180_000);
  await serveScalePackage(page);
  await presetSettings(page, { reduceMotion: true });
  await page.goto('/?ansicht=liste');
  const list = page.getByRole('region', { name: 'Orte der Quest' });
  await expect(list.getByRole('link')).toHaveCount(15);
  await checkAccessibility(page);
  await capture(page, 'karte-15-orte-liste');
  for (const place of PLACES) {
    await list.getByRole('link', { name: new RegExp(`^${place.name} `) }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(place.name);
    await page.goBack();
    await expect(list.getByRole('link')).toHaveCount(15);
  }
});
