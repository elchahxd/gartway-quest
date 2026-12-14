import { expect, test, type Page } from '@playwright/test';
import { expectReadable } from './helpers/kontrast.ts';
import { expectLook, THEMES, useLook, type Look } from './helpers/look.ts';
import { placeGames, solveGame } from './helpers/solve.ts';

/**
 * Textkontrast zur Laufzeit in allen vier Themen (WCAG 1.4.3): die berechnete
 * Farbe jedes Texts gegen den gezeichneten Grund am ungünstigsten Pixel
 * (`e2e/helpers/kontrast.ts`), in Chromium, Firefox und WebKit.
 */

async function open(page: Page, look: Look, path: string, heading: string | RegExp) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  await expectLook(page, look);
}

for (const look of THEMES) {
  test.describe(look.name, () => {
    test(`Schaltflächen als Link und als Knopf behalten ihre Textfarbe, ${look.name}`, async ({
      page,
    }) => {
      await page.goto('/');
      await useLook(page, look);
      for (const [path, heading] of [
        ['/', 'Was ist sächsisch?'],
        ['/ort/bastei', 'Bastei'],
        ['/ueber', /./],
        ['/gibt-es-nicht', 'Diese Seite gibt es hier nicht'],
      ] as const) {
        await open(page, look, path, heading);
        await expectReadable(page.locator('a.button, button.button'), `${look.name}, ${path}`);
      }
    });

    test(`Abschluss des Dilemmas mit der Marke „Eure Entscheidung“, ${look.name}`, async ({
      page,
    }) => {
      const game = placeGames('bastei').find((entry) => entry.format === 'dilemma')!;
      await page.goto('/');
      await useLook(page, look);
      await open(page, look, `/ort/bastei/${game.id}`, game.title.standard);
      await solveGame(page, game);
      await expectReadable(page.locator('.dilemma__chosen'), `${look.name}, Marke`);
      await expectReadable(
        page.locator('.minigame__result').locator('a.button, button.button'),
        `${look.name}, Abschluss`,
      );
    });

    test(`Überschriften auf Verläufen: Ortsliste und Studio bei 100 und 200 Prozent, ${look.name}`, async ({
      page,
    }) => {
      await page.goto('/');
      for (const size of [100, 200] as const) {
        const sized: Look = { ...look, fontScalePercent: size };
        const where = `${look.name}, ${size} Prozent`;
        await useLook(page, sized);
        await open(page, sized, '/?ansicht=liste', 'Was ist sächsisch?');
        await expectReadable(page.locator('.place-list__title'), `${where}, Orte der Quest`);
        await expectReadable(page.locator('.place-list__link'), `${where}, Ortsliste`);
        await open(page, sized, '/ausprobieren/studio', 'Euer Bild');
        await expectReadable(page.locator('.studio-page__intro > *'), `${where}, Studio`);
      }
    });
  });
}
