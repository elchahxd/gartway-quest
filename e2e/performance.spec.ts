import { expect, test } from '@playwright/test';
import { BUDGET, gzipBytes, loadedScripts } from '../tools/performance/lab.ts';

/**
 * Budget für das JavaScript der Spielansicht: höchstens 220 KB nach gzip, alles, was die
 * Seite bis zum gewonnenen Item lädt. LCP und INP misst `pnpm leistung` gedrosselt gegen
 * den Container (docs/leistung.md), weil Zeiten hier vom Prüfrechner abhängen.
 */
test('die Spielansicht lädt höchstens 220 KB JavaScript nach gzip', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Die Größe hängt nicht von der Engine ab.');
  await page.goto('/ausprobieren/bastei');
  await page.getByLabel('Eure Schätzung in Meter').fill('190');
  await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
  await expect(page.getByRole('complementary', { name: 'Das habt ihr gewonnen' })).toBeVisible();
  const scripts = await loadedScripts(page);
  const bytes = await gzipBytes(
    page,
    scripts.map((script) => script.url),
  );
  test.info().annotations.push({
    type: 'JavaScript gzip',
    description: `${bytes} Byte in ${scripts.length} Dateien`,
  });
  expect(bytes).toBeLessThanOrEqual(BUDGET.jsBytes);
});
