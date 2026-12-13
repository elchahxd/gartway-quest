import AxeBuilder from '@axe-core/playwright';
import { test, type Page } from '@playwright/test';
import { settle } from './axe.ts';

/**
 * Fehler im Aufbau, die axe nach WCAG nicht oder nur als unentschieden meldet.
 * Die Prüfung entspricht den Regeln, mit denen der Prüfbericht sie fand:
 * doppelte IDs (vnu), `aria-label` an einem Element ohne Rolle (vnu, axe
 * `aria-prohibited-attr`), `fieldset` ohne `legend` (HTMLCS `H71.NoLegend`) und
 * SVG ohne Namen (IBM `svg_graphics_labelled`). Ein SVG braucht keinen Namen,
 * wenn es verborgen ist oder als oberstes SVG in einem benannten Bild steht.
 */
export async function structureProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const describe = (element: Element) => {
      const classes = element.getAttribute('class')?.trim().split(/\s+/).join('.');
      return `<${element.localName}${element.id ? `#${element.id}` : ''}${classes ? `.${classes}` : ''}>`;
    };

    const counts = new Map<string, number>();
    for (const element of document.querySelectorAll('[id]'))
      counts.set(element.id, (counts.get(element.id) ?? 0) + 1);
    for (const [id, count] of counts)
      if (count > 1) problems.push(`ID „${id}“ steht ${count}-mal im Dokument`);

    const generic = ['p', 'span', 'div', 'em', 'strong', 'b', 'i', 'small', 'code', 'abbr'];
    for (const element of document.querySelectorAll('[aria-label]'))
      if (!element.hasAttribute('role') && generic.includes(element.localName))
        problems.push(`aria-label an ${describe(element)} ohne Rolle`);

    for (const fieldset of document.querySelectorAll('fieldset')) {
      const legend = fieldset.firstElementChild;
      if (legend?.localName !== 'legend' || !legend.textContent?.trim())
        problems.push(`${describe(fieldset)} ohne legend`);
    }

    for (const svg of document.querySelectorAll('svg')) {
      if (svg.closest('[aria-hidden="true"]')) continue;
      if (['none', 'presentation'].includes(svg.getAttribute('role') ?? '')) continue;
      const named =
        Boolean(svg.getAttribute('aria-label')?.trim()) ||
        svg.hasAttribute('aria-labelledby') ||
        [...svg.children].some((child) => child.localName === 'title' && child.textContent?.trim());
      if (named) continue;
      const outer = svg.parentElement?.closest('svg');
      const image = svg.parentElement?.closest('[role="img"]');
      if (!outer && image?.matches('[aria-label], [aria-labelledby]')) continue;
      problems.push(`SVG ohne Namen: ${describe(svg)} in ${describe(outer ?? svg.parentElement!)}`);
    }
    return problems;
  });
}

/**
 * Absätze, die axe für Überschriften hält (`p-as-heading`). Die Regel ist bei
 * axe als experimentell markiert und läuft nur, wenn man sie nennt. In Firefox
 * läuft axe nicht (`e2e/helpers/axe.ts`), dort liefert die Prüfung `undefined`.
 */
export async function paragraphsAsHeadings(page: Page): Promise<string[] | undefined> {
  if (page.context().browser()?.browserType().name() === 'firefox') {
    test.info().annotations.push({ type: 'axe', description: 'in Firefox ausgelassen' });
    return undefined;
  }
  await settle(page);
  const result = await new AxeBuilder({ page }).withRules(['p-as-heading']).analyze();
  return result.violations.flatMap((violation) =>
    violation.nodes.map((node) => node.target.join(' ')),
  );
}
