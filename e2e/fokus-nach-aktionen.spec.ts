import { expect, test, type Locator, type Page } from '@playwright/test';
import { prepareFinalState } from './helpers/final-state.ts';
import { CORE_CLASS, FULL_CLASS, groupFor, joinGroup } from './helpers/server.ts';
import { placeGames } from './helpers/solve.ts';
import { fakeVoices, LOCAL_GERMAN_VOICE, presetSettings } from './helpers/speech.ts';
import { teacherWithCopy } from './helpers/teacher.ts';

/**
 * Fokus nach Aktionen und Seitenwechseln (WCAG 2.4.3). Nach jeder Aktion liegt
 * der Fokus auf dem Ziel, das `docs/barrierefreiheit.md` je Aktion nennt: die
 * Meldung, das Ergebnis oder das nächste Feld. Bedient wird mit der Tastatur.
 */

/**
 * Hilfsfall nach jeder Aktion: Der Fokus steht nicht auf `body`. Danach liegt er
 * auf dem festgelegten Ziel.
 */
async function expectFocus(page: Page, action: string, target: Locator) {
  await expect
    .poll(
      () =>
        page.evaluate(
          () => document.activeElement !== null && document.activeElement !== document.body,
        ),
      { message: `${action}: Der Fokus steht auf body` },
    )
    .toBe(true);
  await expect(target, `${action}: Fokusziel`).toBeFocused();
}

test('Beitreten: falscher Code, Code, Gruppe, Figur und Beitritt', async ({ page }, info) => {
  const group = groupFor(info, 11);
  await page.goto('/beitreten');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Mit Klassencode beitreten' }),
  ).toBeVisible();
  const code = page.getByRole('textbox', { name: 'Klassencode' });
  await code.fill('ZZZZZZ');
  await expect(code).toHaveValue('ZZZZZZ');
  await page.getByRole('button', { name: 'Code prüfen' }).press('Enter');
  await expect(page.locator('#ansagen [data-ansage="alert"]')).toHaveText(
    /Diesen Klassencode gibt es nicht/,
  );
  await expectFocus(page, 'Code prüfen mit falschem Code', code);
  await expect(code).toHaveAccessibleDescription(/Diesen Klassencode gibt es nicht/);

  await code.fill(CORE_CLASS);
  await code.press('Enter');
  await expectFocus(
    page,
    'Code prüfen',
    page.getByRole('heading', { level: 1, name: 'Welche Gruppe seid ihr?' }),
  );
  await page.getByRole('radio', { name: group, exact: true }).check();
  await page.getByRole('button', { name: 'Weiter' }).press('Enter');
  await expectFocus(
    page,
    'Weiter zur Figur',
    page.getByRole('heading', { level: 1, name: 'Wählt eure Gruppenfigur' }),
  );
  await page.getByRole('radio', { name: 'Eisvogel' }).check();
  await page.getByRole('button', { name: 'Beitreten' }).press('Enter');
  await expectFocus(
    page,
    'Beitreten',
    page.getByRole('heading', { level: 1, name: `Ihr seid Gruppe ${group}` }),
  );
});

test('Seitenwechsel und Sprunglink', async ({ page }) => {
  await page.goto('/ort/bastei');
  await expect(page.getByRole('heading', { level: 1, name: 'Bastei' })).toBeVisible();
  // Erstes Laden: Der Fokus bleibt am Anfang, der erste Tabulator führt zum Sprunglink
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Zum Inhalt springen' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expectFocus(page, 'Sprunglink', page.locator('#inhalt'));

  const game = placeGames('bastei').find((entry) => entry.id === 'bastei-puzzle')!;
  await page.getByRole('link', { name: `Spielen: ${game.title.standard}` }).press('Enter');
  await expectFocus(
    page,
    'Spielen',
    page.getByRole('heading', { level: 1, name: game.title.standard }),
  );
  // Der neue Titel wird zusätzlich angesagt, aus einer Region, die dauerhaft im DOM steht
  await expect(page.getByRole('status').filter({ hasText: game.title.standard })).toHaveCount(1);
  await page.getByRole('link', { name: 'Gartway Quest, zur Karte' }).press('Enter');
  await expectFocus(
    page,
    'Zur Karte',
    page.getByRole('heading', { level: 1, name: 'Was ist sächsisch?' }),
  );
});

test('Spiele: Weiter versuchen, Noch einmal schätzen, Lösen und Eine weg', async ({ page }) => {
  // Schätzfrage: ein Fehlversuch, danach geht es am Regler weiter
  const estimate = placeGames('bastei').find((entry) => entry.id === 'bastei-schaetzfrage')!;
  await page.goto('/ort/bastei/bastei-schaetzfrage');
  const number = page.getByRole('spinbutton');
  const min = Number(await number.getAttribute('min'));
  const max = Number(await number.getAttribute('max'));
  // Der Rand, der weiter von der Lösung entfernt liegt, ist sicher daneben
  await number.fill(String(estimate.answer! - min > max - estimate.answer! ? min : max));
  await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).press('Enter');
  await expect(page.locator('.minigame__feedback')).toBeFocused();
  await page.getByRole('button', { name: 'Noch einmal schätzen' }).press('Enter');
  await expectFocus(
    page,
    'Noch einmal schätzen',
    page.getByRole('slider', { name: 'Eure Schätzung' }),
  );

  // Puzzle und Zeitstrahl: Prüfen der Startstellung, dann das erste Feld des Spiels
  for (const [path, submit, first] of [
    ['/ort/bastei/bastei-puzzle', 'Bild prüfen', /^Platz 1,/],
    ['/ort/bastei/bastei-zeitstrahl', 'Reihenfolge prüfen', /nach unten$/],
  ] as const) {
    await page.goto(path);
    await page.getByRole('button', { name: submit }).press('Enter');
    await expect(page.locator('.minigame__feedback')).toBeFocused();
    await page.getByRole('button', { name: 'Weiter versuchen' }).press('Enter');
    await expectFocus(
      page,
      `${path}: Weiter versuchen`,
      page.locator('.minigame__board').getByRole('button', { name: first }).first(),
    );
  }

  // Zuordnen: lauter falsche Paare, „Weiter versuchen“ und „Lösen“
  const matching = placeGames('bastei').find((entry) => entry.id === 'bastei-zuordnen')!;
  await page.goto('/ort/bastei/bastei-zuordnen');
  const left = matching.left!;
  const right = matching.right!;
  const partner = new Map(matching.pairs!);
  for (const [index, entry] of left.entries()) {
    // Jeder Begriff bekommt den Partner des nächsten, so stimmt keines der Paare
    const wrong = partner.get(left[(index + 1) % left.length]!.id)!;
    await page.getByRole('button', { name: entry.label.standard, exact: true }).press('Enter');
    await page
      .getByRole('button', {
        name: right.find((candidate) => candidate.id === wrong)!.label.standard,
        exact: true,
      })
      .press('Enter');
  }
  await page.getByRole('button', { name: 'Paare prüfen' }).press('Enter');
  await expect(page.locator('.minigame__feedback')).toBeFocused();
  await page.getByRole('button', { name: 'Weiter versuchen' }).press('Enter');
  const firstEntry = page.locator('.matching__choice').first();
  await expectFocus(page, 'Zuordnen: Weiter versuchen', firstEntry);
  await page.getByRole('button', { name: `Lösen ${left[0]!.label.standard}` }).press('Enter');
  await expectFocus(page, 'Lösen', firstEntry);

  // Dilemma: Mit der letzten Stimme einer Möglichkeit verschwindet „Eine weg“
  const dilemma = placeGames('bastei').find((entry) => entry.id === 'bastei-dilemma')!;
  const option = dilemma.options![0]!.title.standard;
  await page.goto('/ort/bastei/bastei-dilemma');
  // Zwischen sichtbarem Text und verstecktem Zusatz steht im Namen ein Leerzeichen
  const vote = page.getByRole('button', { name: new RegExp(`^Stimme dazu ?: ${option}$`) });
  await vote.press('Enter');
  await page.getByRole('button', { name: new RegExp(`^Eine weg ?: ${option}$`) }).press('Enter');
  await expectFocus(page, 'Eine weg', vote);
});

test('Vorleseleiste: Start, Pause, Fortsetzen und Stopp', async ({ page }) => {
  await presetSettings(page, { readAloud: true });
  // Der erste Satz endet nicht von selbst, so spricht die Leiste, bis der Test sie anhält
  await fakeVoices(page, [LOCAL_GERMAN_VOICE], { endless: true });
  await page.goto('/ort/bastei');
  // Die Leiste steht schon, bevor die Ansicht geladen ist. Erst dann gibt es Sätze.
  await expect(page.locator('#inhalt h1')).toBeVisible();
  const toggle = page.getByRole('region', { name: 'Vorlesen' }).getByRole('button').first();
  await expect(toggle).toHaveText('Vorlesen starten');
  await toggle.press('Enter');
  await expect(toggle).toHaveText('Pause');
  await expectFocus(page, 'Vorlesen starten', toggle);
  await toggle.press('Enter');
  await expect(toggle).toHaveText('Fortsetzen');
  await expectFocus(page, 'Pause', toggle);
  await toggle.press('Enter');
  await expect(toggle).toHaveText('Pause');
  await expectFocus(page, 'Fortsetzen', toggle);
  await page.getByRole('button', { name: 'Stopp' }).press('Enter');
  await expect(toggle).toHaveText('Vorlesen starten');
  await expectFocus(page, 'Stopp', toggle);
});

test('Studio: Jetzt einreichen', async ({ page }, info) => {
  // Platz 11 der Kernklasse nimmt der Beitritt oben, hier dieselbe Gruppe der ganzen Klasse.
  const group = groupFor(info, 11);
  await joinGroup(page, group, FULL_CLASS);
  await page.goto('/studio');
  await prepareFinalState(page);
  await expect(
    page.getByRole('heading', { level: 1, name: `Euer Bild, Gruppe ${group}` }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Bild einreichen' }).press('Enter');
  await page
    .getByRole('dialog', { name: 'Bild einreichen?' })
    .getByRole('button', { name: 'Jetzt einreichen' })
    .press('Enter');
  await expectFocus(page, 'Jetzt einreichen', page.locator('.studio-submit__result'));
  await expect(page.locator('.studio-submit__result')).toContainText('Euer Bild ist eingereicht.');
});

test('Dialog ohne Fokus beim Klick: der Fokus kehrt zum Auslöser zurück', async ({ page }) => {
  await page.goto('/');
  // Safari setzt beim Klick auf eine Schaltfläche keinen Fokus. Nachgestellt mit Ereignissen ohne Fokus.
  const settings = page.getByRole('button', { name: 'Einstellungen' });
  await settings.dispatchEvent('pointerdown');
  await settings.dispatchEvent('click');
  await expect(page.getByRole('dialog', { name: 'Einstellungen' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expectFocus(page, 'Einstellungen mit Escape schließen', settings);
});

test('Lehrkräfte: Freigabe, Gruppen, Bildbeiträge, Bericht und Löschen', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const code = await teacherWithCopy(page);
  // Ein Gerät meldet die Gruppe Eisvogel an, sonst gibt es „Neues Gerät“ nicht
  const context = await browser.newContext({ baseURL, locale: 'de-DE' });
  const device = await context.newPage();
  await device.goto(`/beitreten?code=${code}`);
  await device.getByRole('button', { name: 'Code prüfen' }).click();
  await device.getByRole('radio', { name: 'Eisvogel', exact: true }).check();
  await device.getByRole('button', { name: 'Weiter' }).click();
  await device.getByRole('radio', { name: 'Biber' }).check();
  await device.getByRole('button', { name: 'Beitreten' }).click();
  await expect(device.getByRole('heading', { name: 'Ihr seid Gruppe Eisvogel' })).toBeVisible();
  await context.close();

  // Bereichsleiste: Der Verweis bleibt stehen und behält den Fokus
  const release = page.getByRole('link', { name: 'Freigabe und Beitreten' });
  await release.press('Enter');
  await expectFocus(page, 'Bereich Freigabe öffnen', release);
  const save = page.getByRole('button', { name: 'Freigabe speichern' });
  await save.press('Enter');
  await expect(
    page.getByRole('main').getByText('Freigabe gespeichert.', { exact: true }),
  ).toBeVisible();
  await expectFocus(page, 'Freigabe speichern', save);

  await page.getByRole('link', { name: 'Gruppen', exact: true }).press('Enter');
  // Die Vorschläge erst lesen, wenn der Bereich steht, sonst ist die Liste leer
  await expect(page.getByRole('button', { name: 'Biber anlegen' })).toBeVisible();
  const free = await page
    .locator('.teacher-chip:not([disabled])')
    .evaluateAll((chips) => chips.map((chip) => chip.getAttribute('aria-label')!));
  const next = free[free.indexOf('Biber anlegen') + 1]!;
  await page.getByRole('button', { name: 'Biber anlegen' }).press('Enter');
  await expect(page.getByRole('rowheader', { name: /^Biber/ })).toBeVisible();
  await expectFocus(page, 'Gruppe aus Vorschlag anlegen', page.getByRole('button', { name: next }));

  const own = page.getByLabel('Oder ein eigener Name');
  await own.fill('Nordlicht');
  await own.press('Enter');
  await page.getByRole('button', { name: 'Name ist neutral, speichern' }).press('Enter');
  await expect(page.getByRole('rowheader', { name: /^Nordlicht/ })).toBeVisible();
  await expectFocus(page, 'Freien Namen bestätigen', own);

  await page.getByRole('button', { name: 'Umbenennen Nordlicht' }).press('Enter');
  const rename = page.getByLabel('Neuer Name für Nordlicht');
  await expectFocus(page, 'Umbenennen öffnen', rename);
  await rename.fill('Südlicht');
  await rename.press('Enter');
  await page.getByRole('button', { name: 'Name ist neutral, speichern' }).press('Enter');
  await expectFocus(
    page,
    'Umbenennen speichern',
    page.getByRole('button', { name: 'Umbenennen Südlicht' }),
  );

  await page.getByRole('button', { name: 'Neues Gerät für Eisvogel' }).press('Enter');
  await page
    .getByRole('dialog', { name: 'Neues Gerät für Eisvogel?' })
    .getByRole('button', { name: 'Neues Gerät zulassen' })
    .press('Enter');
  await expect(page.getByRole('button', { name: 'Neues Gerät für Eisvogel' })).toHaveCount(0);
  await expectFocus(page, 'Neues Gerät', page.getByRole('button', { name: 'Umbenennen Eisvogel' }));

  await page.getByRole('button', { name: 'Löschen Südlicht' }).press('Enter');
  await page
    .getByRole('dialog', { name: 'Gruppe Südlicht löschen?' })
    .getByRole('button', { name: 'Endgültig löschen' })
    .press('Enter');
  await expect(page.getByRole('rowheader', { name: /^Südlicht/ })).toHaveCount(0);
  await expectFocus(
    page,
    'Endgültig löschen',
    page.getByRole('heading', { name: 'Gruppen der Lerngruppe' }),
  );

  await page.getByRole('link', { name: 'Bildbeiträge' }).press('Enter');
  await page.getByRole('button', { name: 'Widerrufen Bild der Gruppe Fischotter' }).press('Enter');
  await expectFocus(
    page,
    'Widerrufen',
    page.getByRole('button', { name: 'Wieder freigeben Bild der Gruppe Fischotter' }),
  );

  // Seitenwechsel im Lehrkräftebereich: Die Hauptüberschrift bekommt den Fokus
  await page.getByRole('link', { name: 'Übersicht' }).press('Enter');
  await page.getByRole('link', { name: 'Fischotter' }).press('Enter');
  await expectFocus(
    page,
    'Gruppenansicht öffnen',
    page.getByRole('heading', { level: 1, name: 'Gruppe Fischotter' }),
  );
  const task = 'Wie tief ist es bis zur Elbe?';
  const select = page.getByLabel(`Einordnung für ${task}`);
  await select.selectOption({ label: 'Anwenden' });
  await page.getByRole('button', { name: `Einordnung speichern für ${task}` }).press('Enter');
  await expect(page.getByText('Einordnung gespeichert.')).toBeVisible();
  await page.getByRole('link', { name: 'Gruppenbericht' }).press('Enter');
  await expectFocus(
    page,
    'Gruppenbericht öffnen',
    page.getByRole('heading', { level: 1, name: 'Gruppe Fischotter' }),
  );
  const field = page.getByLabel('Formulierung für die Verbaleinschätzung').first();
  await field.fill('Eigener Text');
  await page.getByRole('button', { name: `Entwurf wiederherstellen für ${task}` }).press('Enter');
  await expectFocus(page, 'Entwurf wiederherstellen', field);

  await page.getByRole('link', { name: 'Gruppe Fischotter' }).press('Enter');
  await page.getByRole('button', { name: 'Gruppe löschen' }).press('Enter');
  await page
    .getByRole('dialog', { name: 'Gruppe Fischotter löschen?' })
    .getByRole('button', { name: 'Endgültig löschen' })
    .press('Enter');
  await expectFocus(page, 'Gruppe in ihrer Ansicht löschen', page.locator('.teacher-deleted'));
  await expect(page.locator('.teacher-deleted')).toContainText('Gruppe Fischotter ist gelöscht');
});
