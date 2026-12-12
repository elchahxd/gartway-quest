import { expect, type Page } from '@playwright/test';
import { settle } from './axe.ts';
import { contrastRatio, decodePng } from './kontrast.ts';

/**
 * Sichtbarkeit des Fokus (WCAG 2.4.7 und 1.4.11). Der Test geht vom Anfang der
 * Seite oder des offenen modalen Dialogs mit der Tabulatortaste jede Station
 * durch. Je Station nimmt er die Fläche um das Element zweimal auf, mit Fokus
 * und nach `blur()` ohne, und sucht das Pixel, das sich am stärksten ändert.
 * Diese Änderung muss 3 : 1 erreichen. Zur Fläche gehören alle Kinder des
 * Elements, denn Kartenmarken zeigen den Fokus an ihrem Schild. Bei
 * Kontrollkästchen, Optionsfeldern und versteckten Eingaben zählt die ganze
 * Beschriftung.
 */

export interface FocusStop {
  name: string;
  ratio: number;
  /** Farbe des Pixels mit der stärksten Änderung, mit und ohne Fokus */
  colors: [string, string];
}

const VISITED = 'data-fokus-besucht';
/** Zugabe um die Fläche: Rahmen, Abstand und dunkler Rand reichen bis 10px hinaus */
const PAD = 14;

const hex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('')}`;

export async function measureFocus(page: Page, limit = 250): Promise<FocusStop[]> {
  await settle(page);
  // Vom Anfang aus: ein vorübergehender Anker vor allem anderen, bei offenem
  // modalem Dialog in diesem, denn der Rest der Seite ist dann inert
  await page.evaluate(() => {
    const scope = document.querySelector('dialog:modal') ?? document.body;
    const anchor = document.createElement('div');
    anchor.tabIndex = -1;
    scope.prepend(anchor);
    anchor.focus({ preventScroll: true });
    anchor.addEventListener('blur', () => anchor.remove(), { once: true });
  });
  const stops: FocusStop[] = [];
  try {
    for (let step = 0; step < limit; step += 1) {
      await page.keyboard.press('Tab');
      const area = await page.evaluate(
        ([visited, pad]) => {
          const element = document.activeElement as HTMLElement | null;
          if (!element || element === document.body || element.hasAttribute(visited)) return null;
          element.setAttribute(visited, '');
          Object.assign(window, { __fokus: element });
          const own = element.getBoundingClientRect();
          // Versteckte Eingaben zeigen den Fokus an ihrer Beschriftung, Kontrollkästchen und
          // Optionsfelder auch dort, denn an ihnen selbst zeichnet WebKit keinen Schatten
          const hidden = own.width < 4 || own.height < 4;
          const choice =
            element instanceof HTMLInputElement &&
            (element.type === 'checkbox' || element.type === 'radio');
          const label = (element as HTMLInputElement).labels?.[0] ?? element.closest('label');
          const shown = (hidden || choice) && label ? label : element;
          shown.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
          let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
          for (const part of [shown, ...Array.from(shown.querySelectorAll('*'))]) {
            const box = part.getBoundingClientRect();
            if (box.width === 0 || box.height === 0) continue;
            left = Math.min(left, box.left);
            top = Math.min(top, box.top);
            right = Math.max(right, box.right);
            bottom = Math.max(bottom, box.bottom);
          }
          const name = (
            element.getAttribute('aria-label') ||
            (element as HTMLInputElement).labels?.[0]?.innerText ||
            element.innerText ||
            element.getAttribute('title') ||
            element.tagName.toLowerCase()
          )
            .trim()
            .replace(/\s+/g, ' ')
            .slice(0, 60);
          const x = Math.max(0, Math.floor(left - pad));
          const y = Math.max(0, Math.floor(top - pad));
          const width = Math.min(innerWidth, Math.ceil(right + pad)) - x;
          const height = Math.min(innerHeight, Math.ceil(bottom + pad)) - y;
          return { name, clip: width >= 2 && height >= 2 ? { x, y, width, height } : null };
        },
        [VISITED, PAD] as const,
      );
      if (!area) break;
      if (!area.clip) {
        stops.push({ name: area.name, ratio: 1, colors: ['außerhalb', 'des Fensters'] });
        continue;
      }
      const options = {
        clip: area.clip,
        animations: 'disabled',
        caret: 'hide',
        scale: 'css',
      } as const;
      const focused = decodePng(await page.screenshot(options));
      await page.evaluate(() => (window as unknown as { __fokus: HTMLElement }).__fokus.blur());
      const plain = decodePng(await page.screenshot(options));
      // Zurück auf das Element, damit die nächste Tabulatortaste von dort weitergeht
      await page.evaluate(() =>
        (window as unknown as { __fokus: HTMLElement }).__fokus.focus({ preventScroll: true }),
      );
      let ratio = 1;
      let colors: [string, string] = ['keine Änderung', ''];
      const width = Math.min(focused.width, plain.width);
      const height = Math.min(focused.height, plain.height);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const a = (y * focused.width + x) * 4;
          const b = (y * plain.width + x) * 4;
          const p: [number, number, number] = [
            focused.data[a]!,
            focused.data[a + 1]!,
            focused.data[a + 2]!,
          ];
          const q: [number, number, number] = [
            plain.data[b]!,
            plain.data[b + 1]!,
            plain.data[b + 2]!,
          ];
          if (p[0] === q[0] && p[1] === q[1] && p[2] === q[2]) continue;
          const change = contrastRatio(p, q);
          if (change > ratio) {
            ratio = change;
            colors = [hex(...p), hex(...q)];
          }
        }
      }
      stops.push({ name: area.name, ratio: Math.floor(ratio * 100) / 100, colors });
    }
  } finally {
    await page.evaluate((visited) => {
      for (const element of Array.from(document.querySelectorAll(`[${visited}]`))) {
        element.removeAttribute(visited);
      }
    }, VISITED);
  }
  return stops;
}

/** Erwartet an jeder Station eine Änderung von mindestens 3 : 1 und nennt alle, die darunter bleiben */
export async function expectFocusVisible(page: Page, where: string) {
  const stops = await measureFocus(page);
  expect(stops.length, `${where}: keine Station mit Fokus`).toBeGreaterThan(0);
  const weakest = stops.reduce((low, stop) => (stop.ratio < low.ratio ? stop : low));
  console.log(
    `${where}: ${stops.length} Stationen, schwächste „${weakest.name}“ ${weakest.ratio} : 1`,
  );
  const failures = stops
    .filter((stop) => stop.ratio < 3)
    .map((stop) => `„${stop.name}“ ${stop.ratio} : 1, ${stop.colors[0]} statt ${stop.colors[1]}`);
  expect.soft(failures, `${where}\n${failures.join('\n')}`).toEqual([]);
}
