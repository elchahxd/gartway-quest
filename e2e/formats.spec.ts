import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { groupFor, joinGroup } from './helpers/server.ts';
import { chromiumTextParts } from './helpers/textteile.ts';

/**
 * Puzzle, Zeitstrahl, Zuordnen und Dilemma vollständig mit der Tastatur, mit
 * axe-core in Start, Fehlversuch und Abschluss. Dazu der Beleg, dass beim
 * Dilemma keine Stimme in IndexedDB oder in einer Anfrage auftaucht.
 */

interface GameJson {
  id: string;
  format: string;
  startOrder?: Array<number | string>;
  cards?: Array<{ id: string; year: number; label: { standard: string } }>;
  left?: Array<{ id: string; label: { standard: string } }>;
  right?: Array<{ id: string; label: { standard: string } }>;
  pairs?: Array<[string, string]>;
  options?: Array<{ id: string; title: { standard: string } }>;
}

function gameOf(placeId: string, gameId: string): GameJson {
  const place = JSON.parse(
    readFileSync(
      new URL(`../content/was-ist-saechsisch/places/${placeId}.json`, import.meta.url),
      'utf8',
    ),
  ) as { stations: Array<{ minigames: GameJson[] }> };
  return place.stations.flatMap((station) => station.minigames).find((game) => game.id === gameId)!;
}

async function tabTo(page: Page, target: Locator, limit = 80) {
  for (let step = 0; step < limit; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Ziel ist mit der Tabulatortaste nicht erreichbar.');
}

async function press(page: Page, target: Locator, key = 'Enter') {
  await tabTo(page, target);
  await page.keyboard.press(key);
}

test('Puzzle nur mit der Tastatur: wählen, tauschen, prüfen', async ({ page }) => {
  const game = gameOf('bastei', 'bastei-puzzle');
  await page.goto('/ort/bastei/bastei-puzzle');
  await expect(page.getByRole('heading', { level: 1, name: 'Die Brücke aus Stein' })).toBeVisible();
  await checkAccessibility(page);

  await press(page, page.getByRole('button', { name: 'Bild prüfen' }));
  await expect(page.locator('.minigame__feedback')).toBeFocused();
  await expect(page.locator('.minigame__feedback')).toContainText('Versuch 1 von 3');
  await checkAccessibility(page);
  await press(page, page.getByRole('button', { name: 'Weiter versuchen' }));

  const order = [...(game.startOrder as number[])];
  const piece = (index: number) =>
    page.getByRole('button', { name: new RegExp(`^Platz ${index + 1},`) });
  for (let place = 0; place < order.length; place += 1) {
    const at = order.indexOf(place);
    if (at === place) continue;
    await press(page, piece(at));
    await expect(piece(at)).toHaveAttribute('aria-pressed', 'true');
    await press(page, piece(place));
    [order[place], order[at]] = [order[at]!, order[place]!];
  }
  await expect(page.getByText(/^Getauscht\./)).toBeAttached();
  await press(page, page.getByRole('button', { name: 'Bild prüfen' }));
  await expect(page.getByRole('heading', { name: 'Das Bild ist vollständig' })).toBeFocused();
  await expect(page.getByText('Steinbogen kommt in eure Sammelkiste.')).toBeVisible();
  await checkAccessibility(page);
});

test('Puzzle: nach dem Prüfen nennt ein Teil an seinem Platz „liegt richtig“', async ({ page }) => {
  const game = gameOf('bastei', 'bastei-puzzle');
  const order = game.startOrder as number[];
  await page.goto('/ort/bastei/bastei-puzzle');
  const piece = (index: number) =>
    page.getByRole('button', { name: new RegExp(`^Platz ${index + 1},`) });
  await piece(order.indexOf(0)).click();
  await piece(0).click();
  // Vor dem Prüfen verrät der Name nichts
  await expect(piece(0)).not.toHaveAccessibleName(/liegt richtig/);
  await page.getByRole('button', { name: 'Bild prüfen' }).click();
  await expect(page.locator('.minigame__feedback')).toContainText(
    `1 von ${order.length} Teilen liegt schon richtig.`,
  );
  await expect(piece(0)).toHaveAccessibleName(/, liegt richtig$/);
  for (let place = 1; place < order.length; place += 1) {
    await expect(piece(place)).not.toHaveAccessibleName(/liegt richtig/);
  }
});

test('Zeitstrahl nur mit der Tastatur: nach oben und nach unten', async ({ page }) => {
  const game = gameOf('bastei', 'bastei-zeitstrahl');
  const solution = [...game.cards!].sort((a, b) => a.year - b.year);
  await page.goto('/ort/bastei/bastei-zeitstrahl');
  await checkAccessibility(page);
  await press(page, page.getByRole('button', { name: 'Reihenfolge prüfen' }));
  await expect(page.locator('.minigame__feedback')).toBeFocused();
  await checkAccessibility(page);
  await press(page, page.getByRole('button', { name: 'Weiter versuchen' }));

  const order = [...(game.startOrder as string[])];
  for (const [index, card] of solution.entries()) {
    let at = order.indexOf(card.id);
    if (at === index) continue;
    await tabTo(page, page.getByRole('button', { name: `${card.label.standard} nach oben` }));
    while (at > index) {
      await page.keyboard.press('Enter');
      order.splice(at, 1);
      order.splice(at - 1, 0, card.id);
      at -= 1;
      // Der Fokus bleibt bei der verschobenen Karte, oben auf „nach unten“
      await expect(
        page.getByRole('button', {
          name: `${card.label.standard} ${at === 0 ? 'nach unten' : 'nach oben'}`,
        }),
      ).toBeFocused();
    }
  }
  await expect(page.locator('.timeline__label').first()).toContainText(solution[0]!.label.standard);
  await press(page, page.getByRole('button', { name: 'Reihenfolge prüfen' }));
  await expect(page.getByRole('heading', { name: 'Die Reihenfolge stimmt' })).toBeFocused();
  await checkAccessibility(page);
});

test('Zuordnen nur mit der Tastatur: erst links, dann rechts', async ({ page }) => {
  const game = gameOf('bautzen', 'bautzen-zuordnen');
  const label = (side: 'left' | 'right', id: string) =>
    game[side]!.find((entry) => entry.id === id)!.label.standard;
  await page.goto('/ort/bautzen/bautzen-zuordnen');
  await checkAccessibility(page);
  const left = page.locator('.matching__column').first();
  const right = page.locator('.matching__column').nth(1);
  const choose = async (column: Locator, text: string) =>
    press(page, column.locator('.matching__choice', { hasText: text }).first());

  // Ein falsches Ergebnis zuerst: Paare im Kreis verschoben
  const pairs = game.pairs!;
  for (const [index, [l]] of pairs.entries()) {
    await choose(left, label('left', l));
    await choose(right, label('right', pairs[(index + 1) % pairs.length]![1]));
  }
  await press(page, page.getByRole('button', { name: 'Paare prüfen' }));
  await expect(page.locator('.minigame__feedback')).toContainText('Noch stimmt keines der Paare.');
  await checkAccessibility(page);
  await press(page, page.getByRole('button', { name: 'Weiter versuchen' }));

  for (const [l, r] of pairs) {
    await choose(left, label('left', l));
    await choose(right, label('right', r));
  }
  await press(page, page.getByRole('button', { name: 'Paare prüfen' }));
  await expect(page.getByRole('heading', { name: 'Alle Paare stimmen' })).toBeFocused();
  await checkAccessibility(page);
});

test('Zuordnen: im Knopf eines Paars steht vor „gehört zu“ ein Wortabstand', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Die Textteile des Barrierebaums liefert nur Chromium.');
  // NVDA mit Chrome setzt den Knopf aus seinen Textteilen zusammen und las
  // „Tafelberg, oben flachgehört zu Pfaffenstein“ als ein Wort
  const game = gameOf('bastei', 'bastei-zuordnen');
  const label = (side: 'left' | 'right', id: string) =>
    game[side]!.find((entry) => entry.id === id)!.label.standard;
  await page.goto('/ort/bastei/bastei-zuordnen');
  const left = page.locator('.matching__column').first();
  const right = page.locator('.matching__column').nth(1);
  for (const [l, r] of game.pairs!) {
    await left.locator('.matching__choice', { hasText: label('left', l) }).click();
    await right.locator('.matching__choice', { hasText: label('right', r) }).click();
  }
  await expect(right.locator('.matching__partner')).toHaveCount(game.pairs!.length);

  const paired = (await chromiumTextParts(page, 'button')).filter((text) =>
    text.includes('gehört zu'),
  );
  expect(paired).toHaveLength(game.pairs!.length);
  for (const text of paired) expect(text).toMatch(/\S\sgehört zu/);
});

test('Dilemma nur mit der Tastatur: abstimmen, gemeinsam entscheiden, Folgen ansehen', async ({
  page,
}) => {
  await page.goto('/ort/bastei/bastei-dilemma');
  await checkAccessibility(page);
  const votes = page.getByRole('button', { name: /^Stimme dazu/ });
  await press(page, votes.nth(0));
  await page.keyboard.press('Enter');
  await press(page, votes.nth(1));
  await expect(page.locator('.dilemma__count').first()).toHaveText('2 Stimmen');
  const submit = page.getByRole('button', { name: /Gemeinsame Entscheidung festhalten/ });
  await expect(submit).toBeDisabled();
  await tabTo(page, page.getByRole('radio').first());
  await page.keyboard.press('Space');
  await expect(page.getByRole('radio').first()).toBeChecked();
  await checkAccessibility(page);
  await press(page, page.getByRole('button', { name: /^Wir entscheiden uns für/ }));
  await expect(page.getByRole('heading', { name: 'Was jede Wahl bewirkt' })).toBeFocused();
  await expect(page.getByText('Eure Entscheidung')).toBeVisible();
  await expect(page.locator('.dilemma__count')).toHaveCount(0);
  await checkAccessibility(page);
});

test('Dilemma an der Grenze von 40 Stimmen: angesagt wird die Grenze, nicht „Stimme gezählt“', async ({
  page,
}) => {
  await page.goto('/ort/bastei/bastei-dilemma');
  const votes = page.getByRole('button', { name: /^Stimme dazu/ });
  const counts = page.locator('.dilemma__count');
  for (let vote = 0; vote < 40; vote += 1) await votes.nth(0).click();
  await expect(counts.nth(0)).toHaveText('40 Stimmen');
  await votes.nth(1).click();
  await expect(counts.nth(0)).toHaveText('40 Stimmen');
  await expect(counts.nth(1)).toHaveText('0 Stimmen');
  const live = page.locator('[aria-live], [role="status"], [role="alert"]');
  await expect(
    live.filter({ hasText: 'Alle 40 Stimmen sind vergeben. Nehmt zuerst eine Stimme zurück.' }),
  ).not.toHaveCount(0);
  await expect(live.filter({ hasText: 'Stimme gezählt' })).toHaveCount(0);
});

test('beim Dilemma taucht keine Stimme in IndexedDB oder einer Anfrage auf', async ({
  page,
}, info) => {
  const game = gameOf('bastei', 'bastei-dilemma');
  const bodies: string[] = [];
  // Auf Ebene des Kontexts, damit auch Anfragen über den Service Worker zählen
  page.context().on('request', (request) => {
    const body = request.postData();
    if (body) bodies.push(body);
  });
  await joinGroup(page, groupFor(info, 4));
  await page.goto('/ort/bastei/bastei-dilemma');
  const votes = page.getByRole('button', { name: /^Stimme dazu/ });
  for (let vote = 0; vote < 3; vote += 1) await votes.nth(1).click();
  await votes.nth(0).click();
  await page.getByRole('radio').nth(1).check();
  const decisionSent = page.context().waitForEvent('request', {
    predicate: (request) =>
      request.url().includes('/events') && (request.postData() ?? '').includes('"E8"'),
    timeout: 20_000,
  });
  await page.getByRole('button', { name: /^Wir entscheiden uns für/ }).click();
  await expect(page.getByRole('heading', { name: 'Was jede Wahl bewirkt' })).toBeVisible();
  await decisionSent;
  await expect(page.locator('.sync-flag__button')).toContainText('Abgeglichen', {
    timeout: 20_000,
  });

  const stored = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const request = indexedDB.open('gartway-quest');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const names = [...db.objectStoreNames];
          const tx = db.transaction(names);
          const all: Record<string, unknown> = {};
          for (const name of names) {
            const read = tx.objectStore(name).getAll();
            read.onsuccess = () => (all[name] = read.result);
          }
          tx.oncomplete = () => resolve(JSON.stringify(all));
        };
      }),
  );
  const sent = bodies.join('\n');
  expect(sent).toContain('"E8"');
  for (const option of game.options!) {
    for (const haystack of [stored, sent]) {
      expect(haystack).not.toContain(option.id);
      expect(haystack).not.toContain(option.title.standard);
    }
  }
  for (const haystack of [stored, sent]) {
    expect(haystack).not.toMatch(/vote|stimme|chosen/i);
  }
});
