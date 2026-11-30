import { expect, test, type Page } from '@playwright/test';

/**
 * Tabulatorfolge je Ansicht. Der Test drückt vom Anfang der Seite an die
 * Tabulatortaste, bis der Fokus die Seite verlässt oder wieder vorn steht, und
 * hält jede Station mit Rolle und Namen fest. Die Folge liegt je Engine unter
 * `e2e/tabulatorfolge.spec.ts-snapshots/` und wird mit jedem Lauf verglichen.
 * Jede Station muss sichtbar sein, gleiche Namen dürfen nicht überwiegen, und
 * die erste ist der Sprunglink zum Inhalt. Nach einer gewollten Änderung neu
 * aufzeichnen:
 *
 *   pnpm exec playwright test tabulatorfolge --update-snapshots
 */

const VIEWS: Array<[string, string, string | RegExp]> = [
  ['karte', '/', 'Was ist sächsisch?'],
  ['karte-liste', '/?ansicht=liste', 'Was ist sächsisch?'],
  ['schaetzfrage', '/ausprobieren/bastei', 'Wie tief ist es bis zur Elbe?'],
  ['studio-vorbereitet', '/ausprobieren/studio', 'Euer Bild'],
  ['ort-bastei', '/ort/bastei', 'Bastei'],
  ['puzzle', '/ort/bastei/bastei-puzzle', 'Die Brücke aus Stein'],
  ['zeitstrahl', '/ort/bastei/bastei-zeitstrahl', /./],
  ['zuordnen', '/ort/bautzen/bautzen-zuordnen', /./],
  ['dilemma', '/ort/bastei/bastei-dilemma', /./],
  ['kiste', '/kiste', 'Eure Sammelkiste'],
  ['galeriewand', '/galerie', /^Galeriewand/],
  ['beitreten', '/beitreten', /./],
  ['barrierefreiheit', '/barrierefreiheit', /Barrierefreiheit/],
  ['unbekannte-adresse', '/gibt-es-nicht', 'Diese Seite gibt es hier nicht'],
  ['lehrkraefte', '/lehrkraefte', 'Lerngruppen'],
];

/** Rolle und Name des fokussierten Elements, wie Playwright den Barrierebaum liest */
async function focused(page: Page): Promise<string | undefined> {
  const isBody = await page.evaluate(
    () => !document.activeElement || document.activeElement === document.body,
  );
  if (isBody) return undefined;
  const snapshot = await page.locator(':focus').ariaSnapshot();
  // Nur die erste Zeile: Rolle und Name, ohne Inhalt. Uhrzeiten wechseln je Lauf.
  return snapshot
    .split('\n')[0]!
    .replace(/^- /, '')
    .replace(/:$/, '')
    .replace(/\b\d{1,2}:\d{2}\b/g, 'hh:mm');
}

async function record(page: Page, limit = 200): Promise<string[]> {
  // Vom Anfang des Dokuments aus, auch wenn die Ansicht den Fokus selbst setzt,
  // etwa auf ihre Überschrift: ein vorübergehender Anker vor allem anderen
  await page.evaluate(() => {
    const anchor = document.createElement('div');
    anchor.tabIndex = -1;
    document.body.prepend(anchor);
    anchor.focus();
    anchor.addEventListener('blur', () => anchor.remove(), { once: true });
  });
  const steps: string[] = [];
  for (let step = 0; step < limit; step += 1) {
    await page.keyboard.press('Tab');
    const current = await focused(page);
    if (!current || (steps.length > 0 && current === steps[0])) return steps;
    await expect(page.locator(':focus'), `Station ${step + 1}: ${current}`).toBeVisible();
    steps.push(current);
  }
  throw new Error(`Nach ${limit} Stationen steht der Fokus noch immer in der Seite.`);
}

for (const [name, path, heading] of VIEWS) {
  test(`Tabulatorfolge ${name}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const steps = await record(page);
    // Wo eine Kopfleiste vor dem Inhalt steht, springt die erste Station darüber.
    // Die Galeriewand ist eine Anzeige für den Raum ohne Kopfleiste.
    if (name !== 'galeriewand') expect(steps[0]).toBe('link "Zum Inhalt springen"');
    const repeated = steps.filter((step, index) => steps.indexOf(step) !== index);
    // Gleich benannte Elemente dürfen mehrfach vorkommen, etwa „Spielen“ je Station,
    // aber nicht so oft, dass der Fokus im Kreis liefe
    expect(repeated.length, repeated.join('\n')).toBeLessThan(steps.length / 2);
    expect(steps.join('\n') + '\n').toMatchSnapshot(`${name}.txt`);
  });
}
