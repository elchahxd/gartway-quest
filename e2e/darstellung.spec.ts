import { expect, test, type Page } from '@playwright/test';
import { teacherWithCopy } from './helpers/teacher.ts';
import { PUBLIC_VIEWS } from './helpers/views.ts';

/**
 * Darstellung ohne axe, deshalb in allen drei Engines: eigener Seitentitel je
 * Ansicht (WCAG 2.4.2), Umbruch bei 320 CSS-Pixeln ohne waagerechtes Scrollen
 * (1.4.10) und erweiterte Textabstände ohne abgeschnittenen Text (1.4.12).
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
});
