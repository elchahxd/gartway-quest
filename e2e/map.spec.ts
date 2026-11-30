import { expect, test } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { prepareProgress } from './helpers/final-state.ts';
import { FULL_CLASS, groupFor, joinGroup } from './helpers/server.ts';
import { placeGames } from './helpers/solve.ts';

test('die Karte zeigt Leitfrage, Hauptaktion und alle Orte @schnell', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Was ist sächsisch?');
  await expect(page.getByRole('link', { name: 'An der Bastei ausprobieren' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Lehrkräfteansicht' })).toBeVisible();
  const places = page.getByRole('list', { name: 'Orte auf der Karte' });
  for (const name of ['Meißen', 'Bastei', 'Freiberg', 'Bautzen']) {
    await expect(places.getByRole('link', { name: new RegExp(name) })).toBeVisible();
  }
  await expect(page.getByText('Demo mit Beispielinhalten', { exact: true })).toBeVisible();
  await checkAccessibility(page);
});

test('die Seite ist für Suchmaschinen gesperrt', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('die Einstellungen öffnen sich als Seitenleiste und ändern die Schriftgröße @schnell', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Einstellungen' }).click();
  const panel = page.getByRole('dialog', { name: 'Einstellungen' });
  await expect(panel).toBeVisible();
  await checkAccessibility(page);
  await panel.getByRole('spinbutton', { name: 'Schriftgröße in Prozent' }).fill('150');
  await expect(page.locator('html')).toHaveAttribute('style', /--font-scale: 1\.5/);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page.getByRole('button', { name: 'Einstellungen' })).toBeFocused();
});

test('die Listenansicht zeigt dieselben Orte mit Zustand und führt zum Ort', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Orte als Liste' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\?ansicht=liste$/);
  const list = page.getByRole('region', { name: 'Orte der Quest' });
  await expect(list.getByRole('listitem')).toHaveCount(4);
  await expect(list.getByRole('link', { name: /Bastei.*Sächsische Schweiz.*offen/ })).toBeVisible();
  await expect(
    list.getByRole('link', { name: /Albrechtsburg Meißen.*Finale, offen/ }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Orte auf der Karte' })).toBeFocused();
  await checkAccessibility(page);

  await page.reload();
  await expect(list.getByRole('listitem')).toHaveCount(4);
  await list.getByRole('link', { name: /Freiberg/ }).click();
  await expect(page).toHaveURL(/\/ort\/freiberg$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Freiberg');
});

test('Über diese Demo, Impressum und Datenschutz sind eigene Seiten', async ({ page }) => {
  await page.goto('/');
  for (const [link, heading] of [
    ['Über diese Demo', 'Über diese Demo'],
    ['Impressum', 'Impressum'],
    ['Datenschutz', 'Datenschutz'],
  ] as const) {
    await page.goto('/');
    await page.getByRole('link', { name: link, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page.getByText('Demo mit Beispielinhalten', { exact: true })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await checkAccessibility(page);
  }
  await expect(page.getByRole('link', { name: 'kontakt@gartway.de' }).first()).toHaveAttribute(
    'href',
    'mailto:kontakt@gartway.de',
  );
});

/**
 * Ortsschilder in allen Zuständen: offen, begonnen mit „2 von 5“, abgeschlossen
 * und Finale. Der Text steht ganz im Kasten, und an jeder Stelle des Kastens
 * liegt das Schild oben, keine Figur, kein anderes Schild und keine Lesefläche.
 * Haben die Schilder keinen Platz, etwa auf dem Telefon mit 200 Prozent Schrift,
 * zeigt die Karte nummerierte Marken und die Legende nennt die Orte.
 */
test('Ortsschilder wachsen mit dem Text und keine Figur verdeckt sie', async ({ page }, info) => {
  test.setTimeout(120_000);
  await joinGroup(page, groupFor(info, 10), FULL_CLASS);
  const started = placeGames('bastei')
    .slice(0, 2)
    .map((game) => game.id);
  await page.goto('/');
  await prepareProgress(
    page,
    (game) => started.includes(game.gameId) || game.placeId === 'freiberg',
  );
  const places = page.getByRole('list', { name: 'Orte auf der Karte' });
  const states = [
    ['Bastei', 'begonnen, 2 von 5'],
    ['Freiberg', 'abgeschlossen'],
    ['Meißen', 'Finale, offen'],
    ['Bautzen', 'offen'],
  ] as const;

  for (const fontScalePercent of [100, 200]) {
    await page.evaluate((scale) => {
      const key = 'gartway-quest.settings';
      const current = JSON.parse(localStorage.getItem(key) ?? '{}') as object;
      localStorage.setItem(
        key,
        JSON.stringify({ ...current, fontScalePercent: scale, reduceMotion: true }),
      );
    }, fontScalePercent);
    for (const viewport of [
      { width: 1920, height: 1080 },
      { width: 1280, height: 800 },
      { width: 360, height: 780 },
    ]) {
      const label = `${viewport.width} px, ${fontScalePercent} Prozent Schrift`;
      await page.setViewportSize(viewport);
      await page.reload();
      await expect(places.getByRole('link')).toHaveCount(4);
      await page.evaluate(() => document.fonts.ready);
      const numbered = (await places.locator('.numbered-marker').count()) > 0;
      // Mit Figuren überall außer auf dem Telefon mit großer Schrift
      if (viewport.width > 360 || fontScalePercent === 100) expect(numbered, label).toBe(false);
      for (const [name, state] of states) {
        const pattern = numbered ? `^${name}, ${state}$` : `^${name}\\s*${state}$`;
        await expect(places.getByRole('link', { name: new RegExp(pattern) }), label).toHaveCount(1);
      }
      if (numbered) {
        const legend = page.getByRole('complementary', { name: 'Legende zur Karte' });
        await expect(legend.getByRole('link'), label).toHaveCount(4);
        await expect(legend, label).toContainText('Bastei');
        await expect(legend, label).toContainText('begonnen, 2 von 5');
      }
      const problems = await places.evaluate((list) => {
        const found: string[] = [];
        const marks = list.querySelectorAll<HTMLElement>(
          '.place-marker__sign, .numbered-marker__label, .place-number',
        );
        for (const mark of marks) {
          const link = mark.closest('a')!;
          const name = link.getAttribute('aria-label') ?? link.textContent ?? '?';
          const box = mark.getBoundingClientRect();
          const inner = {
            left: box.left + mark.clientLeft,
            right: box.left + mark.clientLeft + mark.clientWidth,
          };
          const walker = document.createTreeWalker(mark, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const node = walker.currentNode;
            if (!node.textContent?.trim() || node.parentElement?.closest('.visually-hidden')) {
              continue;
            }
            const range = document.createRange();
            range.selectNodeContents(node);
            const text = range.getBoundingClientRect();
            if (text.left < inner.left - 0.5 || text.right > inner.right + 0.5) {
              found.push(`${name}: „${node.textContent}“ ragt aus dem Kasten`);
            }
          }
          const inset = 6;
          for (const [x, y] of [
            [box.left + box.width / 2, box.top + box.height / 2],
            [box.left + inset, box.top + inset],
            [box.right - inset, box.top + inset],
            [box.left + inset, box.bottom - inset],
            [box.right - inset, box.bottom - inset],
          ] as const) {
            const hit = document.elementFromPoint(x, y);
            if (!hit || !link.contains(hit)) {
              found.push(`${name}: bei ${Math.round(x)}, ${Math.round(y)} liegt ${hit?.className}`);
            }
          }
        }
        return found;
      });
      expect(problems, label).toEqual([]);
    }
  }
});
