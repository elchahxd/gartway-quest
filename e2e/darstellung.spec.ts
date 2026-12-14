import { expect, test, type Locator, type Page } from '@playwright/test';
import { teacherWithCopy } from './helpers/teacher.ts';
import { PUBLIC_VIEWS } from './helpers/views.ts';

/**
 * Darstellung ohne axe, deshalb in allen drei Engines: eigener Seitentitel je
 * Ansicht (WCAG 2.4.2), Umbruch bei 320 CSS-Pixeln ohne waagerechtes Scrollen
 * (1.4.10), kein Verlust bei Zoom 200 und 400 Prozent (1.4.4, 1.4.10) und
 * erweiterte Textabstände ohne abgeschnittenen Text (1.4.12).
 */

async function open(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/** Breite des Dokuments über die Breite des Fensters hinaus, in CSS-Pixeln */
function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

/**
 * Elemente mit eigenem Text, deren Inhalt über ihre Fläche hinausgeht, obwohl
 * sie ihn abschneiden. Text nur für Screenreader ist absichtlich ein Pixel groß.
 */
function clipped(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    for (const element of document.querySelectorAll<HTMLElement>('#inhalt *, header *')) {
      if (element.closest('.visually-hidden, [aria-hidden="true"], svg')) continue;
      const ownText = [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim().length > 0,
      );
      if (!ownText) continue;
      const style = getComputedStyle(element);
      const cuts = [style.overflowX, style.overflowY].some(
        (value) => value === 'hidden' || value === 'clip',
      );
      if (!cuts || element.clientWidth === 0) continue;
      if (
        element.scrollWidth > element.clientWidth + 1 ||
        element.scrollHeight > element.clientHeight + 1
      ) {
        found.push(
          `${element.tagName.toLowerCase()}.${element.className}: ${element.textContent!.trim().slice(0, 40)}`,
        );
      }
    }
    return found;
  });
}

const SPACING = `
  * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
  p { margin-bottom: 2em !important; }
`;

test('jede Ansicht hat einen eigenen Seitentitel aus ihrer Hauptüberschrift', async ({ page }) => {
  for (const [path, heading] of PUBLIC_VIEWS) {
    await open(page, path, heading);
    const text = (await page.locator('#inhalt h1').first().textContent())!
      .replace(/\s+/g, ' ')
      .trim();
    await expect(page).toHaveTitle(`${text} | Gartway Quest`);
  }
  await teacherWithCopy(page);
  await expect(page).toHaveTitle(/^Übersicht, .+ \| Gartway Quest$/);
});

/**
 * WCAG verlangt 320 CSS-Pixel bei normaler Schrift, das entspricht 400 Prozent
 * Zoom auf einem Rechner. Dazu die eigene Vorgabe: 200 Prozent Schrift auf einem
 * Smartphone mit 390 CSS-Pixeln.
 */
const NARROW = [
  { width: 320, scale: 100 },
  { width: 390, scale: 200 },
];

for (const { width, scale } of NARROW) {
  test.describe(`${width} CSS-Pixel breit, Schrift ${scale} Prozent`, () => {
    test.use({ viewport: { width, height: 700 } });

    test(`kein waagerechtes Scrollen bei ${width} CSS-Pixeln und ${scale} Prozent`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.goto('/');
      // Die App speichert ihre Einstellungen beim Start, der Test schreibt danach
      await page.waitForFunction(() => localStorage.getItem('gartway-quest.settings') !== null);
      await page.evaluate(
        (value) => localStorage.setItem('gartway-quest.settings', value),
        JSON.stringify({ fontScalePercent: scale }),
      );
      const wide: string[] = [];
      for (const [path, heading, name] of PUBLIC_VIEWS) {
        await open(page, path, heading);
        await expect(page.locator('html')).toHaveAttribute(
          'style',
          new RegExp(`--font-scale: ${scale / 100}(;|$)`),
        );
        const extra = await overflow(page);
        if (extra > 0) wide.push(`${name}: ${extra} px`);
      }
      await teacherWithCopy(page);
      const classUrl = page.url().replace(/\/uebersicht$/, '');
      for (const section of ['uebersicht', 'freigabe', 'gruppen', 'beitraege']) {
        await page.goto(`${classUrl}/${section}`);
        await expect(page.locator('#inhalt h1')).toBeVisible();
        const extra = await overflow(page);
        if (extra > 0) wide.push(`Lehrkräfte, ${section}: ${extra} px`);
      }
      expect(wide, wide.join('\n')).toEqual([]);
    });
  });
}

/**
 * Zeigt das Element Text in lesbarer Größe? Text nur für Screenreader ist ein
 * Pixel groß und abgeschnitten, das zählt hier als verloren.
 */
function readable(locator: Locator) {
  return locator.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return (
      box.width > 20 &&
      box.height >= 10 &&
      style.visibility === 'visible' &&
      style.clip === 'auto' &&
      style.clipPath === 'none'
    );
  });
}

/** Text der Galeriewand, der außerhalb der Wand liegt oder sich nicht erreichen lässt */
function unreachable(page: Page) {
  return page.evaluate(() => {
    const wall = document.querySelector<HTMLElement>('main.wall')!;
    const box = wall.getBoundingClientRect();
    const end = document.scrollingElement!.scrollHeight;
    const found: string[] = [];
    for (const element of wall.querySelectorAll<HTMLElement>('h1, p, button, a, figure')) {
      if (element.closest('.visually-hidden')) continue;
      const rect = element.getBoundingClientRect();
      const name = element.textContent?.trim().slice(0, 40) || element.tagName.toLowerCase();
      if (rect.top < box.top - 0.5 || rect.bottom > box.bottom + 0.5) {
        found.push(`${name}: abgeschnitten am Rand der Wand`);
      } else if (rect.bottom + window.scrollY > end + 0.5) {
        found.push(`${name}: mit Scrollen nicht erreichbar`);
      }
    }
    return found;
  });
}

/** Beschreibung der Items, die an der Bastei zu gewinnen sind */
const REWARDS = [
  ['/ort/bastei/bastei-puzzle', 'Ein Bogen aus Sandsteinblöcken, wie er die Basteibrücke trägt.'],
  [
    '/ort/bastei/bastei-schaetzfrage',
    'Ein Brocken Elbsandstein mit feinen Schichten. Aus solchem Stein sind die Felsen der Bastei.',
  ],
] as const;

async function expectRewardText(page: Page, label: string) {
  for (const [path, text] of REWARDS) {
    await page.goto(path);
    const reward = page.getByRole('complementary', { name: 'Das könnt ihr hier gewinnen' });
    const description = reward.getByText(text, { exact: true });
    await expect(description, `${label}, ${path}`).toHaveCount(1);
    expect(await readable(description), `${label}, ${path}`).toBe(true);
  }
}

/**
 * Browserzoom als kleines Fenster: 640 × 360 CSS-Pixel entsprechen 1280 × 720
 * bei 200 Prozent (1.4.4), 320 × 256 entsprechen 1280 × 1024 bei 400 Prozent
 * (1.4.10). Dabei geht kein Inhalt verloren.
 */
const ZOOMED = [
  { width: 640, height: 360, zoom: 200 },
  { width: 320, height: 256, zoom: 400 },
];

for (const { width, height, zoom } of ZOOMED) {
  const size = `${width} × ${height} CSS-Pixeln`;
  test.describe(`${size}, wie Zoom ${zoom} Prozent`, () => {
    // Ohne Service Worker, damit der Test die Schnittstelle für die Galeriewand sperren kann
    test.use({ viewport: { width, height }, serviceWorkers: 'block' });

    test(`kein waagerechtes Scrollen bei ${size}, auch im Kompetenzraster`, async ({ page }) => {
      test.setTimeout(120_000);
      const wide: string[] = [];
      for (const [path, heading, name] of PUBLIC_VIEWS) {
        await open(page, path, heading);
        const extra = await overflow(page);
        if (extra > 0) wide.push(`${name}: ${extra} px`);
      }
      await teacherWithCopy(page);
      const classUrl = page.url().replace(/\/uebersicht$/, '');
      for (const section of ['uebersicht', 'freigabe', 'gruppen', 'beitraege']) {
        await page.goto(`${classUrl}/${section}`);
        await expect(page.locator('#inhalt h1')).toBeVisible();
        const extra = await overflow(page);
        if (extra > 0) wide.push(`Lehrkräfte, ${section}: ${extra} px`);
      }
      await page.goto(`${classUrl}/uebersicht`);
      await page.getByRole('link', { name: 'Fischotter' }).click();
      await expect(
        page.getByRole('heading', { level: 1, name: 'Gruppe Fischotter' }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Kompetenzraster' })).toBeVisible();
      const extra = await overflow(page);
      if (extra > 0) wide.push(`Gruppe mit Kompetenzraster: ${extra} px`);
      expect(wide, wide.join('\n')).toEqual([]);
    });

    test(`der Gewinntext bleibt bei ${size} lesbar`, async ({ page }) => {
      await expectRewardText(page, size);
    });

    test(`Stand der Orte und Stadtname bleiben bei ${size} auf der Karte`, async ({ page }) => {
      await page.goto('/');
      const places = page.getByRole('list', { name: 'Orte auf der Karte' });
      await expect(places.getByRole('link')).toHaveCount(4);
      await page.evaluate(() => document.fonts.ready);
      const numbered = (await places.locator('.numbered-marker').count()) > 0;
      // Bei Zoom 200 Prozent stehen Figuren mit Schild auf der Karte
      if (zoom === 200) expect(numbered).toBe(false);
      if (numbered) {
        // Die Karte trägt nur Nummern, die Legende nennt jeden Ort mit Stand
        const legend = page.getByRole('complementary', { name: 'Legende zur Karte' });
        await expect(legend.locator('.map-legend__state')).toHaveCount(4);
        for (const state of await legend.locator('.map-legend__state').all()) {
          expect(await readable(state)).toBe(true);
        }
        return;
      }
      const states = places.locator('.place-marker__state');
      await expect(states).toHaveCount(4);
      for (const state of await states.all()) {
        await expect.poll(() => readable(state), await state.innerText()).toBe(true);
      }
      const city = page.locator('.map-stage__city');
      await expect(city).toHaveText('Dresden');
      expect(await readable(city)).toBe(true);
      // Kein Ortsschild liegt über dem Namen
      const covered = await city.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return Array.from(document.querySelectorAll('.place-marker__sign'))
          .map((sign) => sign.getBoundingClientRect())
          .filter(
            (sign) =>
              sign.left < box.right &&
              box.left < sign.right &&
              sign.top < box.bottom &&
              box.top < sign.bottom,
          ).length;
      });
      expect(covered).toBe(0);
      // Die Karte weist auf die Liste hin, die alles größer zeigt
      const hint = page.getByText('Tipp: „Orte als Liste“ zeigt alle Orte mit ihrem Stand.');
      expect(await readable(hint)).toBe(true);
    });

    test(`der Text der Galeriewand ist bei ${size} erreichbar`, async ({ page }) => {
      await page.goto('/galerie?wand=noch-keine-bilder');
      await expect(page.getByText('Noch hängt hier kein Bild.')).toBeVisible();
      expect(await unreachable(page), 'leere Wand').toEqual([]);

      await page.goto('/galerie');
      const wall = page.getByRole('list', { name: 'Freigegebene Bilder, 3 Bilder' });
      await expect(wall.getByRole('listitem')).toHaveCount(3);
      await expect.poll(() => unreachable(page), 'Wand mit Bildern').toEqual([]);
      // Die Wand bleibt dabei und wechselt nicht zurück zu fester Höhe
      await page.waitForTimeout(1_000);
      expect(await unreachable(page), 'Wand mit Bildern nach einer Sekunde').toEqual([]);

      // Der Server antwortet nicht: Die Wand sagt, worauf sie wartet
      await page.route('**/api/**', (route) => route.abort());
      await page.goto('/galerie');
      await expect(page.getByText('Die Wand wartet auf Verbindung.')).toBeVisible({
        timeout: 20_000,
      });
      expect(await unreachable(page), 'Wand ohne Verbindung').toEqual([]);
    });
  });
}

test.describe('200 Prozent Schrift der App', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('der Gewinntext bleibt bei 200 Prozent Schrift lesbar', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => localStorage.getItem('gartway-quest.settings') !== null);
    await page.evaluate(() =>
      localStorage.setItem('gartway-quest.settings', JSON.stringify({ fontScalePercent: 200 })),
    );
    await expectRewardText(page, '200 Prozent Schrift');
  });
});

test.describe('erweiterte Textabstände', () => {
  // Die Inhaltsrichtlinie der Seite verbietet eingefügte Stile, der Test braucht sie
  test.use({ bypassCSP: true });

  test('erweiterte Textabstände schneiden keinen Text ab', async ({ page }) => {
    test.setTimeout(120_000);
    const cut: string[] = [];
    for (const [path, heading, name] of PUBLIC_VIEWS) {
      await open(page, path, heading);
      await page.addStyleTag({ content: SPACING });
      for (const entry of await clipped(page)) cut.push(`${name}: ${entry}`);
      const extra = await overflow(page);
      if (extra > 0) cut.push(`${name}: ${extra} px breiter als das Fenster`);
    }
    expect(cut, cut.join('\n')).toEqual([]);
  });

  test('erweiterte Textabstände schneiden im Lehrkräftebereich keinen Text ab', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const cut: string[] = [];
    await teacherWithCopy(page);
    const classUrl = page.url().replace(/\/uebersicht$/, '');
    for (const section of ['uebersicht', 'freigabe', 'gruppen', 'beitraege']) {
      await page.goto(`${classUrl}/${section}`);
      await expect(page.locator('#inhalt h1')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: SPACING });
      for (const entry of await clipped(page)) cut.push(`Lehrkräfte, ${section}: ${entry}`);
      const extra = await overflow(page);
      if (extra > 0) cut.push(`Lehrkräfte, ${section}: ${extra} px breiter als das Fenster`);
    }
    expect(cut, cut.join('\n')).toEqual([]);
  });
});
