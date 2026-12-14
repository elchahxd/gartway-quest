import { expect, test } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { groupFor, joinGroup } from './helpers/server.ts';
import { placeGames, solveGame } from './helpers/solve.ts';

/** Minigame abschließen, Item in der Kiste, Figur anziehen, neu laden, alles noch da. */
test('Item in der Kiste, Figur mit Seil, nach dem Neuladen unverändert', async ({ page }, info) => {
  const group = groupFor(info, 5);
  await joinGroup(page, group);
  const game = placeGames('bastei').find((entry) => entry.id === 'bastei-zuordnen')!;
  await page.goto(`/ort/bastei/${game.id}`);
  await expect(
    page.getByText('Zu gewinnen: Kletterseil').or(page.getByText('Kletterseil').first()),
  ).toBeVisible();
  await solveGame(page, game);
  await expect(page.locator('.play-page__box-text')).toContainText('Liegt in eurer Sammelkiste');

  await page.getByRole('link', { name: 'Kiste' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Eure Sammelkiste' })).toBeVisible();
  await expect(page.getByText('1 von 16 Items gesammelt')).toBeVisible();
  const bastei = page.locator('.box-compartment', {
    has: page.getByRole('heading', { name: /^Bastei/ }),
  });
  await expect(bastei).toContainText('1 von 5');
  await bastei.getByRole('button', { name: 'Kletterseil' }).click();
  const dialog = page.getByRole('dialog', { name: 'Kletterseil' });
  await expect(dialog).toContainText('Gewonnen bei');
  // Die Herkunft steht als ein Satz in einem Textknoten. Für sich las NVDA den Punkt am Ende als „Punkt“
  const origin = dialog.locator('.box-detail__origin');
  await expect(origin).toHaveText(`Gewonnen bei „${game.title.standard}“ in Bastei.`);
  expect(await origin.evaluate((paragraph) => paragraph.childNodes.length)).toBe(1);
  await checkAccessibility(page);
  await dialog.getByRole('button', { name: 'Schließen' }).click();

  await expect(page.getByText(/Hut.*noch gesperrt/)).toBeVisible();
  const rope = page.getByRole('switch', { name: 'Seil' });
  await rope.click();
  await expect(rope).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.dressed-figure')).toHaveAttribute('data-worn', 'seil');
  await checkAccessibility(page);

  await page.reload();
  await expect(page.getByText('1 von 16 Items gesammelt')).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Seil' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.dressed-figure')).toHaveAttribute('data-worn', 'seil');

  await page.goto('/?ansicht=liste');
  await expect(page.getByText(/begonnen, 1 von 5/)).toBeVisible();
  await expect(page.getByText(/1 von 16 Items in der\s+Kiste/)).toBeVisible();
});
