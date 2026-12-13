import { expect, test, type Page } from '@playwright/test';
import { contrastRatio, decodePng } from './helpers/kontrast.ts';
import { LOCAL_GERMAN_VOICE, fakeVoices, presetSettings, readView } from './helpers/speech.ts';
import { placeGames, type GameJson } from './helpers/solve.ts';

/**
 * Was die Vorleseleiste liest und wie sie es zeigt: Die Begriffe im Zuordnen
 * und die Teile im Puzzle gehören zum Inhalt und werden vorgelesen, obwohl sie
 * Schaltflächen sind. Die Hervorhebung des Satzes hebt sich mit mindestens
 * 3 : 1 von der Seite ab. Ohne Stimme auf dem Gerät sagt die Leiste, wenn nur
 * ein Teil der Sätze eine Aufnahme hat. Pause hält auch dann, wenn die Stimme
 * den laufenden Satz trotzdem beendet.
 */

type Rgb = [number, number, number];

const games = placeGames('bastei');
const matching = games.find((game) => game.format === 'matching')!;
const puzzle = games.find((game) => game.format === 'puzzle')! as GameJson & {
  pieces: Array<{ standard: string; plain: string }>;
};

/** Ohne Satzzeichen am Ende, wie die Leiste einen Satz mit und ohne Punkt spricht */
const bare = (text: string) => text.replace(/[.!?…]+$/u, '');

async function readAloud(page: Page, url: string) {
  await fakeVoices(page, [LOCAL_GERMAN_VOICE]);
  await presetSettings(page, { readAloud: true, reduceMotion: true });
  await page.goto(url);
  await expect(page.locator('.minigame')).toBeVisible();
  return (await readView(page)).map(bare);
}

test('liest im Zuordnen jeden Begriff beider Spalten und die gebildeten Paare vor', async ({
  page,
}) => {
  const spoken = await readAloud(page, `/ort/bastei/${matching.id}`);
  for (const entry of [...matching.left!, ...matching.right!]) {
    expect(spoken, entry.label.standard).toContain(bare(entry.label.standard));
  }

  // Ein Paar: rechts steht „gehört zu …“ als eigener Satz, nicht an den Begriff geklebt
  const [leftId, rightId] = matching.pairs![0]!;
  const left = matching.left!.find((entry) => entry.id === leftId)!.label.standard;
  const right = matching.right!.find((entry) => entry.id === rightId)!.label.standard;
  await page.locator('.matching__column').first().getByRole('button', { name: left }).click();
  await page
    .locator('.matching__column')
    .nth(1)
    .getByRole('button', { name: new RegExp(`^${right}`) })
    .click();
  const paired = (await readView(page)).map(bare);
  expect(paired).toContain(bare(right));
  expect(paired).toContain(`gehört zu ${bare(left)}`);
});

test('liest im Puzzle jedes Teil mit seinem Platz vor', async ({ page }) => {
  const spoken = await readAloud(page, `/ort/bastei/${puzzle.id}`);
  const places = spoken.filter((sentence) => /^Platz \d+, /.test(sentence));
  expect(places).toHaveLength(puzzle.pieces.length);
  for (const piece of puzzle.pieces) {
    expect(spoken, piece.standard).toContain(bare(piece.standard));
  }
});

/** Häufigste Farbe eines Ausschnitts */
function dominant(png: Buffer): Rgb {
  const bitmap = decodePng(png);
  const counts = new Map<string, { color: Rgb; count: number }>();
  for (let index = 0; index < bitmap.data.length; index += 4) {
    const color: Rgb = [bitmap.data[index]!, bitmap.data[index + 1]!, bitmap.data[index + 2]!];
    const key = color.join();
    const entry = counts.get(key) ?? { color, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)[0]!.color;
}

/** Dunkelste oder hellste Farbe gegen den Grund: die Schrift im Ausschnitt */
function strongest(png: Buffer, ground: Rgb): Rgb {
  const bitmap = decodePng(png);
  let best = ground;
  for (let index = 0; index < bitmap.data.length; index += 4) {
    const color: Rgb = [bitmap.data[index]!, bitmap.data[index + 1]!, bitmap.data[index + 2]!];
    if (contrastRatio(color, ground) > contrastRatio(best, ground)) best = color;
  }
  return best;
}

for (const theme of ['day', 'evening'] as const) {
  test(`die Hervorhebung hebt sich mit mindestens 3 : 1 von der Seite ab, ${theme === 'day' ? 'Tag' : 'Abend'}`, async ({
    page,
  }) => {
    // Die Stimme spricht den ersten Satz ohne Ende, er bleibt hervorgehoben
    await fakeVoices(page, [LOCAL_GERMAN_VOICE], { endless: true });
    await presetSettings(page, { readAloud: true, reduceMotion: true, theme });
    await page.goto(`/ort/bastei/${matching.id}`);
    await expect(page.locator('.minigame')).toBeVisible();
    // Laden die Schriften erst nach dem Messen, bricht der Text um und der Ausschnitt trifft daneben
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole('button', { name: 'Vorlesen starten' }).click();
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();

    const box = await page.evaluate(() => {
      const registry = (CSS as unknown as { highlights?: Map<string, Iterable<Range>> }).highlights;
      const range = registry?.get('vorlesen') && [...registry.get('vorlesen')!][0];
      const rect = range
        ? range.getClientRects()[0]!
        : document.querySelector('.read-aloud--current')!.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    });
    expect(box.width).toBeGreaterThan(8);
    const clip = {
      x: Math.floor(box.x),
      y: Math.floor(box.y),
      width: Math.ceil(box.width),
      height: Math.ceil(box.height),
    };
    const marked = await page.screenshot({ clip, animations: 'disabled', caret: 'hide' });
    await page.evaluate(() => {
      const registry = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
      registry?.delete('vorlesen');
      document.querySelector('.read-aloud--current')?.classList.remove('read-aloud--current');
    });
    const plain = await page.screenshot({ clip, animations: 'disabled', caret: 'hide' });
    await test.info().attach('mit Hervorhebung', { body: marked, contentType: 'image/png' });
    await test.info().attach('ohne Hervorhebung', { body: plain, contentType: 'image/png' });

    const mark = dominant(marked);
    const ground = dominant(plain);
    expect(
      contrastRatio(mark, ground),
      `Hervorhebung ${mark} gegen Seite ${ground}`,
    ).toBeGreaterThanOrEqual(3);
    expect(
      contrastRatio(strongest(marked, mark), mark),
      'Schrift auf der Hervorhebung',
    ).toBeGreaterThanOrEqual(4.5);
  });
}

/** Spielt Aufnahmen nicht ab, sondern merkt sich die Dateien und meldet gleich ihr Ende */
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

test('ohne Stimme auf dem Gerät sagt die Leiste, wenn keine oder nur einzelne Sätze eine Aufnahme haben', async ({
  page,
}) => {
  await fakeVoices(page, [{ name: 'Netzstimme Deutsch', lang: 'de-DE', localService: false }]);
  await fakePlayback(page);
  await presetSettings(page, { readAloud: true, reduceMotion: true });
  const bar = page.getByRole('region', { name: 'Vorlesen' });
  const start = page.getByRole('button', { name: 'Vorlesen starten' });

  // Freiberg hat Aufnahmen nur für einzelne Sätze
  await page.goto('/ort/freiberg');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await start.click();
  const partial = /^Für diese Ansicht gibt es nur für \d+ von \d+ Sätzen eine Aufnahme\./;
  await expect(bar.locator('.read-aloud__note')).toHaveText(partial);
  await expect(bar.getByRole('status')).toHaveText(partial);
  await expect(start).toBeVisible({ timeout: 30_000 });
  // Der Hinweis bleibt nach dem Vorlesen stehen, bis die Ansicht wechselt
  await expect(bar.locator('.read-aloud__note')).toHaveText(partial);

  // Auf dem Schnellweg hat jeder Satz eine Aufnahme, dort gibt es keinen Hinweis
  await page.goto('/ausprobieren/bastei');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await start.click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { gqPlayed: string[] }).gqPlayed.length))
    .toBeGreaterThan(0);
  await expect(start).toBeVisible({ timeout: 30_000 });
  await expect(bar.locator('.read-aloud__note')).toHaveCount(0);
  await expect(bar.getByRole('status')).toHaveText('');

  // Im Lehrkräftebereich hat kein Satz eine Aufnahme
  await page.goto('/lehrkraefte');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await start.click();
  await expect(bar.getByRole('status')).toHaveText(/^Für diese Ansicht gibt es keine Aufnahme\./);
  await expect(start).toBeVisible();
});

test('Pause hält, auch wenn die Stimme den laufenden Satz trotzdem beendet', async ({ page }) => {
  // Chrome und Edge beenden unter Windows den laufenden Satz nach pause() oft trotzdem.
  // Die Teststimme tut das immer: Jeder Satz endet nach 600 ms, auch in der Pause.
  await fakeVoices(page, [LOCAL_GERMAN_VOICE], { pace: 600 });
  await presetSettings(page, { readAloud: true, reduceMotion: true });
  await page.goto('/ort/bastei');
  await expect(page.locator('#inhalt h1')).toBeVisible();
  const spokenCount = () =>
    page.evaluate(() => (window as unknown as { gqSpoken: unknown[] }).gqSpoken.length);
  const bar = page.getByRole('region', { name: 'Vorlesen' });
  await bar.getByRole('button', { name: 'Vorlesen starten' }).click();
  await expect.poll(spokenCount).toBeGreaterThan(0);
  await bar.getByRole('button', { name: 'Pause' }).click();
  const atPause = await spokenCount();
  await expect(bar.getByRole('button', { name: 'Fortsetzen' })).toBeVisible();
  // Der Satz endet in der Pause, die Leiste liest trotzdem nicht weiter
  await page.waitForTimeout(1500);
  await expect(bar.getByRole('button', { name: 'Fortsetzen' })).toBeVisible();
  expect(await spokenCount()).toBe(atPause);
  // Fortsetzen liest ab dem nächsten Satz weiter
  await bar.getByRole('button', { name: 'Fortsetzen' }).click();
  await expect.poll(spokenCount).toBe(atPause + 1);
  await expect(bar.getByRole('button', { name: 'Pause' })).toBeVisible();
});
