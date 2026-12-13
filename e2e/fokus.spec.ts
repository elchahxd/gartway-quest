import { expect, test, type Page } from '@playwright/test';
import { prepareFinalState } from './helpers/final-state.ts';
import { expectFocusVisible } from './helpers/fokus.ts';
import { expectLook, THEMES, useLook, type Look } from './helpers/look.ts';
import { FULL_CLASS, groupFor, joinGroup } from './helpers/server.ts';
import { placeGames } from './helpers/solve.ts';
import { teacherWithCopy } from './helpers/teacher.ts';
import { PUBLIC_VIEWS } from './helpers/views.ts';

/**
 * Fokus an jeder Station mit mindestens 3 : 1 (WCAG 2.4.7 und 1.4.11): In jeder
 * Ansicht und jedem der vier Themen geht der Test alle Stationen der
 * Tabulatorfolge durch und vergleicht das Bild mit und ohne Fokus
 * (`e2e/helpers/fokus.ts`). Er läuft in Chromium, Firefox und WebKit. Die
 * Zeitgrenzen sind für WebKit aus dem Container bemessen.
 */

const GAMES: Array<[string, string | RegExp, string]> = [
  ['/ort/bastei/bastei-puzzle', /./, 'Puzzle'],
  ['/ort/bastei/bastei-zeitstrahl', /./, 'Zeitstrahl'],
  ['/ort/bautzen/bautzen-zuordnen', /./, 'Zuordnen'],
  ['/ort/bastei/bastei-dilemma', /./, 'Dilemma mit einer Stimme'],
];

async function open(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
}

async function check(page: Page, look: Look, view: string) {
  await test.step(`${look.name}: ${view}`, async () => {
    await expectLook(page, look);
    await expectFocusVisible(page, `${look.name}: ${view}`);
  });
}

for (const look of THEMES) {
  test.describe(look.name, () => {
    test(`öffentliche Ansichten, Spiele und Einstellungen, ${look.name}`, async ({ page }) => {
      test.setTimeout(1_200_000);
      await page.goto('/');
      await useLook(page, look);
      for (const [path, heading, name] of [...PUBLIC_VIEWS, ...GAMES]) {
        await open(page, path, heading);
        if (path.startsWith('/galerie')) {
          // Die Wand wechselt ihre Bilder von selbst, angehalten bleibt das Bild ruhig
          const pause = page.getByRole('button', { name: /anhalten/i });
          if (await pause.isVisible()) await pause.click();
        }
        if (path.endsWith('-dilemma')) {
          // Erst mit einer Stimme erscheinen die Optionsfelder der gemeinsamen Entscheidung
          await page
            .getByRole('button', { name: /^Stimme dazu/ })
            .first()
            .click();
          await expect(
            page.getByRole('group', { name: 'Eure gemeinsame Entscheidung' }),
          ).toBeVisible();
        }
        await check(page, look, name);
      }
      await open(page, '/', 'Was ist sächsisch?');
      await page.getByRole('button', { name: 'Einstellungen' }).click();
      await expect(page.getByRole('dialog', { name: 'Einstellungen' })).toBeVisible();
      await check(page, look, 'Einstellungen');
    });
  });
}

test('Beitreten, Kiste und Studio mit Gruppe, alle Themen', async ({ page }, info) => {
  test.setTimeout(1_200_000);
  const group = groupFor(info, 9);
  await page.goto('/');
  for (const look of THEMES) {
    await useLook(page, look);
    await page.goto(`/beitreten?code=${FULL_CLASS}`);
    await page.getByRole('button', { name: 'Code prüfen' }).click();
    await page.getByRole('radio', { name: group, exact: true }).check();
    await check(page, look, 'Beitreten, Wahl der Gruppe');
    await page.getByRole('button', { name: 'Weiter' }).click();
    await expect(page.getByRole('radio', { name: 'Eisvogel' })).toBeVisible();
    await check(page, look, 'Beitreten, Wahl der Figur');
  }
  await joinGroup(page, group, FULL_CLASS);
  // Volle Kiste: Jedes Item ist ein Knopf mit eigenem Schatten
  await prepareFinalState(page);
  for (const look of THEMES) {
    await useLook(page, look);
    await open(page, '/kiste', 'Eure Sammelkiste');
    await check(page, look, 'volle Sammelkiste');
    await page.locator('.box-compartment').first().getByRole('button').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, look, 'Item in der Kiste geöffnet');
    await page.keyboard.press('Escape');
    await open(page, '/studio', /^Euer Bild, Gruppe /);
    await check(page, look, 'Studio der Gruppe');
  }
});

test('Werkstatt-Feld nach einem Spiel, alle Themen', async ({ page, browser, baseURL }) => {
  test.setTimeout(900_000);
  const estimate = placeGames('bastei').find((game) => game.id === 'bastei-schaetzfrage')!;
  const teacherContext = await browser.newContext({ baseURL, locale: 'de-DE' });
  const teacher = await teacherContext.newPage();
  const code = await teacherWithCopy(teacher);
  await teacher.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
  await teacher.getByRole('switch', { name: 'Werkstatt-Modus' }).click();
  await teacher.getByRole('button', { name: 'Freigabe speichern' }).click();
  await expect(teacher.getByRole('main').getByText('Freigabe gespeichert.')).toBeVisible();
  await teacherContext.close();

  await joinGroup(page, 'Wanderfalke', code);
  for (const look of THEMES) {
    await useLook(page, look);
    await open(page, '/ort/bastei/bastei-schaetzfrage', /./);
    await page.getByLabel('Eure Schätzung in Meter').fill(String(estimate.answer));
    await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
    await expect(
      page.getByRole('region', { name: 'Werkstatt: Wie war dieses Spiel?' }),
    ).toBeVisible();
    await check(page, look, 'Schätzfrage mit Werkstatt-Feld');
  }
});

test('Lehrkräftebereich, alle Themen', async ({ page }) => {
  test.setTimeout(2_400_000);
  await page.goto('/');
  for (const look of THEMES) {
    await useLook(page, look);
    await open(page, '/lehrkraefte', 'Lerngruppen');
    await check(page, look, 'Beispielklasse, schreibgeschützt');
  }
  await teacherWithCopy(page);
  const classUrl = page.url().replace(/\/uebersicht$/, '');
  for (const look of THEMES) {
    await useLook(page, look);
    await page.goto(`${classUrl}/uebersicht`);
    await expect(page.locator('.dashboard-status')).toContainText('Aktuell', { timeout: 15_000 });
    // Angehalten ändert die Übersicht ihr Bild nicht zwischen den Aufnahmen
    await page.getByRole('button', { name: 'Aktualisierung anhalten' }).click();
    await check(page, look, 'laufende Übersicht');
    for (const [suffix, name] of [
      ['freigabe', 'Freigabe und Beitreten'],
      ['gruppen', 'Gruppen'],
      ['beitraege', 'Bildbeiträge'],
    ] as const) {
      await page.goto(`${classUrl}/${suffix}`);
      await expect(page.locator('#inhalt h1')).toBeVisible();
      await check(page, look, name);
    }
    // Rückfragen als modale Dialoge, jeweils ohne etwas zu ändern
    await page.goto(`${classUrl}/gruppen`);
    await page.getByLabel('Oder ein eigener Name').fill('Sternschnuppe');
    await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Frei gewählter Name' })).toBeVisible();
    await check(page, look, 'Hinweis vor einem freien Namen');
    await page.getByRole('button', { name: 'Zurück zur Liste' }).click();
    await page.goto(`${classUrl}/freigabe`);
    await page.getByRole('button', { name: 'Quest abschließen' }).click();
    await expect(page.getByRole('dialog', { name: /^Quest für .+ abschließen\?$/ })).toBeVisible();
    await check(page, look, 'Rückfrage vor dem Abschluss');
    await page.keyboard.press('Escape');
    await page.goto(`${classUrl}/uebersicht`);
    await page.getByRole('link', { name: 'Fischotter' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Gruppe Fischotter' })).toBeVisible();
    await check(page, look, 'Gruppenansicht');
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
        // Erst mit dem fertigen Bogen sind die Knöpfe frei und ändern ihr Bild nicht mehr
        await expect(page.getByRole('img', { name: /Druckbogen mit 4 QR-Codes/ })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Drucken' })).toBeEnabled();
      }
      await check(page, look, name);
    }
  }
});
