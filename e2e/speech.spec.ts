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
    (window as unknown as { gqPlayed: string[] }).gqPlayed = played;
    HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
      played.push(new URL(this.src).pathname);
      setTimeout(() => this.dispatchEvent(new Event('ended')), 20);
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = () => undefined;
  });
}

const played = (page: Page) =>
  page.evaluate(() => (window as unknown as { gqPlayed: string[] }).gqPlayed);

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
