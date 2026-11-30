import { expect, type Locator, type Page } from '@playwright/test';
import type { GameJson } from './solve.ts';

/** Bewegt den Fokus nur mit der Tabulatortaste auf das Ziel. */
export async function tabTo(page: Page, target: Locator, limit = 120) {
  for (let step = 0; step < limit; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Ziel ist mit der Tabulatortaste nicht erreichbar.');
}

export async function press(page: Page, target: Locator, key = 'Enter') {
  await tabTo(page, target);
  await page.keyboard.press(key);
}

/** Löst ein Minigame nur mit der Tastatur. */
export async function solveByKeyboard(page: Page, game: GameJson) {
  switch (game.format) {
    case 'estimate': {
      await tabTo(page, page.getByLabel(`Eure Schätzung in ${game.unit!.standard}`));
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.type(String(game.answer));
      await press(page, page.getByRole('button', { name: 'Unsere Schätzung abgeben' }));
      break;
    }
    case 'puzzle': {
      const order = [...(game.startOrder as number[])];
      const piece = (index: number) =>
        page.getByRole('button', { name: new RegExp(`^Platz ${index + 1},`) });
      for (let place = 0; place < order.length; place += 1) {
        const at = order.indexOf(place);
        if (at === place) continue;
        await press(page, piece(at));
        await press(page, piece(place));
        [order[place], order[at]] = [order[at]!, order[place]!];
      }
      await press(page, page.getByRole('button', { name: 'Bild prüfen' }));
      break;
    }
    case 'timeline': {
      const solution = [...game.cards!].sort((a, b) => a.year - b.year);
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
        }
      }
      await press(page, page.getByRole('button', { name: 'Reihenfolge prüfen' }));
      break;
    }
    case 'matching': {
      const label = (side: 'left' | 'right', id: string) =>
        game[side]!.find((entry) => entry.id === id)!.label.standard;
      const left = page.locator('.matching__column').first();
      const right = page.locator('.matching__column').nth(1);
      for (const [l, r] of game.pairs!) {
        await press(page, left.locator('.matching__choice', { hasText: label('left', l) }).first());
        await press(
          page,
          right.locator('.matching__choice', { hasText: label('right', r) }).first(),
        );
      }
      await press(page, page.getByRole('button', { name: 'Paare prüfen' }));
      break;
    }
    case 'dilemma': {
      await press(page, page.getByRole('button', { name: /^Stimme dazu/ }).first());
      await tabTo(page, page.getByRole('radio').first());
      await page.keyboard.press('Space');
      await press(page, page.getByRole('button', { name: /^Wir entscheiden uns für/ }));
      break;
    }
  }
  await expect(page.locator('.minigame__result-title')).toBeFocused();
}
