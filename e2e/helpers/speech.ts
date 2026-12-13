import { expect, type Page } from '@playwright/test';
import { untilPackageCached } from './offline.ts';
import { placeGames, solveGame, type GameJson, type Variant } from './solve.ts';

/** Legt die Einstellungen vor dem Laden der Seite fest. */
export async function presetSettings(page: Page, values: Record<string, unknown>) {
  await page.addInitScript((data) => {
    localStorage.setItem('gartway-quest.settings', JSON.stringify(data));
  }, values);
}

/**
 * Bildet die Stimmen des Geräts nach und merkt sich, welche Stimme was spricht.
 * Jeder Satz endet nach `pace` ms, ohne Angabe nach 20 ms, mit
 * `{ endless: true }` nie von selbst.
 */
export async function fakeVoices(
  page: Page,
  voices: Array<{ name: string; lang: string; localService: boolean }>,
  { endless = false, pace = 20 } = {},
) {
  await page.addInitScript(
    ({ list, endless, pace }) => {
      const spoken: Array<{ voice: string | null; text: string }> = [];
      (window as unknown as { gqSpoken: typeof spoken }).gqSpoken = spoken;
      class Utterance {
        text: string;
        voice: { name: string } | null = null;
        lang = '';
        rate = 1;
        onend: (() => void) | null = null;
        constructor(text: string) {
          this.text = text;
        }
      }
      const synth = {
        getVoices: () => list.map((entry) => ({ ...entry, default: false, voiceURI: entry.name })),
        speak: (utterance: Utterance) => {
          spoken.push({ voice: utterance.voice?.name ?? null, text: utterance.text });
          if (!endless) setTimeout(() => utterance.onend?.(), pace);
        },
        cancel: () => undefined,
        pause: () => undefined,
        resume: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      };
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        value: Utterance,
        configurable: true,
      });
    },
    { list: voices, endless, pace },
  );
}

export const LOCAL_GERMAN_VOICE = { name: 'Gerätestimme', lang: 'de-DE', localService: true };

const spokenTexts = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { gqSpoken: Array<{ text: string }> }).gqSpoken.map(
      (entry) => entry.text,
    ),
  );

/**
 * Lässt die Vorleseleiste die ganze Ansicht vorlesen und gibt die Sätze zurück.
 * Setzt `fakeVoices` mit einer deutschen Stimme auf dem Gerät voraus.
 */
export async function readView(page: Page): Promise<string[]> {
  const before = (await spokenTexts(page)).length;
  const start = page.getByRole('button', { name: 'Vorlesen starten' });
  await start.click();
  await expect
    .poll(async () => (await spokenTexts(page)).length > before && (await start.isVisible()), {
      timeout: 30_000,
    })
    .toBe(true);
  return (await spokenTexts(page)).slice(before);
}

/** Ein falscher Versuch je Format. Das Dilemma kennt keinen. */
async function failOnce(page: Page, game: GameJson, variant: Variant) {
  switch (game.format) {
    case 'estimate': {
      const field = page.getByLabel(/^Eure Schätzung in /);
      await field.fill(String(Math.round((game.answer ?? 0) * 2)));
      await page.getByRole('button', { name: /Schätzung abgeben$/ }).click();
      return true;
    }
    case 'puzzle':
      await page.getByRole('button', { name: 'Bild prüfen' }).click();
      return true;
    case 'timeline':
      await page.getByRole('button', { name: 'Reihenfolge prüfen' }).click();
      return true;
    case 'matching': {
      const label = (side: 'left' | 'right', id: string) => {
        const text = game[side]!.find((entry) => entry.id === id)!.label;
        return variant === 'plain' ? (text.plain ?? text.standard) : text.standard;
      };
      const left = page.locator('.matching__column').first();
      const right = page.locator('.matching__column').nth(1);
      const pairs = game.pairs!;
      for (const [index, [l]] of pairs.entries()) {
        await left
          .locator('.matching__choice', { hasText: label('left', l) })
          .first()
          .click();
        await right
          .locator('.matching__choice', {
            hasText: label('right', pairs[(index + 1) % pairs.length]![1]),
          })
          .first()
          .click();
      }
      await page.getByRole('button', { name: 'Paare prüfen' }).click();
      return true;
    }
    default:
      return false;
  }
}

type Collect = (page: Page) => Promise<void>;

/** Start, alle Hinweise und drei Fehlversuche bis zur Auflösung */
async function readFailures(
  page: Page,
  url: string,
  game: GameJson,
  variant: Variant,
  collect: Collect,
) {
  await page.goto(url);
  await expect(page.locator('.minigame')).toBeVisible();
  await collect(page);
  for (let level = 0; level < 3; level += 1) {
    const hint = page.locator('.minigame').getByRole('button', { name: /ansehen$/ });
    if ((await hint.count()) === 0) break;
    await hint.first().click();
    await collect(page);
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (!(await failOnce(page, game, variant))) break;
    await expect(page.locator('.minigame__feedback, .minigame__result').first()).toBeVisible();
    await collect(page);
    const again = page.getByRole('button', { name: /^(Weiter versuchen|Noch einmal schätzen)$/ });
    if ((await again.count()) === 0) break;
    await again.first().click();
  }
}

/** Das gelöste Spiel mit Erklärung und Item */
async function readSuccess(
  page: Page,
  url: string,
  game: GameJson,
  variant: Variant,
  collect: Collect,
) {
  await page.goto(url);
  await expect(page.locator('.minigame')).toBeVisible();
  await solveGame(page, game, variant);
  await collect(page);
}

/**
 * Alle Sätze, die die Vorleseleiste auf dem Schnellweg und am Ort Bastei
 * vorliest. `open` liefert eine Seite in einem frischen Kontext mit deutscher
 * Gerätestimme und der Sprachfassung `variant`, damit jeder Weg ohne
 * gespeicherten Spielstand beginnt.
 */
export async function coveredSentences(
  open: () => Promise<Page>,
  variant: Variant,
): Promise<string[]> {
  const sentences = new Set<string>();
  const collect: Collect = async (page) => {
    for (const text of await readView(page)) sentences.add(text);
  };
  const [estimate, ...others] = placeGames('bastei');

  // Schnellweg: Karte, Schätzfrage, Sandstein in der Kiste, vorbereitetes Studio
  let page = await open();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await collect(page);
  await readSuccess(page, '/ausprobieren/bastei', estimate!, variant, collect);
  await page.goto('/ausprobieren/studio');
  await expect(page.getByTestId('collage-preview')).toBeVisible();
  await collect(page);
  // „Für unterwegs“ in beiden Zuständen. Nach dem ersten Besuch legt der Service
  // Worker das Paket ab, dann steht dort „Bereit für unterwegs“.
  await untilPackageCached(page);
  await page.goto('/ort/bastei');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Bereit für unterwegs', { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await collect(page);
  await page.context().close();
  // Auf einem neuen Gerät liegt noch nichts bereit
  page = await open();
  await page.goto('/ort/bastei');
  await expect(page.getByRole('button', { name: 'Für unterwegs laden' })).toBeVisible();
  await collect(page);
  await page.context().close();

  const paths: Array<[string, GameJson]> = [
    ['/ausprobieren/bastei', estimate!],
    ...[estimate!, ...others].map((game): [string, GameJson] => [`/ort/bastei/${game.id}`, game]),
  ];
  for (const [url, game] of paths) {
    page = await open();
    await readFailures(page, url, game, variant, collect);
    await page.context().close();
    if (url.startsWith('/ort/')) {
      page = await open();
      await readSuccess(page, url, game, variant, collect);
      await page.context().close();
    }
  }
  return [...sentences];
}
