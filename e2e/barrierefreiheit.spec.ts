import { expect, test, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { prepareFinalState } from './helpers/final-state.ts';
import { FULL_CLASS, groupFor, joinGroup } from './helpers/server.ts';
import { placeGames, solveGame, type GameJson } from './helpers/solve.ts';
import { teacherWithCopy } from './helpers/teacher.ts';
import { PUBLIC_VIEWS } from './helpers/views.ts';

/**
 * axe-core in einer Zustandsmatrix: jede Ansicht, jedes Format in Start,
 * Fehlversuch und Abschluss, offene Dialoge und offline, jeweils im Tag- und im
 * Abendthema bei 100 und 200 Prozent Schrift, dazu hoher Kontrast bei 200 Prozent.
 * axe läuft in Chromium und WebKit, in Firefox nicht (`e2e/helpers/axe.ts`).
 */

interface Look {
  name: string;
  theme: 'day' | 'evening';
  contrast: 'standard' | 'high';
  fontScalePercent: 100 | 200;
}

const LOOKS: Look[] = [
  { name: 'Tag, 100 Prozent', theme: 'day', contrast: 'standard', fontScalePercent: 100 },
  { name: 'Tag, 200 Prozent', theme: 'day', contrast: 'standard', fontScalePercent: 200 },
  { name: 'Abend, 100 Prozent', theme: 'evening', contrast: 'standard', fontScalePercent: 100 },
  { name: 'Abend, 200 Prozent', theme: 'evening', contrast: 'standard', fontScalePercent: 200 },
  { name: 'hoher Kontrast, 200 Prozent', theme: 'day', contrast: 'high', fontScalePercent: 200 },
];

test.skip(
  ({ browserName }) => browserName === 'firefox',
  'axe läuft in Firefox nicht, die Abläufe prüfen die übrigen Tests dort ohne axe.',
);

/**
 * Legt die Darstellung für die nächsten Seitenaufrufe fest. Die App speichert
 * ihre Einstellungen beim Start, deshalb erst danach schreiben, sonst
 * überschreibt sie in WebKit den Wert des Tests.
 */
async function useLook(page: Page, look: Look) {
  await page.waitForFunction(() => localStorage.getItem('gartway-quest.settings') !== null);
  await page.evaluate(
    (value) => localStorage.setItem('gartway-quest.settings', value),
    JSON.stringify({
      theme: look.theme,
      contrast: look.contrast,
      fontScalePercent: look.fontScalePercent,
    }),
  );
}

async function expectLook(page: Page, look: Look) {
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', look.theme);
  await expect(root).toHaveAttribute('data-contrast', look.contrast);
  await expect(root).toHaveAttribute(
    'style',
    new RegExp(`--font-scale: ${look.fontScalePercent / 100}(;|$)`),
  );
}

/** Prüft die Seite und nennt im Bericht Darstellung und Zustand */
async function check(page: Page, look: Look, state: string) {
  await test.step(`${look.name}: ${state}`, async () => {
    await expectLook(page, look);
    await checkAccessibility(page);
  });
}

async function open(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
}

/** Führt ein Spiel in einen Fehlversuch oder, beim Dilemma, in eine offene Abstimmung */
async function intermediate(page: Page, game: GameJson): Promise<string> {
  switch (game.format) {
    case 'estimate':
      await page.getByLabel(/^Eure Schätzung in /).fill('20');
      await page.getByRole('button', { name: /Schätzung abgeben$/ }).click();
      await expect(page.getByText('Versuch 1 von 3')).toBeVisible();
      return 'Fehlversuch';
    case 'puzzle':
      await page.getByRole('button', { name: 'Bild prüfen' }).click();
      break;
    case 'timeline':
      await page.getByRole('button', { name: 'Reihenfolge prüfen' }).click();
      break;
    case 'matching': {
      const pairs = game.pairs!;
      const label = (side: 'left' | 'right', id: string) =>
        game[side]!.find((entry) => entry.id === id)!.label.standard;
      const left = page.locator('.matching__column').first();
      const right = page.locator('.matching__column').nth(1);
      for (const [index, [l]] of pairs.entries()) {
        await left
          .locator('.matching__choice', { hasText: label('left', l) })
          .first()
          .click();
        await right
          .locator('.matching__choice', {
            hasText: label('right', pairs[(index + 1) % pairs.length]![1]),
          })
          .first()
          .click();
      }
      await page.getByRole('button', { name: 'Paare prüfen' }).click();
      break;
    }
    case 'dilemma':
      await page
        .getByRole('button', { name: /^Stimme dazu/ })
        .first()
        .click();
      await expect(page.locator('.dilemma__count').first()).toHaveText('1 Stimme');
      return 'Abstimmung läuft';
  }
  await expect(page.locator('.minigame__feedback')).toContainText('Versuch 1 von 3');
  return 'Fehlversuch';
}

/** Nach dem Fehlversuch zurück in die Aufgabe, mit geöffnetem Hinweis, wo es einen gibt */
async function retry(page: Page, game: GameJson, look: Look) {
  if (game.format === 'dilemma') return;
  const hint = page.getByRole('button', { name: 'Hinweis ansehen' });
  if (await hint.isVisible()) {
    await hint.click();
    await expect(page.getByRole('list', { name: 'Geöffnete Hilfen' })).toBeVisible();
    await check(page, look, `${game.title.standard}, Hinweis geöffnet`);
  }
  await page.getByRole('button', { name: /^(Weiter versuchen|Noch einmal schätzen)$/ }).click();
}

for (const look of LOOKS) {
  test.describe(look.name, () => {
    test(`öffentliche Ansichten und Einstellungen, ${look.name}`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.goto('/');
      await useLook(page, look);
      for (const [path, heading, name] of PUBLIC_VIEWS) {
        await open(page, path, heading);
        await check(page, look, name);
      }

      // Einstellungen als offene Seitenleiste
      await open(page, '/', 'Was ist sächsisch?');
      await page.getByRole('button', { name: 'Einstellungen' }).click();
      await expect(page.getByRole('dialog', { name: 'Einstellungen' })).toBeVisible();
      await check(page, look, 'Einstellungen geöffnet');
      await page.keyboard.press('Escape');

      // Beitreten mit einem Code, den es nicht gibt
      await open(page, '/beitreten', /./);
      await page.getByRole('textbox', { name: 'Klassencode' }).fill('ZZZZZZ');
      await page.getByRole('button', { name: 'Code prüfen' }).click();
      await expect(page.getByText('Diesen Klassencode gibt es nicht.')).toBeVisible();
      await check(page, look, 'Beitreten mit unbekanntem Code');
    });

    test(`alle Formate in Start, Fehlversuch und Abschluss, ${look.name}`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.goto('/');
      await useLook(page, look);
      const games = [
        ...placeGames('bastei'),
        placeGames('bautzen').find((g) => g.format === 'matching')!,
      ];
      for (const game of games) {
        await open(page, `/ort/${game.id.split('-')[0]}/${game.id}`, game.title.standard);
        await check(page, look, `${game.title.standard}, Start`);
        const state = await intermediate(page, game);
        await check(page, look, `${game.title.standard}, ${state}`);
        await retry(page, game, look);
        await solveGame(page, game);
        await check(page, look, `${game.title.standard}, Abschluss`);
      }
      const [final] = placeGames('meissen');
      await open(page, `/ort/meissen/${final!.id}`, final!.title.standard);
      await check(page, look, 'finale Quest, Start');
    });
  });
}

test('mit beigetretener Gruppe: Kiste, Studio, Dialoge und offline, alle Darstellungen', async ({
  page,
  context,
}, info) => {
  test.setTimeout(300_000);
  await joinGroup(page, groupFor(info, 8), FULL_CLASS);
  await page.goto('/ort/bastei');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  const travel = page.getByRole('button', { name: 'Für unterwegs laden' });
  await travel.or(page.getByText('Bereit für unterwegs')).first().waitFor();
  if (await travel.isVisible()) await travel.click();
  await expect(page.getByText('Bereit für unterwegs')).toBeVisible({ timeout: 30_000 });
  await prepareFinalState(page);

  for (const look of LOOKS) {
    await useLook(page, look);
    await open(page, '/', 'Was ist sächsisch?');
    await check(page, look, 'Karte mit Fortschritt der Gruppe');
    await open(page, '/ort/bastei', 'Bastei');
    await page.getByText('Bereit für unterwegs').waitFor();
    await page.locator('.travel__details > summary').click();
    await check(page, look, 'Ort mit Ortsbestätigung und Gruppe');
    await open(page, '/kiste', 'Eure Sammelkiste');
    await check(page, look, 'volle Sammelkiste mit Gruppenfigur');
    await page.locator('.box-compartment').first().getByRole('button').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, look, 'Item in der Kiste geöffnet');
    await page.keyboard.press('Escape');
    await open(page, '/studio', /^Euer Bild, Gruppe /);
    await check(page, look, 'Studio der Gruppe');
    await page.getByRole('button', { name: 'Bild einreichen' }).click();
    await expect(page.getByRole('dialog', { name: 'Bild einreichen?' })).toBeVisible();
    await check(page, look, 'Rückfrage vor dem Einreichen');
    await page.keyboard.press('Escape');

    // Offline: Karte, Ort und Kiste aus dem Speicher, die Galeriewand sagt, was fehlt
    await context.setOffline(true);
    await open(page, '/', 'Was ist sächsisch?');
    await expect(page.locator('.sync-flag__button')).toContainText('Offline');
    await check(page, look, 'Karte offline');
    await open(page, '/ort/bastei', 'Bastei');
    await check(page, look, 'Ort offline');
    const flag = page.locator('.sync-flag__button');
    await flag.click();
    await expect(flag).toHaveAttribute('aria-expanded', 'true');
    await check(page, look, 'Abgleich und Gruppe offline geöffnet');
    await flag.click();
    await page.goto('/galerie');
    await expect(page.locator('#inhalt')).toBeVisible();
    await check(page, look, 'Galeriewand offline');
    await context.setOffline(false);
  }
});

test('Lehrkräftebereich mit Dialogen, alle Darstellungen', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('/');
  for (const look of LOOKS) {
    await useLook(page, look);
    await open(page, '/lehrkraefte', 'Lerngruppen');
    await check(page, look, 'Beispielklasse, schreibgeschützt');
  }
  await teacherWithCopy(page);
  const classUrl = page.url().replace(/\/uebersicht$/, '');
  for (const look of LOOKS) {
    await useLook(page, look);
    await page.goto(`${classUrl}/uebersicht`);
    await expect(page.locator('.dashboard-status')).toContainText('Aktuell', { timeout: 15_000 });
    await check(page, look, 'laufende Übersicht');
    const sections: Array<[string, string]> = [
      ['Freigabe und Beitreten', 'Freigabe mit Klassencode und QR-Code'],
      ['Gruppen', 'Gruppenverwaltung'],
      ['Bildbeiträge', 'Bildbeiträge'],
    ];
    for (const [link, name] of sections) {
      await page
        .getByRole('navigation', { name: 'Bereiche der Lerngruppe' })
        .getByRole('link', { name: link })
        .click();
      await check(page, look, name);
    }
    // Rückfrage bei einem frei gewählten Gruppennamen
    await page
      .getByRole('navigation', { name: 'Bereiche der Lerngruppe' })
      .getByRole('link', { name: 'Gruppen' })
      .click();
    await page.getByLabel('Oder ein eigener Name').fill('Sternschnuppe');
    await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Frei gewählter Name' })).toBeVisible();
    await check(page, look, 'Hinweis vor einem freien Namen');
    await page.getByRole('button', { name: 'Zurück zur Liste' }).click();
    // Rückfrage vor dem Abschluss der Quest
    await page
      .getByRole('navigation', { name: 'Bereiche der Lerngruppe' })
      .getByRole('link', { name: 'Freigabe und Beitreten' })
      .click();
    await page.getByRole('button', { name: 'Quest abschließen' }).click();
    await expect(page.getByRole('dialog', { name: /^Quest für .+ abschließen\?$/ })).toBeVisible();
    await check(page, look, 'Rückfrage vor dem Abschluss');
    await page.keyboard.press('Escape');

    await page.goto(`${classUrl}/uebersicht`);
    await page.getByRole('link', { name: 'Fischotter' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Gruppe Fischotter' })).toBeVisible();
    await check(page, look, 'Gruppenansicht mit Kompetenzraster');
    await page.getByRole('button', { name: 'Gruppe löschen' }).click();
    await expect(page.getByRole('dialog', { name: 'Gruppe Fischotter löschen?' })).toBeVisible();
    await check(page, look, 'Rückfrage vor dem Löschen');
    await page.getByRole('button', { name: 'Behalten' }).click();
    await page.getByRole('link', { name: 'Gruppenbericht' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Gruppe Fischotter' })).toBeVisible();
    await check(page, look, 'Gruppenbericht');

    for (const [path, heading, name] of [
      ['/lehrkraefte/neu', 'Neue Lerngruppe', 'neue Lerngruppe'],
      ['/lehrkraefte/qr-codes', 'QR-Codes der Orte', 'Druckbogen der QR-Codes'],
      ['/lehrkraefte/werkstatt', 'Werkstatt', 'Werkstatt-Auswertung'],
      ['/lehrkraefte/werkstatt/bogen', 'Bewertungsbogen', 'Bewertungsbogen'],
    ] as const) {
      await open(page, path, heading);
      if (path === '/lehrkraefte/qr-codes') {
        // Erst mit dem fertigen Bogen werden „Drucken“ und „Als SVG herunterladen“
        // freigegeben. Ihre Fläche geht dann in 150 ms von Papier zu Blau über, axe
        // mäße mitten im Übergang weiße Schrift auf hellem Grund.
        await expect(page.getByRole('img', { name: /Druckbogen mit 4 QR-Codes/ })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Drucken' })).toBeEnabled();
      }
      await check(page, look, name);
    }
  }
});
