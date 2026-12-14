import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import {
  LOCAL_GERMAN_VOICE,
  coveredSentences,
  fakeVoices,
  presetSettings,
} from './helpers/speech.ts';
import type { Variant } from './helpers/solve.ts';

/**
 * Vorlesen mit Aufnahmen für Geräte ohne deutsche Stimme: Die Aufnahmen decken
 * jeden Satz ab, den die Vorleseleiste auf dem Schnellweg und am Ort Bastei
 * vorliest, in beiden Sprachfassungen. Ohne Stimme auf dem Gerät spielt die App
 * sie ab, auch ohne Netz, und nutzt nie eine Stimme aus dem Netz.
 *
 * Mit `SPEECH_SENTENCES_FILE=<Datei>` schreibt der erste Test die Sätze in die
 * Datei, statt die Abdeckung zu prüfen. Daraus entstehen die Aufnahmen
 * (`pnpm vorlesen:aufnehmen`).
 */

interface RecordingIndex {
  voice: string;
  sentences: Record<string, string>;
}

const INDEX_FILE = new URL('../apps/web/public/vorlesen/index.json', import.meta.url);
// Beim ersten Erzeugen gibt es noch kein Verzeichnis der Aufnahmen
const index: RecordingIndex = existsSync(INDEX_FILE)
  ? (JSON.parse(readFileSync(INDEX_FILE, 'utf8')) as RecordingIndex)
  : { voice: '', sentences: {} };

function opener(browser: Browser, baseURL: string | undefined, variant: Variant) {
  return async () => {
    const page = await (await browser.newContext({ baseURL, locale: 'de-DE' })).newPage();
    await fakeVoices(page, [LOCAL_GERMAN_VOICE]);
    await presetSettings(page, {
      readAloud: true,
      reduceMotion: true,
      plainLanguage: variant === 'plain',
    });
    return page;
  };
}

test('Aufnahmen decken Schnellweg und Bastei in beiden Sprachfassungen ab', async ({
  browser,
  browserName,
  baseURL,
}) => {
  test.skip(browserName !== 'chromium', 'Die Sätze sind in jeder Engine gleich.');
  test.setTimeout(600_000);
  const result: Record<Variant, string[]> = { standard: [], plain: [] };
  for (const variant of ['standard', 'plain'] as const) {
    result[variant] = await coveredSentences(opener(browser, baseURL, variant), variant);
    expect(result[variant].length, variant).toBeGreaterThan(100);
  }
  const target = process.env.SPEECH_SENTENCES_FILE;
  if (target) {
    writeFileSync(target, `${JSON.stringify(result, null, 2)}\n`);
    return;
  }
  const missing = [...result.standard, ...result.plain].filter(
    (sentence) => !(sentence in index.sentences),
  );
  expect(missing, 'Sätze ohne Aufnahme, neu erzeugen mit pnpm vorlesen:saetze').toEqual([]);
});

/** Ersetzt die Wiedergabe und merkt sich, welche Datei wann spielt. */
async function fakePlayback(page: Page) {
  await page.addInitScript(() => {
    const played: string[] = [];
    const rates: number[] = [];
    (window as unknown as { gqPlayed: string[] }).gqPlayed = played;
    (window as unknown as { gqRates: number[] }).gqRates = rates;
    HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
      played.push(new URL(this.src).pathname);
      rates.push(this.playbackRate);
      setTimeout(() => this.dispatchEvent(new Event('ended')), 20);
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = () => undefined;
  });
}

const played = (page: Page) =>
  page.evaluate(() => (window as unknown as { gqPlayed: string[] }).gqPlayed);

/** Tempo, mit dem die Stimme spricht oder die Aufnahmen spielen, je Satz. */
const rates = (page: Page) =>
  page.evaluate(() => (window as unknown as { gqRates: number[] }).gqRates);

/** Dauer der Bewegungen aus den Tokens in Millisekunden: kurz, mittel, lang. */
const tokenDurations = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.transitionDuration =
      'var(--duration-short), var(--duration-medium), var(--duration-long)';
    document.body.append(probe);
    const value = getComputedStyle(probe).transitionDuration;
    probe.remove();
    return value.split(',').map((part) => parseFloat(part) * 1000);
  });

test('ohne deutsche Stimme liest die App Aufnahmen vor, auch ohne Netz, nie mit einer Netzstimme', async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  await fakeVoices(page, [{ name: 'Netzstimme Deutsch', lang: 'de-DE', localService: false }]);
  await fakePlayback(page);
  await presetSettings(page, { readAloud: true, reduceMotion: true });
  await page.goto('/ausprobieren/bastei');

  await page.getByRole('button', { name: 'Einstellungen' }).click();
  const panel = page.getByRole('dialog', { name: 'Einstellungen' });
  await expect(panel.getByRole('switch', { name: 'Vorlesen' })).toBeChecked();
  await expect(panel).toContainText('Aufnahmen einer freien Stimme');
  await checkAccessibility(page);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Vorlesen starten' }).click();
  await expect.poll(async () => (await played(page)).length).toBeGreaterThan(3);
  const files = await played(page);
  expect(files[0]).toBe(`/vorlesen/${index.sentences['Wie tief ist es bis zur Elbe?']}`);
  expect(files[1]).toBe(
    `/vorlesen/${index.sentences['Wie hoch liegt die Aussicht auf der Bastei über der Elbe?']}`,
  );
  expect(
    await page.evaluate(() => (window as unknown as { gqSpoken: unknown[] }).gqSpoken),
    'keine Netzstimme',
  ).toEqual([]);
  await expect(page.getByRole('button', { name: 'Vorlesen starten' })).toBeVisible({
    timeout: 30_000,
  });

  // Die Aufnahmen liegen danach vollständig im Gerät und gehen ohne Netz
  const total = new Set(Object.values(index.sentences)).size;
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const keys = await (await caches.open('gartway-quest-vorlesen-v1')).keys();
          return keys.filter((request) => request.url.endsWith('.mp3')).length;
        }),
      { timeout: 60_000 },
    )
    .toBe(total);
  // Ohne Netz lädt nur der Service Worker die Seite neu. Er richtet sich neben den
  // Aufnahmen ein, in WebKit aus dem Container auch erst nach ihnen.
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  await context.setOffline(true);
  await page.reload();
  const first = `/vorlesen/${index.sentences['Wie tief ist es bis zur Elbe?']}`;
  const offline = await page.evaluate(async (url) => {
    const response = await fetch(url);
    return { status: response.status, type: response.headers.get('content-type') };
  }, first);
  expect(offline).toEqual({ status: 200, type: 'audio/mpeg' });
  await context.setOffline(false);
});

for (const [setup, voices] of [
  ['mit Stimme auf dem Gerät', [LOCAL_GERMAN_VOICE]],
  ['mit Aufnahmen', []],
] as const) {
  test(`Ton erst nach „Vorlesen starten“, ${setup}`, async ({ page }) => {
    await fakeVoices(page, [...voices]);
    await fakePlayback(page);
    await presetSettings(page, { readAloud: true, reduceMotion: true });
    const silent = async (view: string) => {
      const start = page.getByRole('button', { name: 'Vorlesen starten' });
      await expect(start, view).toBeVisible();
      // Was von selbst spielte, hätte nach dem Laden der Ansicht begonnen
      await page.waitForTimeout(1500);
      expect(
        await page.evaluate(() => ({
          spoken: (window as unknown as { gqSpoken: unknown[] }).gqSpoken.length,
          played: (window as unknown as { gqPlayed: string[] }).gqPlayed.length,
          autoplay: document.querySelectorAll('audio[autoplay], video[autoplay]').length,
        })),
        view,
      ).toEqual({ spoken: 0, played: 0, autoplay: 0 });
    };
    await page.goto('/ausprobieren/bastei');
    await silent('Schätzfrage');
    await page.goto('/ort/bastei');
    await silent('Ort Bastei');

    await page.getByRole('button', { name: 'Vorlesen starten' }).click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { gqSpoken: unknown[] }).gqSpoken.length +
            (window as unknown as { gqPlayed: string[] }).gqPlayed.length,
        ),
      )
      .toBeGreaterThan(0);
  });
}

for (const [label, tempo, rate, factor] of [
  ['Ruhig', 'calm', 0.85, 1.15],
  ['Normal', 'normal', 1, 1],
  ['Zügig', 'brisk', 1.15, 0.75],
] as const) {
  test(`Tempo „${label}“ gilt für Stimme, Aufnahmen und Bewegung`, async ({ browser, baseURL }) => {
    for (const voices of [[LOCAL_GERMAN_VOICE], []]) {
      const context = await browser.newContext({
        baseURL,
        locale: 'de-DE',
        reducedMotion: 'no-preference',
      });
      const page = await context.newPage();
      await fakeVoices(page, [...voices]);
      await fakePlayback(page);
      // Die nachgebildete Stimme merkt sich das Tempo jedes Satzes wie die Aufnahmen
      await page.addInitScript(() => {
        const synth = window.speechSynthesis as unknown as {
          speak: (utterance: { rate: number }) => void;
        };
        const speak = synth.speak;
        synth.speak = (utterance) => {
          (window as unknown as { gqRates: number[] }).gqRates.push(utterance.rate);
          speak(utterance);
        };
      });
      const reduced = voices.length === 0;
      await presetSettings(page, { readAloud: true, reduceMotion: reduced, tempo });
      await page.goto('/ausprobieren/bastei');
      await page.getByRole('button', { name: 'Einstellungen' }).click();
      await expect(page.getByRole('radio', { name: label })).toBeChecked();
      await page.keyboard.press('Escape');

      // Mit „Bewegung reduzieren“ fällt jede Bewegung der Tokens weg, sonst gilt der Faktor
      const durations = await tokenDurations(page);
      const expected = reduced ? [1, 1, 1] : [150, 300, 520].map((ms) => ms * factor);
      expected.forEach((ms, at) => expect(durations[at]).toBeCloseTo(ms, 0));

      await page.getByRole('button', { name: 'Vorlesen starten' }).click();
      await expect.poll(async () => (await rates(page)).length).toBeGreaterThan(1);
      expect(new Set(await rates(page)), reduced ? 'Aufnahmen' : 'Stimme').toEqual(new Set([rate]));
      await context.close();
    }
  });
}

test('die Aufnahmen sind abspielbar', async ({ page }) => {
  await page.goto('/');
  const file = index.sentences['Wie tief ist es bis zur Elbe?'];
  const duration = await page.evaluate(
    (url) =>
      new Promise<number>((resolve, reject) => {
        const audio = new Audio(url);
        audio.preload = 'metadata';
        audio.addEventListener('loadedmetadata', () => resolve(audio.duration));
        audio.addEventListener('error', () => reject(new Error(`${url} lässt sich nicht laden`)));
      }),
    `/vorlesen/${file}`,
  );
  expect(duration).toBeGreaterThan(0.5);
  expect(duration).toBeLessThan(10);
});
