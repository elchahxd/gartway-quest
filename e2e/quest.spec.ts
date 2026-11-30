import { expect, test } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { FULL_CLASS, completedOnDevice, eventsOf, groupFor, joinGroup } from './helpers/server.ts';
import { placeGames, solveGame } from './helpers/solve.ts';

/**
 * Die ganze Quest: alle 15 Minigames an Bastei, Freiberg und Bautzen und die
 * finale Quest in Meißen, danach öffnet sich das Studio.
 */
test('alle 15 Minigames und die finale Quest, danach öffnet sich das Studio', async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const group = groupFor(info, 0);
  await joinGroup(page, group, FULL_CLASS);

  let played = 0;
  for (const placeId of ['bastei', 'freiberg', 'bautzen']) {
    const games = placeGames(placeId);
    expect(new Set(games.map((game) => game.format)).size).toBe(5);
    for (const game of games) {
      await page.goto(`/ort/${placeId}/${game.id}`);
      await expect(
        page.getByRole('heading', { level: 1, name: game.title.standard }),
      ).toBeVisible();
      await solveGame(page, game);
      // Erst weiter, wenn der Abschluss gespeichert ist. Ein Neuladen bräche das Schreiben ab.
      await expect.poll(() => completedOnDevice(page, game.id)).toBe(true);
      played += 1;
    }
    await page.goto(`/ort/${placeId}`);
    await expect(page.getByText('5 von 5 Spielen erledigt')).toBeVisible();
  }
  expect(played).toBe(15);

  const [final] = placeGames('meissen');
  await page.goto(`/ort/meissen/${final!.id}`);
  await solveGame(page, final!);
  await expect(page.getByText('Die finale Quest ist geschafft.')).toBeVisible();
  await expect(
    page.getByText(/Eure Lehrkraft\s+kann es danach für die Galeriewand freigeben/),
  ).toBeVisible();
  await checkAccessibility(page);
  await page.getByRole('link', { name: 'Unser Bild gestalten' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: `Euer Bild, Gruppe ${group}` }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bild einreichen' })).toBeVisible();
  await expect(page.locator('.studio-tray input[type="checkbox"]')).toHaveCount(16);

  // Alle acht Stationen der vier Orte sind abgeschlossen und gemeldet
  await expect(page.locator('.sync-flag__button')).toContainText('Abgeglichen', {
    timeout: 20_000,
  });
  await expect
    .poll(async () => (await eventsOf(group, FULL_CLASS)).byType.E2 ?? 0, { timeout: 20_000 })
    .toBe(8);
});
