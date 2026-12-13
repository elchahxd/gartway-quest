import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { press, solveByKeyboard, tabTo } from './helpers/keyboard.ts';
import { FULL_CLASS, groupFor, joinGroup } from './helpers/server.ts';
import { placeGames } from './helpers/solve.ts';
import { fakeVoices, presetSettings as preset } from './helpers/speech.ts';

/**
 * Barrierefreiheit: die ganze Quest nur mit der Tastatur bei 200 Prozent
 * Schrift und hohem Kontrast, Vorlesen nur mit einer deutschen Stimme auf dem
 * Gerät, nie mit einer aus dem Netz.
 */

test('die ganze Quest nur mit der Tastatur bei 200 Prozent Schrift und hohem Kontrast', async ({
  page,
}, info) => {
  test.setTimeout(300_000);
  await preset(page, { fontScalePercent: 200, contrast: 'high', reduceMotion: true });
  await joinGroup(page, groupFor(info, 1), FULL_CLASS);
  for (const placeId of ['bastei', 'freiberg', 'bautzen', 'meissen']) {
    await page.goto(`/ort/${placeId}`);
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    for (const game of placeGames(placeId)) {
      await press(page, page.getByRole('link', { name: `Spielen: ${game.title.standard}` }));
      await expect(
        page.getByRole('heading', { level: 1, name: game.title.standard }),
      ).toBeVisible();
      await solveByKeyboard(page, game);
      if (placeId === 'meissen') break;
      await press(page, page.getByRole('link', { name: /^Zurück zu / }));
    }
  }
  await expect(page.getByText('Die finale Quest ist geschafft.')).toBeVisible();
  await checkAccessibility(page);
  await press(page, page.getByRole('link', { name: 'Unser Bild gestalten' }));
  await expect(page.getByRole('button', { name: 'Bild einreichen' })).toBeVisible();
  await checkAccessibility(page);
});

test('Vorlesen nutzt nur die deutsche Stimme auf dem Gerät, Satz für Satz', async ({ page }) => {
  // Jeder Satz dauert 250 ms, sonst ist die Leiste fertig, bevor „Weiter“ geprüft wird
  await fakeVoices(
    page,
    [
      { name: 'Netzstimme Deutsch', lang: 'de-DE', localService: false },
      { name: 'Local English', lang: 'en-US', localService: true },
      { name: 'Gerätestimme', lang: 'de-DE', localService: true },
    ],
    { pace: 250 },
  );
  await preset(page, { readAloud: true, reduceMotion: true });
  await page.goto('/ausprobieren/bastei');
  const start = page.getByRole('button', { name: 'Vorlesen starten' });
  await expect(start).toBeVisible();
  // Die Taste steht schon, bevor die Aufgabe geladen ist. Vorgelesen wird, was zu sehen ist.
  await expect(
    page.getByRole('heading', { level: 1, name: 'Wie tief ist es bis zur Elbe?' }),
  ).toBeVisible();
  await checkAccessibility(page);
  await start.click();
  await expect(page.getByRole('button', { name: 'Weiter', exact: true })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { gqSpoken: unknown[] }).gqSpoken.length))
    .toBeGreaterThan(3);
  const spoken = await page.evaluate(
    () => (window as unknown as { gqSpoken: Array<{ voice: string; text: string }> }).gqSpoken,
  );
  expect(new Set(spoken.map((entry) => entry.voice))).toEqual(new Set(['Gerätestimme']));
  expect(spoken[0]!.text).toBe('Wie tief ist es bis zur Elbe?');
  expect(spoken[1]!.text).toBe('Wie hoch liegt die Aussicht auf der Bastei über der Elbe?');
  expect(spoken.every((entry) => !/[.!?].+[.!?]$/.test(entry.text.slice(0, -1)))).toBe(true);
});

test('ohne deutsche Stimme und ohne Aufnahmen sagt die Einstellung das, eine Netzstimme wird nie genutzt', async ({
  page,
}) => {
  // Aufnahmen für Geräte ohne Stimme prüft e2e/speech.spec.ts, hier fehlen sie
  await page.context().route('**/vorlesen/index.json', (route) => route.fulfill({ status: 404 }));
  await fakeVoices(page, [{ name: 'Netzstimme Deutsch', lang: 'de-DE', localService: false }]);
  await preset(page, { readAloud: true });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Vorlesen starten' })).toHaveCount(0);
  await press(page, page.getByRole('button', { name: 'Einstellungen' }));
  const panel = page.getByRole('dialog', { name: 'Einstellungen' });
  await expect(panel).toContainText('keine deutsche Stimme, die ohne Netz vorliest');
  await expect(panel.getByRole('switch', { name: 'Vorlesen' })).toHaveCount(0);
  await checkAccessibility(page);
  await tabTo(page, panel.getByRole('switch', { name: 'Einfache Sprache' }));
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page.getByRole('button', { name: 'Einstellungen' })).toBeFocused();
});

test('Seite Barrierefreiheit mit Stand der Selbstprüfung und Kontakt', async ({ page }) => {
  await page.goto('/barrierefreiheit');
  await expect(page.getByRole('heading', { level: 1, name: 'Barrierefreiheit' })).toBeVisible();
  await expect(page.getByText(/Selbstprüfung/).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'kontakt@gartway.de' })).toBeVisible();
  await checkAccessibility(page);
});

test('die Illustrationsseite zeigt in einfacher Sprache die einfachen Bildbeschreibungen', async ({
  page,
}) => {
  const manifest = JSON.parse(
    readFileSync(
      new URL('../apps/web/public/illustrationen/manifest.json', import.meta.url),
      'utf8',
    ),
  ) as { slots: Record<string, { file: string; alt: { standard: string; plain: string } }> };
  const sign = manifest.slots['item-bautzen-strassenschild']!;
  await page.addInitScript(() =>
    localStorage.setItem('gartway-quest.settings', JSON.stringify({ plainLanguage: true })),
  );
  await page.goto('/illustrationen');
  await expect(page.getByRole('heading', { level: 1, name: 'Illustrationen' })).toBeVisible();
  const image = page.locator(`img[src="${sign.file}"]`);
  await expect(image).toHaveAttribute('alt', sign.alt.plain);
  expect(sign.alt.plain).not.toBe(sign.alt.standard);
});
