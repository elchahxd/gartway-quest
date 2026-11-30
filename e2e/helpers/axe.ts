import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Wartet, bis Schriften geladen und Übergänge beendet sind. Sonst misst axe
 * Kontraste mitten in einer Bewegung, und Firefox stürzt beim ersten Lauf in
 * einem frischen Prozess gelegentlich ab, wenn axe während des Schriftladens
 * läuft.
 */
export async function settle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    );
  });
}

/**
 * Prüft die Seite mit axe-core nach WCAG 2.1 A und AA. In Firefox läuft axe
 * nicht, weil der Inhaltsprozess dieser Firefox-Fassung unter axe auf der
 * Spielansicht gelegentlich mit Signal 11 abstürzt (`docs/entscheidungen.md`).
 * Dieselben Abläufe laufen in Firefox ohne axe, axe läuft in Chromium und WebKit.
 */
export async function checkAccessibility(page: Page, region?: string) {
  if (page.context().browser()?.browserType().name() === 'firefox') {
    test.info().annotations.push({ type: 'axe', description: 'in Firefox ausgelassen' });
    return;
  }
  await settle(page);
  let builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  if (region) builder = builder.include(region);
  const result = await builder.analyze();
  // Je Knoten auch die Meldung der Prüfung, bei Kontrasten mit Farben und Verhältnis
  const violations = result.violations.map(
    (v) =>
      `${v.id}: ${v.help} (${v.nodes
        .map((n) => {
          const details = [...n.any, ...n.all, ...n.none].map((c) => c.message).join('; ');
          return details ? `${n.target.join(' ')}: ${details}` : n.target.join(' ');
        })
        .join(', ')})`,
  );
  expect(violations, violations.join('\n')).toEqual([]);
}
