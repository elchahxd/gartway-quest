import pg from 'pg';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { prepareFinalState } from './helpers/final-state.ts';
import {
  CORE_CLASS,
  FULL_CLASS,
  WORKSHOP_CLASS,
  databaseUrl,
  groupFor,
  joinGroup,
} from './helpers/server.ts';
import { placeGames, solveGame } from './helpers/solve.ts';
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

test('Beitreten: „Andere Gruppe“ und „Anderer Code“ führen zur Überschrift des Schritts', async ({
  page,
}) => {
  await page.goto(`/beitreten?code=${CORE_CLASS}`);
  await page.getByRole('button', { name: 'Code prüfen' }).press('Enter');
  const groups = page.getByRole('heading', { level: 1, name: 'Welche Gruppe seid ihr?' });
  await expectFocus(page, 'Code prüfen', groups);
  await page.locator('input[type="radio"]:not([disabled])').first().check();
  await page.getByRole('button', { name: 'Weiter' }).press('Enter');
  await expectFocus(
    page,
    'Weiter zur Figur',
    page.getByRole('heading', { level: 1, name: 'Wählt eure Gruppenfigur' }),
  );
  await page.getByRole('button', { name: 'Andere Gruppe' }).press('Enter');
  await expectFocus(page, 'Andere Gruppe', groups);
  await page.getByRole('button', { name: 'Anderer Code' }).press('Enter');
  await expectFocus(
    page,
    'Anderer Code',
    page.getByRole('heading', { level: 1, name: 'Mit Klassencode beitreten' }),
  );
});

test('Vorleseleiste: „Weiter“ am letzten Satz geht an „Vorlesen starten“', async ({ page }) => {
  await presetSettings(page, { readAloud: true });
  await fakeVoices(page, [LOCAL_GERMAN_VOICE], { endless: true });
  await page.goto('/gibt-es-nicht');
  await expect(page.locator('#inhalt h1')).toBeVisible();
  const bar = page.getByRole('region', { name: 'Vorlesen' });
  const toggle = bar.getByRole('button').first();
  await toggle.press('Enter');
  await expect(toggle).toHaveText('Pause');
  const next = bar.getByRole('button', { name: 'Weiter' });
  for (let step = 0; step < 80 && (await next.count()) > 0; step += 1) {
    await next.press('Enter');
  }
  await expect(toggle).toHaveText('Vorlesen starten');
  await expectFocus(page, 'Weiter am Ende', toggle);
});

test.describe('ohne Service Worker', () => {
  // WebKit leitet Anfragen einer Seite unter einem Service Worker an `page.route`
  // vorbei, auch wenn er sie wie `/api` nicht selbst beantwortet
  test.use({ serviceWorkers: 'block' });

  test('Studio: „Jetzt einreichen“ mit Problem führt zur Meldung', async ({ page }, info) => {
    const group = groupFor(info, 12);
    await joinGroup(page, group, FULL_CLASS);
    await page.route('**/api/v1/groups/*/contributions', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
        : route.continue(),
    );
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
    const result = page.locator('.studio-submit__result');
    await expectFocus(page, 'Jetzt einreichen mit Problem', result);
    await expect(result.locator('.status-message--problem')).toBeVisible();
  });
});

test('Gruppen: letzter freier Vorschlag und „Abbrechen“ beim Umbenennen', async ({ page }) => {
  await teacherWithCopy(page);
  await page.getByRole('link', { name: 'Gruppen', exact: true }).press('Enter');
  const last = page.getByRole('button', { name: 'Schlägel anlegen' });
  await expect(last).toBeVisible();
  await last.press('Enter');
  await expect(page.getByRole('rowheader', { name: /^Schlägel/ })).toBeVisible();
  await expectFocus(
    page,
    'Gruppe aus dem letzten freien Vorschlag',
    page.getByLabel('Oder ein eigener Name'),
  );

  await page.getByRole('button', { name: 'Umbenennen Schlägel' }).press('Enter');
  await expectFocus(page, 'Umbenennen öffnen', page.getByLabel('Neuer Name für Schlägel'));
  await page.getByRole('button', { name: 'Abbrechen' }).press('Enter');
  await expectFocus(
    page,
    'Umbenennen abbrechen',
    page.getByRole('button', { name: 'Umbenennen Schlägel' }),
  );
});

/** Legt zu zwei freigegebenen Bildern der Lerngruppe je ein wartendes an */
async function pendingCopies(classId: string) {
  const client = new pg.Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    await client.query(
      `insert into image_contribution
         (id, group_id, class_session_id, quest_id, item_ids, params, content_version,
          graphics_version, renderer_version, created_at)
       select gen_random_uuid(), group_id, class_session_id, quest_id, item_ids, params,
              content_version, graphics_version, renderer_version, now()
         from image_contribution where class_session_id = $1
        order by created_at limit 2`,
      [classId],
    );
  } finally {
    await client.end();
  }
}

test('Bildbeiträge: jede Entscheidung und „Alle … wartenden freigeben“', async ({ page }) => {
  await teacherWithCopy(page);
  const classId = /\/klasse\/([0-9a-f-]+)\//.exec(page.url())![1]!;
  await pendingCopies(classId);
  await page.getByRole('link', { name: 'Bildbeiträge' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Alle 2 wartenden freigeben' })).toBeVisible();
  // Karten nach Eingang, eine Entscheidung verschiebt sie nicht
  const cards = page.locator('.teacher-contribution');
  const states = await cards.evaluateAll((items) =>
    items.map((item) => item.textContent!.includes('Nicht freigeben')),
  );
  const [first, second] = states.flatMap((waiting, index) => (waiting ? [index] : []));
  const a = cards.nth(first!);
  const b = cards.nth(second!);

  await a.getByRole('button', { name: /^Freigeben / }).press('Enter');
  await expectFocus(page, 'Freigeben', a.getByRole('button', { name: /^Widerrufen / }));
  await b.getByRole('button', { name: /^Nicht freigeben / }).press('Enter');
  await expectFocus(page, 'Nicht freigeben', b.getByRole('button', { name: /^Doch freigeben / }));
  await b.getByRole('button', { name: /^Doch freigeben / }).press('Enter');
  await expectFocus(page, 'Doch freigeben', b.getByRole('button', { name: /^Widerrufen / }));
  await b.getByRole('button', { name: /^Widerrufen / }).press('Enter');
  await b.getByRole('button', { name: /^Wieder freigeben / }).press('Enter');
  await expectFocus(page, 'Wieder freigeben', b.getByRole('button', { name: /^Widerrufen / }));

  await pendingCopies(classId);
  await page.reload();
  const all = page.getByRole('button', { name: 'Alle 2 wartenden freigeben' });
  await all.press('Enter');
  await expect(page.getByRole('button', { name: /^Nicht freigeben / })).toHaveCount(0);
  await expectFocus(page, 'Alle wartenden freigeben', cards.first().getByRole('button').first());
});

test('Werkstatt: „Rückmeldung senden“ und „Überspringen“', async ({ page }, info) => {
  const device = page;
  await joinGroup(device, groupFor(info, 12), WORKSHOP_CLASS);
  const [estimate, puzzle] = ['bastei-schaetzfrage', 'bastei-puzzle'].map((id) =>
    placeGames('bastei').find((game) => game.id === id)!,
  );
  await device.goto(`/ort/bastei/${estimate!.id}`);
  await device.getByLabel('Eure Schätzung in Meter').fill(String(estimate!.answer));
  await device.getByRole('button', { name: 'Unsere Schätzung abgeben' }).press('Enter');
  const panel = device.getByRole('region', { name: 'Werkstatt: Wie war dieses Spiel?' });
  for (const [question, answer] of [
    ['Wie viel Spaß hat es gemacht?', 'Viel'],
    ['Wie schwer war es?', 'Passend'],
    ['War klar, was zu tun ist?', 'Ja'],
  ] as const) {
    await panel
      .getByRole('group', { name: question })
      .getByRole('radio', { name: answer, exact: true })
      .check();
  }
  await panel.getByRole('button', { name: 'Rückmeldung senden' }).press('Enter');
  await expectFocus(device, 'Rückmeldung senden', device.locator('.workshop-feedback--sent'));
  await expect(device.locator('.workshop-feedback--sent')).toContainText('Danke');

  await device.goto(`/ort/bastei/${puzzle!.id}`);
  await solveGame(device, puzzle!);
  await device
    .getByRole('region', { name: 'Werkstatt: Wie war dieses Spiel?' })
    .getByRole('button', { name: 'Überspringen' })
    .press('Enter');
  await expectFocus(device, 'Überspringen', device.locator('.minigame__result-title'));
});

test('Ortscheck: „Klassenzimmer-Variante nutzen“ und „Ort simulieren“', async ({ page }, info) => {
  await joinGroup(page, groupFor(info, 13), FULL_CLASS);
  const reached = page.getByRole('heading', { level: 2, name: 'Station erreicht' });
  await page.goto('/ort/freiberg');
  await page.getByRole('button', { name: 'Klassenzimmer-Variante nutzen' }).press('Enter');
  await expectFocus(page, 'Klassenzimmer-Variante nutzen', reached);
  await page.goto('/ort/bautzen');
  await page.getByRole('button', { name: 'Ort simulieren' }).press('Enter');
  await expectFocus(page, 'Ort simulieren', reached);
});

test('„Für unterwegs laden“ und „Jetzt abschließen“', async ({ page, browser, baseURL }, info) => {
  test.setTimeout(120_000);
  await joinGroup(page, groupFor(info, 14), FULL_CLASS);
  await page.goto('/ort/bastei');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  const travel = page.getByRole('button', { name: 'Für unterwegs laden' });
  await travel.press('Enter');
  await expect(page.getByText('Bereit für unterwegs', { exact: true })).toBeVisible({
    timeout: 60_000,
  });
  await expectFocus(
    page,
    'Für unterwegs laden',
    page.getByRole('heading', { level: 2, name: 'Für unterwegs' }),
  );

  const context = await browser.newContext({ baseURL, locale: 'de-DE' });
  const teacher = await context.newPage();
  await teacherWithCopy(teacher);
  await teacher.getByRole('link', { name: 'Freigabe und Beitreten' }).press('Enter');
  await teacher.getByRole('button', { name: 'Quest abschließen' }).press('Enter');
  await teacher
    .getByRole('dialog', { name: /^Quest für .+ abschließen\?$/ })
    .getByRole('button', { name: 'Jetzt abschließen' })
    .press('Enter');
  await expectFocus(
    teacher,
    'Jetzt abschließen',
    teacher.getByRole('heading', { level: 3, name: 'Quest abgeschlossen' }),
  );
  await context.close();
});
