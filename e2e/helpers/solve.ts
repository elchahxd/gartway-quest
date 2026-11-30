import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Lösungswege für jedes Format, aus dem Inhaltspaket gelesen. Klicks oder
 * Antippen statt Tastatur, damit es schnell geht.
 */
interface TextJson {
  standard: string;
  plain?: string;
}

export interface GameJson {
  id: string;
  format: 'estimate' | 'puzzle' | 'timeline' | 'matching' | 'dilemma';
  title: TextJson;
  itemId: string;
  answer?: number;
  unit?: TextJson;
  startOrder?: Array<number | string>;
  cards?: Array<{ id: string; year: number; label: TextJson }>;
  left?: Array<{ id: string; label: TextJson }>;
  right?: Array<{ id: string; label: TextJson }>;
  pairs?: Array<[string, string]>;
  options?: Array<{ id: string; title: TextJson }>;
}

export type Variant = 'standard' | 'plain';

/** Maus oder Touch. Mit Touch tippt der Test an, wie ein Finger es täte. */
export type Input = 'mouse' | 'touch';

/** Klickt oder tippt ein Bedienelement an */
export async function press(target: Locator, input: Input = 'mouse') {
  if (input === 'touch') await target.tap();
  else await target.click();
}

/** Wählt ein Auswahlfeld. Mit Touch über seine Beschriftung, die die Fläche bildet. */
export async function choose(target: Locator, input: Input = 'mouse') {
  if (input === 'touch') {
    const label = target.locator('xpath=ancestor::label[1]');
    await ((await label.count()) > 0 ? label : target).tap();
  } else {
    await target.check();
  }
  await expect(target).toBeChecked();
}

const inVariant = (text: TextJson, variant: Variant) =>
  variant === 'plain' ? (text.plain ?? text.standard) : text.standard;

export function placeGames(placeId: string): GameJson[] {
  const place = JSON.parse(
    readFileSync(
      new URL(`../../content/was-ist-saechsisch/places/${placeId}.json`, import.meta.url),
      'utf8',
    ),
  ) as { stations: Array<{ minigames: GameJson[] }> };
  return place.stations.flatMap((station) => station.minigames);
}

/** Löst ein Spiel. `variant` nennt die eingestellte Sprachfassung. */
export async function solveGame(
  page: Page,
  game: GameJson,
  variant: Variant = 'standard',
  input: Input = 'mouse',
) {
  const act = (target: Locator) => press(target, input);
  switch (game.format) {
    case 'estimate': {
      const field = page.getByLabel(`Eure Schätzung in ${inVariant(game.unit!, variant)}`);
      await act(field);
      await field.fill(String(game.answer));
      await act(page.getByRole('button', { name: /Schätzung abgeben$/ }));
      break;
    }
    case 'puzzle': {
      const order = [...(game.startOrder as number[])];
      const piece = (index: number) =>
        page.getByRole('button', { name: new RegExp(`^Platz ${index + 1},`) });
      for (let place = 0; place < order.length; place += 1) {
        const at = order.indexOf(place);
        if (at === place) continue;
        await act(piece(at));
        await act(piece(place));
        [order[place], order[at]] = [order[at]!, order[place]!];
      }
      await act(page.getByRole('button', { name: 'Bild prüfen' }));
      break;
    }
    case 'timeline': {
      const solution = [...game.cards!].sort((a, b) => a.year - b.year);
      const order = [...(game.startOrder as string[])];
      for (const [index, card] of solution.entries()) {
        let at = order.indexOf(card.id);
        while (at > index) {
          await act(
            page.getByRole('button', { name: `${inVariant(card.label, variant)} nach oben` }),
          );
          order.splice(at, 1);
          order.splice(at - 1, 0, card.id);
          at -= 1;
        }
      }
      await act(page.getByRole('button', { name: 'Reihenfolge prüfen' }));
      break;
    }
    case 'matching': {
      const label = (side: 'left' | 'right', id: string) =>
        inVariant(game[side]!.find((entry) => entry.id === id)!.label, variant);
      const left = page.locator('.matching__column').first();
      const right = page.locator('.matching__column').nth(1);
      for (const [l, r] of game.pairs!) {
        await act(left.locator('.matching__choice', { hasText: label('left', l) }).first());
        await act(right.locator('.matching__choice', { hasText: label('right', r) }).first());
      }
      await act(page.getByRole('button', { name: 'Paare prüfen' }));
      break;
    }
    case 'dilemma': {
      await act(page.getByRole('button', { name: /^Stimme dazu/ }).first());
      await choose(page.getByRole('radio').first(), input);
      await act(page.getByRole('button', { name: /^Wir entscheiden uns für/ }));
      break;
    }
  }
  await expect(page.locator('.minigame__result')).toBeVisible();
  await expect(page.locator('.minigame__reward')).toContainText('kommt in eure Sammelkiste');
}
