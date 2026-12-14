import { expect, test, type Page } from '@playwright/test';
import { placeGames, solveGame } from './helpers/solve.ts';
import { fakeVoices, LOCAL_GERMAN_VOICE, presetSettings } from './helpers/speech.ts';

/**
 * Sprache von Teilen (WCAG 3.1.2). Obersorbische Wendungen in deutschen Sätzen
 * tragen `lang="hsb"`, auch in Ansagen, und die Vorleseleiste spricht sie nie
 * mit der deutschen Stimme.
 */

const SORBIAN_LETTERS = /[čćěłńóřšžź]/i;
const SORBIAN_WORDS = /Dobry dźeń|Dźakuju so|Budyšin/;
const matching = placeGames('bautzen').find((game) => game.format === 'matching')!;

/** Text mit obersorbischen Buchstaben, der nicht in einem Element mit `lang="hsb"` steht */
function unmarkedSorbian(page: Page) {
  return page.evaluate((pattern) => {
    const letters = new RegExp(pattern, 'i');
    const main = document.querySelector('#inhalt')!;
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    const found: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? '';
      if (!letters.test(text)) continue;
      if (node.parentElement?.closest('[lang]')?.getAttribute('lang') !== 'hsb') found.push(text);
    }
    return found;
  }, SORBIAN_LETTERS.source);
}

type Spoken = Array<{ voice: string | null; text: string }>;
const spoken = (page: Page) =>
  page.evaluate(() => (window as unknown as { gqSpoken: Spoken }).gqSpoken);

/** Löst das Zuordnen in Bautzen und lässt die Auflösung vorlesen */
async function readResolvedMatching(page: Page): Promise<Spoken> {
  await presetSettings(page, { readAloud: true, reduceMotion: true });
  await page.goto(`/ort/bautzen/${matching.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await solveGame(page, matching);
  await expect(page.locator('.minigame__explanation')).toBeVisible();
  const before = (await spoken(page)).length;
  const start = page.getByRole('button', { name: 'Vorlesen starten' });
  await start.click();
  await expect
    .poll(async () => (await spoken(page)).length > before && (await start.isVisible()), {
      timeout: 30_000,
    })
    .toBe(true);
  return (await spoken(page)).slice(before);
}

test.describe('Sprache von Teilen', () => {
  test('obersorbische Wendungen in Bautzen tragen lang="hsb", auch im Fließtext', async ({
    page,
  }) => {
    await page.goto('/ort/bautzen');
    const lead = page.locator('.place-page__lead');
    await expect(lead.locator('[lang="hsb"]')).toHaveText(['Budyšin']);
    expect(await unmarkedSorbian(page)).toEqual([]);

    await page.goto(`/ort/bautzen/${matching.id}`);
    const main = page.getByRole('main');
    for (let level = 0; level < 3; level += 1) {
      await main.getByRole('button', { name: /ansehen$/ }).click();
    }
    const hints = page.locator('.hint-panel');
    await expect(hints.locator('[lang="hsb"]', { hasText: 'Dobry dźeń' })).toHaveCount(2);
    await expect(hints.locator('[lang="hsb"]', { hasText: 'Budyšin' })).toHaveCount(1);
    expect(await unmarkedSorbian(page)).toEqual([]);

    await solveGame(page, matching);
    const explanation = page.locator('.minigame__explanation');
    await expect(explanation.locator('[lang="hsb"]')).toHaveText([
      'Dobry dźeń',
      'Dźakuju so',
      'Budyšin',
    ]);
    expect(await unmarkedSorbian(page)).toEqual([]);
  });

  test('die Ansage nach einem Paar trägt die Sprache der Wendung', async ({ page }) => {
    await page.goto(`/ort/bautzen/${matching.id}`);
    const columns = page.locator('.matching__column');
    await columns.first().locator('.matching__choice', { hasText: 'Danke' }).click();
    await columns.nth(1).locator('.matching__choice', { hasText: 'Dźakuju so' }).click();
    const live = page.locator('.minigame > [aria-live="polite"]');
    await expect(live).toHaveText('Paar gebildet: Danke und Dźakuju so.');
    await expect(live.locator('[lang="hsb"]')).toHaveText('Dźakuju so');
  });

  test('die Ansage nach einem Paar ersetzt die vorige als ein Stück', async ({ page }) => {
    // Änderte React die Textknoten einzeln, las NVDA mit Firefox die Teile getrennt und
    // umgestellt vor: „Dźakuju so | Paar gebildet: | Danke | und | Punkt“
    await page.goto(`/ort/bautzen/${matching.id}`);
    const columns = page.locator('.matching__column');
    const live = page.locator('.minigame > [aria-live="polite"]');
    await columns.first().locator('.matching__choice', { hasText: 'Danke' }).click();
    await expect(live).toHaveText(/^Danke gewählt\./);
    await live.evaluate((region) => {
      const changes: string[] = [];
      (window as unknown as { ansageAenderungen: string[] }).ansageAenderungen = changes;
      new MutationObserver((records) => {
        for (const record of records) {
          if (record.type === 'characterData') changes.push('Text geändert');
          record.addedNodes.forEach((node) => changes.push(`eingefügt: ${node.textContent}`));
        }
      }).observe(region, { childList: true, characterData: true, subtree: true });
    });
    await columns.nth(1).locator('.matching__choice', { hasText: 'Dźakuju so' }).click();
    await expect(live).toHaveText('Paar gebildet: Danke und Dźakuju so.');
    const changes = await page.evaluate(
      () => (window as unknown as { ansageAenderungen: string[] }).ansageAenderungen,
    );
    expect(changes).toEqual(['eingefügt: Paar gebildet: Danke und Dźakuju so.']);
  });

  test('ohne obersorbische Stimme auf dem Gerät spricht die deutsche Stimme keine Wendung, sie sagt die Sprache', async ({
    page,
  }) => {
    await fakeVoices(page, [
      LOCAL_GERMAN_VOICE,
      { name: 'Netzstimme Obersorbisch', lang: 'hsb', localService: false },
    ]);
    const said = await readResolvedMatching(page);
    expect(said.filter((entry) => SORBIAN_WORDS.test(entry.text))).toEqual([]);
    expect(new Set(said.map((entry) => entry.voice))).toEqual(new Set([LOCAL_GERMAN_VOICE.name]));
    expect(said.map((entry) => entry.text)).toContain(
      '„Wörter auf Obersorbisch“ heißt auf Obersorbisch „Guten Tag“, und „Wörter auf Obersorbisch“ heißt „Danke“.',
    );
  });

  test('mit obersorbischer Stimme auf dem Gerät liest sie die Wendungen damit', async ({
    page,
  }) => {
    const sorbian = { name: 'Gerätestimme Obersorbisch', lang: 'hsb-DE', localService: true };
    await fakeVoices(page, [LOCAL_GERMAN_VOICE, sorbian]);
    const said = await readResolvedMatching(page);
    const german = said.filter((entry) => entry.voice === LOCAL_GERMAN_VOICE.name);
    expect(german.filter((entry) => SORBIAN_WORDS.test(entry.text))).toEqual([]);
    const inSorbian = said.filter((entry) => entry.voice === sorbian.name).map((e) => e.text);
    for (const words of ['Dobry dźeń', 'Dźakuju so', 'Budyšin']) expect(inSorbian).toContain(words);
  });
});
