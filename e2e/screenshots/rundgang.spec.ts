import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Rundgang als Video: Schnellweg, Lehrkräfteansicht und Galeriewand, höchstens
 * 90 Sekunden, als WebM nach `docs/bilder/rundgang.webm`. Ein Zeiger und kurze
 * Unterschriften erscheinen nur in der Aufnahme, nicht in der App.
 *
 *   pnpm rundgang
 */

const target = join(process.env.SCREENSHOT_DIR ?? 'docs/bilder', 'rundgang.webm');
const selection = process.env.SCREENSHOT_VIEWS?.split(',').filter(Boolean);
const SIZE = { width: 1280, height: 800 };

test.skip(!!selection && !selection.includes('rundgang'), 'nicht ausgewählt');

/** Zeiger und Unterschrift als Ebene über der Seite, nur für die Aufnahme */
function overlay() {
  const install = () => {
    const pointer = document.createElement('div');
    pointer.setAttribute('aria-hidden', 'true');
    pointer.style.cssText =
      'position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;' +
      'background:rgba(255,196,0,.55);border:3px solid #10204a;pointer-events:none;left:-40px;top:-40px;' +
      'transition:transform 120ms ease-out';
    const caption = document.createElement('p');
    caption.setAttribute('aria-hidden', 'true');
    caption.style.cssText =
      'position:fixed;z-index:2147483646;left:50%;bottom:20px;transform:translateX(-50%);margin:0;' +
      'max-width:80%;padding:10px 18px;border-radius:12px;background:#10204a;color:#fff;' +
      'font:600 20px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none;opacity:0;' +
      'transition:opacity 200ms ease-out';
    document.body.append(pointer, caption);
    addEventListener('mousemove', (event) => {
      pointer.style.left = `${event.clientX}px`;
      pointer.style.top = `${event.clientY}px`;
    });
    addEventListener('mousedown', () => (pointer.style.transform = 'scale(0.7)'));
    addEventListener('mouseup', () => (pointer.style.transform = ''));
    (window as unknown as { gqCaption: (text: string) => void }).gqCaption = (text) => {
      caption.textContent = text;
      caption.style.opacity = text ? '1' : '0';
    };
  };
  if (document.body) install();
  else addEventListener('DOMContentLoaded', install);
}

async function caption(page: Page, text: string) {
  await page.evaluate((value) => {
    (window as unknown as { gqCaption?: (text: string) => void }).gqCaption?.(value);
  }, text);
}

/** Bewegt den Zeiger sichtbar zum Ziel und tippt es an */
async function tap(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error('Ziel ist nicht sichtbar');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 20 });
  await page.waitForTimeout(250);
  await target.click();
}

async function scrollBy(page: Page, distance: number) {
  for (let step = 0; step < 10; step += 1) {
    await page.mouse.wheel(0, distance / 10);
    await page.waitForTimeout(60);
  }
}

/**
 * Playwright nimmt mit hoher Datenrate auf. Mit FFmpeg wird die Datei als VP9 bei
 * gleicher Größe und Bildrate etwa um den Faktor fünf kleiner. Ohne FFmpeg bleibt
 * die Aufnahme, wie sie ist.
 */
function compress(raw: string, output: string) {
  try {
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      raw,
      '-c:v',
      'libvpx-vp9',
      '-crf',
      '40',
      '-b:v',
      '0',
      '-row-mt',
      '1',
      '-an',
      '-map_metadata',
      '-1',
      output,
    ]);
  } catch {
    copyFileSync(raw, output);
  }
}

test('Rundgang als Video', async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  const videos = mkdtempSync(join(tmpdir(), 'rundgang-'));
  const context = await browser.newContext({
    baseURL,
    locale: 'de-DE',
    viewport: SIZE,
    recordVideo: { dir: videos, size: SIZE },
  });
  await context.addInitScript(overlay);
  const page = await context.newPage();
  const start = Date.now();

  // Karte und Schnellweg
  await page.goto('/');
  await page.mouse.move(SIZE.width / 2, SIZE.height / 2);
  await caption(page, 'Der Einstieg ist eine Karte von Sachsen aus Papier.');
  await page.waitForTimeout(3500);
  await caption(page, 'Ein Tipp, und die Gruppe spielt: eine Schätzfrage an der Bastei.');
  await page.waitForTimeout(1500);
  await tap(page, page.getByRole('link', { name: 'An der Bastei ausprobieren' }));
  await expect(
    page.getByRole('heading', { level: 1, name: 'Wie tief ist es bis zur Elbe?' }),
  ).toBeVisible();
  await page.waitForTimeout(2500);
  await caption(page, 'Daneben steht immer, was die Gruppe gewinnen kann.');
  const field = page.getByLabel('Eure Schätzung in Meter');
  await tap(page, field);
  await field.fill('');
  await field.pressSequentially('190', { delay: 180 });
  await page.waitForTimeout(800);
  await tap(page, page.getByRole('button', { name: 'Unsere Schätzung abgeben' }));
  await caption(page, 'Nach der Auflösung fliegt der Sandstein in die Sammelkiste.');
  const next = page.getByRole('link', { name: 'Meinen Sandstein im Bild ansehen' });
  await expect(next).toBeVisible();
  await page.waitForTimeout(3500);
  await tap(page, next);
  await expect(page.getByRole('heading', { level: 1, name: 'Euer Bild' })).toBeVisible();
  await caption(
    page,
    'Im Studio wird aus den Items ein gemeinsames Bild, mit genau diesem Sandstein.',
  );
  await page.waitForTimeout(3000);
  await tap(page, page.getByRole('radio', { name: 'Kreis' }));
  await page.waitForTimeout(1500);
  await tap(page, page.getByRole('radio', { name: 'Erzgebirgsnacht' }));
  await page.waitForTimeout(2500);

  // Lehrkräfteansicht, über die Karte wie im Betrieb
  await caption(page, 'Zurück zur Karte und in die Lehrkräfteansicht.');
  await tap(page, page.getByRole('link', { name: 'Zur Karte' }).first());
  await tap(page, page.getByRole('link', { name: 'Lehrkräfteansicht' }));
  await caption(
    page,
    'Lehrkräfte sehen eine schreibgeschützte Beispielklasse mit erfundenen Daten.',
  );
  await expect(page.getByRole('heading', { level: 1, name: 'Lerngruppen' })).toBeVisible();
  await page.waitForTimeout(3000);
  await tap(page, page.getByRole('link', { name: 'Klasse 6b (Beispiel)' }));
  await expect(page.locator('tr[data-group="Eisvogel"]')).toBeVisible();
  await caption(
    page,
    'Die Übersicht zeigt jede Gruppe. Keine Noten, keine Punkte, keine Rangfolge.',
  );
  await page.waitForTimeout(3500);
  await tap(page, page.getByRole('link', { name: 'Fischotter' }));
  await expect(page.getByRole('heading', { name: 'Kompetenzraster' })).toBeVisible();
  await caption(page, 'Jede Aussage nennt die beobachtete Gruppenhandlung, aus der sie stammt.');
  await page.waitForTimeout(2500);
  await scrollBy(page, 500);
  await page.waitForTimeout(3000);

  // Galeriewand, ebenfalls über die Karte
  await scrollBy(page, -500);
  await tap(page, page.getByRole('link', { name: 'Zur Karte' }).first());
  await tap(page, page.getByRole('link', { name: 'Galeriewand' }));
  await caption(
    page,
    'Freigegebene Bilder erscheinen auf der Galeriewand und über die Schnittstelle.',
  );
  await expect(page.getByRole('list', { name: /Freigegebene Bilder/ })).toBeVisible();
  await page.waitForTimeout(5000);
  await caption(page, '');
  await page.waitForTimeout(800);

  const seconds = (Date.now() - start) / 1000;
  const video = page.video()!;
  await context.close();
  mkdirSync(dirname(target), { recursive: true });
  const raw = join(videos, 'rundgang-roh.webm');
  await video.saveAs(raw);
  compress(raw, target);
  rmSync(videos, { recursive: true, force: true });
  test.info().annotations.push({ type: 'Dauer', description: `${seconds.toFixed(1)} s` });
  expect(seconds).toBeLessThan(90);
  expect(statSync(target).size).toBeGreaterThan(100_000);
  test.info().annotations.push({ type: 'Größe', description: `${statSync(target).size} Byte` });
});
