import { chromium, type Page } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { isMain } from '../lib/platform.ts';

/**
 * Labormessung der Leistung in Chromium mit gedrosseltem Profil. Misst je Ansicht den
 * Largest Contentful Paint (LCP), die längste Interaktion (INP) und das JavaScript, das die
 * Seite lädt. Jeder Durchlauf beginnt ohne Zwischenspeicher und ohne Service Worker.
 *
 *   BASE_URL=http://localhost:8080 pnpm leistung
 *
 * Gegen den Container gemessen, weil erst Caddy komprimiert. Ergebnis und Einordnung in
 * docs/leistung.md.
 */

export const BUDGET = { lcpMs: 2500, inpMs: 200, jsBytes: 220_000 };

/** Wie die mobile Voreinstellung von Lighthouse: 150 ms Umlaufzeit, 1,6 Mbit/s, CPU vierfach langsamer */
export const PROFILE = {
  latencyMs: 150,
  downBitsPerSecond: 1_600_000,
  upBitsPerSecond: 750_000,
  cpu: 4,
};

type Measurement = {
  lcp: number;
  inp: number | null;
  jsTransfer: number;
  jsGzip: number;
  files: number;
};

type View = {
  name: string;
  path: string;
  ready: (page: Page) => Promise<void>;
  interact: (page: Page) => Promise<void>;
};

export const VIEWS: View[] = [
  {
    name: 'Karte',
    path: '/',
    ready: (page) => page.getByRole('link', { name: 'An der Bastei ausprobieren' }).waitFor(),
    interact: async (page) => {
      await page.getByRole('button', { name: 'Einstellungen' }).tap();
      await page.getByRole('dialog').waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
    },
  },
  {
    name: 'Spielansicht (Schätzfrage an der Bastei)',
    path: '/ausprobieren/bastei',
    ready: (page) => page.getByLabel('Eure Schätzung in Meter').waitFor(),
    interact: async (page) => {
      const field = page.getByLabel('Eure Schätzung in Meter');
      // Das Feld hat einen Startwert. Antippen zählt als Interaktion, dann den Wert setzen.
      await field.tap();
      await field.fill('190');
      await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).tap();
      await page.getByRole('complementary', { name: 'Das habt ihr gewonnen' }).waitFor();
    },
  },
];

declare global {
  interface Window {
    __perf: { lcp: number; interactions: Record<number, number> };
  }
}

function observe() {
  window.__perf = { lcp: 0, interactions: {} };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) window.__perf.lcp = entry.startTime;
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as PerformanceEventTiming[]) {
      if (!entry.interactionId) continue;
      const known = window.__perf.interactions[entry.interactionId] ?? 0;
      window.__perf.interactions[entry.interactionId] = Math.max(known, entry.duration);
    }
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
}

/** Skripte, die die Seite geladen hat, mit übertragener Größe */
export function loadedScripts(page: Page) {
  return page.evaluate(() =>
    (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
      .filter((entry) => new URL(entry.name).pathname.endsWith('.js'))
      .map((entry) => ({ url: entry.name, transfer: entry.encodedBodySize })),
  );
}

/** Größe nach gzip mit Standardstufe, unabhängig davon, wie der Server komprimiert */
export async function gzipBytes(page: Page, urls: string[]) {
  let total = 0;
  for (const url of urls) {
    const body = await (
      await page.request.get(url, { headers: { 'accept-encoding': 'identity' } })
    ).body();
    total += gzipSync(body).length;
  }
  return total;
}

async function measure(baseUrl: string, view: View): Promise<Measurement> {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      baseURL: baseUrl,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      locale: 'de-DE',
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    await page.addInitScript(observe);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: PROFILE.latencyMs,
      downloadThroughput: PROFILE.downBitsPerSecond / 8,
      uploadThroughput: PROFILE.upBitsPerSecond / 8,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: PROFILE.cpu });
    await page.goto(view.path, { waitUntil: 'load' });
    await view.ready(page);
    await page.waitForTimeout(1500);
    // LCP endet mit der ersten Eingabe, deshalb vorher lesen
    const lcp = await page.evaluate(() => window.__perf.lcp);
    await view.interact(page);
    await page.waitForTimeout(1000);
    const durations = await page.evaluate(() => Object.values(window.__perf.interactions));
    const scripts = await loadedScripts(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
    return {
      lcp,
      inp: durations.length > 0 ? Math.max(...durations) : null,
      jsTransfer: scripts.reduce((sum, script) => sum + script.transfer, 0),
      jsGzip: await gzipBytes(
        page,
        scripts.map((script) => script.url),
      ),
      files: scripts.length,
    };
  } finally {
    await browser.close();
  }
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
};

const kb = (bytes: number) =>
  `${(bytes / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} KB`;
const ms = (value: number) => `${Math.round(value).toLocaleString('de-DE')} ms`;

if (isMain(import.meta.url)) {
  const baseUrl = process.env.BASE_URL ?? 'http://localhost:8080';
  const runs = Number(process.env.DURCHLAEUFE ?? 5);
  let passed = true;
  console.log(`Labormessung gegen ${baseUrl}, ${runs} Durchläufe je Ansicht, Median.\n`);
  console.log('| Ansicht | LCP | INP | JavaScript übertragen | JavaScript gzip | Dateien |');
  console.log('| --- | --- | --- | --- | --- | --- |');
  for (const view of VIEWS) {
    const results: Measurement[] = [];
    for (let run = 0; run < runs; run += 1) results.push(await measure(baseUrl, view));
    const lcp = median(results.map((r) => r.lcp));
    const inps = results.map((r) => r.inp ?? 0);
    const inp = median(inps);
    const jsTransfer = median(results.map((r) => r.jsTransfer));
    const jsGzip = median(results.map((r) => r.jsGzip));
    const inpText = results.every((r) => r.inp === null) ? 'unter 16 ms' : ms(inp);
    console.log(
      `| ${view.name} | ${ms(lcp)} | ${inpText} | ${kb(jsTransfer)} | ${kb(jsGzip)} | ${results[0]!.files} |`,
    );
    if (lcp >= BUDGET.lcpMs || inp >= BUDGET.inpMs || jsGzip > BUDGET.jsBytes) passed = false;
  }
  console.log(
    `\nBudget: LCP unter ${ms(BUDGET.lcpMs)}, INP unter ${ms(BUDGET.inpMs)}, JavaScript höchstens ${kb(BUDGET.jsBytes)} nach gzip.`,
  );
  console.log(passed ? 'Budget eingehalten.' : 'Budget überschritten.');
  process.exit(passed ? 0 : 1);
}
