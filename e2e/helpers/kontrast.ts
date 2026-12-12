import { inflateSync } from 'node:zlib';
import { expect, type Locator } from '@playwright/test';

/**
 * Textkontrast zur Laufzeit (WCAG 1.4.3). Gemessen wird die berechnete Textfarbe
 * gegen den gezeichneten Grund unter jeder Textzeile: Der Text wird kurz
 * durchsichtig gesetzt, der Grund als Bildschirmfoto aufgenommen, und maßgeblich
 * ist das ungünstigste Pixel. So zählen auch Verläufe, Bilder und die Kaskade, die
 * `pnpm contrast:check` mit den Farbpaaren der Tokens nicht sieht.
 */

type Rgb = [number, number, number];

interface Bitmap {
  width: number;
  height: number;
  /** RGBA, 4 Byte je Pixel */
  data: Uint8Array;
}

/** Liest ein Bildschirmfoto von Playwright: 8 Bit je Kanal, RGB oder RGBA, ohne Zeilensprung */
function decodePng(png: Buffer): Bitmap {
  if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('kein PNG');
  let offset = 8;
  let width = 0;
  let height = 0;
  let depth = 0;
  let type = 0;
  let interlace = 0;
  const parts: Buffer[] = [];
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const name = png.toString('ascii', offset + 4, offset + 8);
    const chunk = png.subarray(offset + 8, offset + 8 + length);
    if (name === 'IHDR') {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      depth = chunk[8]!;
      type = chunk[9]!;
      interlace = chunk[12]!;
    } else if (name === 'IDAT') {
      parts.push(chunk);
    } else if (name === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  if (depth !== 8 || interlace !== 0 || (type !== 2 && type !== 6)) {
    throw new Error(`PNG nicht lesbar: Tiefe ${depth}, Farbtyp ${type}, Zeilensprung ${interlace}`);
  }
  const channels = type === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * channels;
  const data = new Uint8Array(width * height * 4);
  let previous = new Uint8Array(stride);
  let position = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = raw[position]!;
    position += 1;
    const line = new Uint8Array(stride);
    for (let x = 0; x < stride; x += 1) {
      const value = raw[position + x]!;
      const left = x >= channels ? line[x - channels]! : 0;
      const up = previous[x]!;
      const upLeft = x >= channels ? previous[x - channels]! : 0;
      let predicted = 0;
      if (filter === 1) predicted = left;
      else if (filter === 2) predicted = up;
      else if (filter === 3) predicted = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        predicted = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      } else if (filter !== 0) throw new Error(`unbekannter PNG-Filter ${filter}`);
      line[x] = (value + predicted) & 0xff;
    }
    for (let x = 0; x < width; x += 1) {
      const target = (y * width + x) * 4;
      data[target] = line[x * channels]!;
      data[target + 1] = line[x * channels + 1]!;
      data[target + 2] = line[x * channels + 2]!;
      data[target + 3] = channels === 4 ? line[x * channels + 3]! : 255;
    }
    previous = line;
    position += stride;
  }
  return { width, height, data };
}

function linear(value: number) {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]: Rgb) {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** Kontrastverhältnis nach WCAG 2.1 */
export function contrastRatio(a: Rgb, b: Rgb) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

const hex = (rgb: Rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

/** Eine Textzeile mit ihrer Farbe, ihrer Lage und der Größe der Schrift */
interface Line {
  text: string;
  rgb: Rgb;
  alpha: number;
  large: boolean;
  rect: { x: number; y: number; width: number; height: number };
}

export interface TextContrast {
  text: string;
  color: string;
  background: string;
  ratio: number;
  required: number;
}

const MARK = 'data-kontrast-messung';

/**
 * Misst jede sichtbare Textzeile im Element, auch in Kindelementen, je mit der
 * eigenen Farbe. Nur für Screenreader versteckter Text zählt nicht. Ergebnis ist
 * je Zeile das ungünstigste Pixel des Grundes.
 */
export async function measureText(element: Locator): Promise<TextContrast[]> {
  await element.scrollIntoViewIfNeeded();
  const page = element.page();
  const lines: Line[] = await element.evaluate((root) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const paint = canvas.getContext('2d', { willReadFrequently: true })!;
    // Über die Leinwand in sRGB, so gilt jede Schreibweise der Farbe
    const toRgb = (color: string): [number, number, number, number] => {
      paint.clearRect(0, 0, 1, 1);
      paint.fillStyle = color;
      paint.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255];
    };
    const found: Line[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const owner = node.parentElement;
      if (!node.textContent?.trim() || !owner) continue;
      if (owner.closest('.visually-hidden') || !owner.checkVisibility({ opacityProperty: true })) {
        continue;
      }
      const style = getComputedStyle(owner);
      const [r, g, b, a] = toRgb(style.color);
      let alpha = a;
      for (let up: Element | null = owner; up; up = up.parentElement) {
        alpha *= Number(getComputedStyle(up).opacity);
      }
      const size = Number.parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of Array.from(range.getClientRects())) {
        if (rect.width < 2 || rect.height < 2) continue;
        found.push({
          text: node.textContent.trim().slice(0, 60),
          rgb: [r, g, b],
          alpha,
          large,
          rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        });
      }
    }
    return found;
  });
  if (lines.length === 0) return [];
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  // Über CSSOM, denn die Richtlinie der App (`style-src 'self'`) sperrt eingefügte
  // Stilblöcke. Der Stil im Element geht jeder Regel aus Stilblättern vor.
  await element.evaluate((root, mark) => {
    for (const node of [root, ...Array.from(root.querySelectorAll('*'))]) {
      if (!(node instanceof HTMLElement || node instanceof SVGElement)) continue;
      node.setAttribute(mark, node.style.cssText);
      for (const property of ['color', '-webkit-text-fill-color', 'text-decoration-color']) {
        node.style.setProperty(property, 'transparent', 'important');
      }
      node.style.setProperty('text-shadow', 'none', 'important');
      node.style.setProperty('transition', 'none', 'important');
    }
  }, MARK);
  const results: TextContrast[] = [];
  try {
    for (const line of lines) {
      const x = Math.max(0, Math.floor(line.rect.x));
      const y = Math.max(0, Math.floor(line.rect.y));
      const right = Math.min(viewport.width, Math.ceil(line.rect.x + line.rect.width));
      const bottom = Math.min(viewport.height, Math.ceil(line.rect.y + line.rect.height));
      if (right - x < 1 || bottom - y < 1) continue;
      const bitmap = decodePng(
        await page.screenshot({
          clip: { x, y, width: right - x, height: bottom - y },
          animations: 'disabled',
          caret: 'hide',
          scale: 'css',
        }),
      );
      let worst = Infinity;
      let background: Rgb = [0, 0, 0];
      for (let index = 0; index < bitmap.width * bitmap.height; index += 1) {
        const pixel: Rgb = [
          bitmap.data[index * 4]!,
          bitmap.data[index * 4 + 1]!,
          bitmap.data[index * 4 + 2]!,
        ];
        // Durchscheinender Text mischt sich mit dem Grund
        const text = line.rgb.map((c, i) =>
          Math.round(c * line.alpha + pixel[i]! * (1 - line.alpha)),
        ) as Rgb;
        const ratio = contrastRatio(text, pixel);
        if (ratio < worst) {
          worst = ratio;
          background = pixel;
        }
      }
      results.push({
        text: line.text,
        color: hex(line.rgb),
        background: hex(background),
        // Abgerundet, damit 4,499 nicht als 4,5 durchgeht
        ratio: Math.floor(worst * 100) / 100,
        required: line.large ? 3 : 4.5,
      });
    }
  } finally {
    await element.evaluate((root, mark) => {
      for (const node of [root, ...Array.from(root.querySelectorAll(`[${mark}]`))]) {
        if (!(node instanceof HTMLElement || node instanceof SVGElement)) continue;
        node.style.cssText = node.getAttribute(mark) ?? '';
        node.removeAttribute(mark);
      }
    }, MARK);
  }
  return results;
}

/** Erwartet für jede sichtbare Textzeile in allen Elementen 4,5 : 1, bei großer Schrift 3 : 1 */
export async function expectReadable(elements: Locator, where: string) {
  const all = await elements.filter({ visible: true }).all();
  expect(all.length, `${where}: kein Element gefunden`).toBeGreaterThan(0);
  const failures: string[] = [];
  let measured = 0;
  for (const element of all) {
    for (const line of await measureText(element)) {
      measured += 1;
      if (line.ratio < line.required) {
        failures.push(
          `„${line.text}“: ${line.color} auf ${line.background} = ${line.ratio} : 1, nötig ${line.required} : 1`,
        );
      }
    }
  }
  expect(measured, `${where}: kein sichtbarer Text gemessen`).toBeGreaterThan(0);
  expect(failures, `${where}\n${failures.join('\n')}`).toEqual([]);
}
