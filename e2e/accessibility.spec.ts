import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { press, solveByKeyboard, tabTo } from './helpers/keyboard.ts';
import { FULL_CLASS, groupFor } from './helpers/server.ts';
import { placeGames } from './helpers/solve.ts';
import { fakeVoices, presetSettings as preset } from './helpers/speech.ts';

/**
 * Barrierefreiheit: die ganze Quest nur mit der Tastatur bei 200 Prozent
 * Schrift und hohem Kontrast, Vorlesen nur mit einer deutschen Stimme auf dem
 * Gerät, nie mit einer aus dem Netz.
 */

/** Wählt in einer Gruppe von Optionsfeldern mit Tabulator und Pfeiltasten */
async function chooseByKeyboard(page: Page, target: Locator) {
  const name = await target.getAttribute('name');
  await tabTo(page, page.locator(`input[type="radio"][name="${name}"]:not([disabled])`).first());
  for (let step = 0; step < 60; step += 1) {
    if (await target.isChecked()) return;
    const onTarget = await target.evaluate((element) => element === document.activeElement);
    await page.keyboard.press(onTarget ? 'Space' : 'ArrowDown');
  }
  throw new Error('Die Wahl ist mit den Pfeiltasten nicht erreichbar.');
}

/** Beitreten von der Karte aus nur mit der Tastatur: Code tippen, Gruppe und Figur wählen */
async function joinByKeyboard(page: Page, groupName: string, code: string) {
  await page.goto('/');
  await press(page, page.getByRole('link', { name: 'Mit Klassencode beitreten' }));
  const field = page.getByRole('textbox', { name: 'Klassencode' });
  await expect(field).toBeVisible();
  await tabTo(page, field);
  await page.keyboard.type(code);
  await expect(field).toHaveValue(code);
  await press(page, page.getByRole('button', { name: 'Code prüfen' }));
  await chooseByKeyboard(page, page.getByRole('radio', { name: groupName, exact: true }));
  await press(page, page.getByRole('button', { name: 'Weiter' }));
  await chooseByKeyboard(page, page.getByRole('radio', { name: 'Eisvogel' }));
  await press(page, page.getByRole('button', { name: 'Beitreten' }));
  await expect(page.getByRole('heading', { name: `Ihr seid Gruppe ${groupName}` })).toBeVisible();
}

/** Teil des Namens, den die Marke auf großer und kleiner Karte und die Legende tragen */
const PLACE_NAMES: Record<string, string> = {
  bastei: 'Bastei',
  freiberg: 'Freiberg',
  bautzen: 'Bautzen',
  meissen: 'Meißen',
};

test('die ganze Quest nur mit der Tastatur bei 200 Prozent Schrift und hohem Kontrast', async ({
  page,
}, info) => {
  test.setTimeout(360_000);
  await preset(page, { fontScalePercent: 200, contrast: 'high', reduceMotion: true });
  await joinByKeyboard(page, groupFor(info, 1), FULL_CLASS);
  await press(page, page.getByRole('link', { name: 'Zur Karte', exact: true }));
  for (const placeId of ['bastei', 'freiberg', 'bautzen', 'meissen']) {
    // Jeder Ort über die Karte, Marke oder Legende, nicht über die Adresse
    await expect(page.getByRole('heading', { level: 1, name: 'Was ist sächsisch?' })).toBeVisible();
    await press(
      page,
      page
        .locator('.map-stage, .map-legend')
        .getByRole('link', { name: new RegExp(PLACE_NAMES[placeId]!) })
        .first(),
    );
    await expect(page).toHaveURL(new RegExp(`/ort/${placeId}$`));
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
    if (placeId !== 'meissen')
      await press(page, page.getByRole('link', { name: 'Zur Karte', exact: true }));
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

test('die Erklärung nennt den Stand der Vereinbarkeit und die ausstehende unabhängige Prüfung', async ({
  page,
}) => {
  await page.goto('/barrierefreiheit');
  const heading = page.getByRole('heading', { level: 2, name: 'Stand der Vereinbarkeit' });
  await expect(heading).toBeVisible();
  const status = page.locator('h2:text-is("Stand der Vereinbarkeit") + p');
  await expect(status).toContainText(
    'erfüllt die Demo alle Erfolgskriterien der WCAG 2.1 auf Stufe A und AA, die auf sie zutreffen.',
  );
  await expect(status).toContainText('Eine Prüfung durch eine unabhängige Stelle steht noch aus.');
  await expect(page.getByText('Stand dieses Entwurfs: Dezember 2026.')).toBeVisible();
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
