import { inflateSync } from 'node:zlib';
import { expect, type Locator, type Page } from '@playwright/test';
import { settle } from './axe.ts';

/**
 * Textkontrast zur Laufzeit (WCAG 1.4.3). Gemessen wird die berechnete Textfarbe
 * gegen den gezeichneten Grund unter jeder Textzeile: Der Text wird kurz
 * durchsichtig gesetzt, der Grund als Bildschirmfoto aufgenommen, und maßgeblich
 * ist das ungünstigste Pixel. So zählen auch Verläufe, Bilder und die Kaskade, die
 * `pnpm contrast:check` mit den Farbpaaren der Tokens nicht sieht.
 *
 * Je Bildschirmausschnitt gibt es ein Bildschirmfoto für alle Zeilen darin. Eine
 * Zeile zählt nur, wenn ihr sichtbarer Teil ganz im Ausschnitt liegt und kein
 * fremdes Element mit eigener Fläche sie verdeckt, etwa eine feste Kopfzeile oder
 * eine offene Leiste. Text, den `overflow`, `clip` oder `clip-path` verbergen,
 * zählt nicht. Bei offenem modalem Dialog zählt nur der Dialog. Text in gesperrten
 * Bedienelementen ist nach WCAG ausgenommen, Text in SVG misst der Test nicht.
 */

type Rgb = [number, number, number];

interface Bitmap {
  width: number;
  height: number;
  /** RGBA, 4 Byte je Pixel */
  data: Uint8Array;
}

/** Liest ein Bildschirmfoto von Playwright: 8 Bit je Kanal, RGB oder RGBA, ohne Zeilensprung */
export function decodePng(png: Buffer): Bitmap {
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

/** Linearer Anteil je Kanalwert nach sRGB */
const LINEAR = Array.from({ length: 256 }, (_, value) => {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
});

function luminance(r: number, g: number, b: number) {
  return 0.2126 * LINEAR[r]! + 0.7152 * LINEAR[g]! + 0.0722 * LINEAR[b]!;
}

/** Kontrastverhältnis nach WCAG 2.1 */
export function contrastRatio(a: Rgb, b: Rgb) {
  const [light, dark] = [luminance(...a), luminance(...b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (light + 0.05) / (dark + 0.05);
}

const hex = (rgb: Rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

/** Eine Textzeile im aktuellen Ausschnitt, mit Farbe, Lage und Größe der Schrift */
interface Line {
  key: string;
  text: string;
  rgb: Rgb;
  alpha: number;
  large: boolean;
  rect: { x: number; y: number; width: number; height: number };
}

interface Candidate {
  key: string;
  text: string;
  /** Oberkante im Dokument */
  top: number;
}

export interface TextContrast {
  text: string;
  color: string;
  background: string;
  ratio: number;
  required: number;
}

export interface PageContrast {
  lines: TextContrast[];
  /** Zeilen, die in keinem Ausschnitt ganz und unverdeckt lagen */
  covered: string[];
}

const TARGET = 'data-kontrast-ziel';
const SAVED = 'data-kontrast-stil';

/** Sichtbarer Teil einer Zeile im Ausschnitt: links, oben, rechts, unten */
type Box = [number, number, number, number];
type Visible = (owner: Element, rect: DOMRect, scrollable?: boolean) => Box | null;
type Show = (key: string, share: number) => void;
type Scrolled = Array<[Element, number, number]>;

/**
 * Sammelt die Textknoten der Messung und ihre Zeilen, Lage im Dokument. Legt dazu
 * im Fenster ab:
 *
 * - `__kontrastSicht`: den sichtbaren Teil einer Zeile nach dem Beschnitt durch
 *   `overflow`, `clip` und `clip-path: inset()` der Vorfahren. So zählt Text nur
 *   für Screenreader nicht, auch ohne die Klasse `visually-hidden`. Ein absolut
 *   gesetztes Element entkommt dem `overflow` der Vorfahren bis zu seinem
 *   umgebenden Block, ein festes allen. Text, der in einem Rollbereich nur
 *   weiter unten liegt, bleibt in der Messung.
 * - `__kontrastZeige`: holt eine Zeile in den Ausschnitt, auch in Rollbereichen
 *   der Seite, und legt sie auf einen Anteil der Fensterhöhe.
 * - `__kontrastRollen`: die Lage aller Rollbereiche vor der Messung.
 */
function prepare(target: string): Candidate[] {
  const visible: Visible = (owner, rect, scrollable = true) => {
    let [left, top, right, bottom] = [rect.left, rect.top, rect.right, rect.bottom];
    const px = (value: string) => Number.parseFloat(value) || 0;
    let escape: Element | null = null;
    for (let element: Element | null = owner; element; element = element.parentElement) {
      const style = getComputedStyle(element);
      const outer = element.getBoundingClientRect();
      // Beschneidet dieser Wert den Inhalt? Rollbereiche nur, wenn sie zählen sollen
      const clips = (value: string) =>
        value === 'hidden' || value === 'clip' || (scrollable && value !== 'visible');
      if (escape === null || element === escape) {
        escape = null;
        if (clips(style.overflowX)) {
          left = Math.max(left, outer.left + px(style.borderLeftWidth));
          right = Math.min(right, outer.right - px(style.borderRightWidth));
        }
        if (clips(style.overflowY)) {
          top = Math.max(top, outer.top + px(style.borderTopWidth));
          bottom = Math.min(bottom, outer.bottom - px(style.borderBottomWidth));
        }
      }
      const clip = /^rect\((.*)\)$/.exec(style.clip);
      if (clip && (style.position === 'absolute' || style.position === 'fixed')) {
        const [t, r, b, l] = clip[1]!.split(/[\s,]+/);
        const at = (value: string | undefined, origin: number, edge: number) =>
          value === undefined || value === 'auto' ? edge : origin + px(value);
        left = Math.max(left, at(l, outer.left, outer.left));
        top = Math.max(top, at(t, outer.top, outer.top));
        right = Math.min(right, at(r, outer.left, outer.right));
        bottom = Math.min(bottom, at(b, outer.top, outer.bottom));
      }
      const inset = /inset\(([^)]*)\)/.exec(style.clipPath);
      if (inset) {
        const [t = '0', r = t, b = t, l = r] = inset[1]!.split(' round ')[0]!.trim().split(/\s+/);
        const length = (value: string, size: number) =>
          value.endsWith('%') ? (Number.parseFloat(value) / 100) * size : px(value);
        left = Math.max(left, outer.left + length(l, outer.width));
        top = Math.max(top, outer.top + length(t, outer.height));
        right = Math.min(right, outer.right - length(r, outer.width));
        bottom = Math.min(bottom, outer.bottom - length(b, outer.height));
      }
      if (right - left < 2 || bottom - top < 2) return null;
      if (style.position === 'fixed') break;
      if (style.position === 'absolute' && element instanceof HTMLElement) {
        escape = element.offsetParent;
      }
    }
    return [left, top, right, bottom];
  };
  Object.assign(window, { __kontrastSicht: visible });

  const scope = document.querySelector('dialog:modal') ?? document.body;
  const targeted = document.querySelector(`[${target}]`) !== null;
  const nodes: Text[] = [];
  const candidates: Candidate[] = [];
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const owner = node.parentElement;
    if (!owner || !node.textContent?.trim()) continue;
    if (targeted && !owner.closest(`[${target}]`)) continue;
    if (owner.closest('svg, script, style, noscript, template, .visually-hidden')) continue;
    // Gesperrte Bedienelemente sind von 1.4.3 ausgenommen
    if (owner.closest(':disabled, [aria-disabled="true"]')) continue;
    if (!owner.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const index = nodes.push(node) - 1;
    const range = document.createRange();
    range.selectNodeContents(node);
    Array.from(range.getClientRects()).forEach((rect, part) => {
      const box = visible(owner, rect, false);
      if (!box) return;
      candidates.push({
        key: `${index}:${part}`,
        text: node.textContent!.trim().slice(0, 60),
        top: box[1] + scrollY,
      });
    });
  }
  const show: Show = (key, share) => {
    const [index, part] = key.split(':').map(Number) as [number, number];
    const node = nodes[index];
    const owner = node?.parentElement;
    if (!node || !owner) return;
    owner.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    const range = document.createRange();
    range.selectNodeContents(node);
    const rect = range.getClientRects()[part];
    if (rect) scrollBy({ top: rect.top - innerHeight * share, behavior: 'instant' });
  };
  const scrolled: Scrolled = Array.from(document.querySelectorAll('*'))
    .filter(
      (element) =>
        element.scrollHeight > element.clientHeight || element.scrollWidth > element.clientWidth,
    )
    .map((element) => [element, element.scrollTop, element.scrollLeft]);
  Object.assign(window, {
    __kontrast: nodes,
    __kontrastZeige: show,
    __kontrastRollen: scrolled,
  });
  return candidates.sort((a, b) => a.top - b.top);
}

/**
 * Zeilen, die ganz im Ausschnitt liegen und nicht verdeckt sind, mit Farbe und Größe.
 * Gemessen wird der sichtbare Teil der Zeile in ihrer Zeilenhöhe. Die Schrift ist oft
 * höher als die Zeile, darüber und darunter liegt nur ihr leerer Raum, und dort
 * beginnen schon Rand oder Rahmen des Elements.
 */
function collect(keys: string[]): Line[] {
  const nodes = (window as unknown as { __kontrast: Text[] }).__kontrast;
  const visible = (window as unknown as { __kontrastSicht: Visible }).__kontrastSicht;
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const paint = canvas.getContext('2d', { willReadFrequently: true })!;
  // Über die Leinwand in sRGB, so gilt jede Schreibweise der Farbe
  const toRgba = (color: string): [number, number, number, number] => {
    paint.clearRect(0, 0, 1, 1);
    // Einen ungültigen Wert übergeht die Leinwand, dann bleibt es durchsichtig
    paint.fillStyle = 'transparent';
    paint.fillStyle = color;
    paint.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
    return [r!, g!, b!, a! / 255];
  };
  /** Zeichnet eine SVG-Form an der getroffenen Stelle etwas? */
  const paints = (paint: string, opacity: string) =>
    paint !== 'none' && Number(opacity) > 0 && (paint.startsWith('url(') || toRgba(paint)[3] > 0);
  /**
   * Liegt an dieser Stelle ein fremdes Element mit eigener Fläche über dem Text?
   * Durchsichtige Elemente zählen nicht, etwa die Fläche eines Links über einer
   * ganzen Karte oder ein SVG, das dort nichts zeichnet.
   */
  const covered = (owner: Element, x: number, y: number) => {
    for (const element of document.elementsFromPoint(x, y)) {
      if (element.contains(owner)) return false;
      if (owner.contains(element)) continue;
      if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const style = getComputedStyle(element);
      if (element instanceof SVGElement && !(element instanceof SVGSVGElement)) {
        if (element instanceof SVGImageElement || element instanceof SVGUseElement) return true;
        if (element instanceof SVGTextContentElement) return true;
        if (paints(style.fill, style.fillOpacity) || paints(style.stroke, style.strokeOpacity)) {
          return true;
        }
        continue;
      }
      if (['IMG', 'VIDEO', 'CANVAS', 'IFRAME'].includes(element.tagName)) return true;
      if (style.backgroundImage !== 'none' || toRgba(style.backgroundColor)[3] > 0) return true;
    }
    return false;
  };
  /**
   * Wie `covered`, aber auch für Text, den die Trefferprüfung übergeht
   * (`pointer-events: none`, etwa Beschriftungen auf der Karte): Für die Prüfung
   * wird sein Element kurz treffbar.
   */
  const coveredAt = (owner: HTMLElement, xs: number[], y: number) => {
    const blind = getComputedStyle(owner).pointerEvents === 'none';
    const saved = owner.style.getPropertyValue('pointer-events');
    const priority = owner.style.getPropertyPriority('pointer-events');
    if (blind) owner.style.setProperty('pointer-events', 'auto', 'important');
    try {
      return xs.some((x) => covered(owner, x, y));
    } finally {
      if (blind) owner.style.setProperty('pointer-events', saved, priority);
    }
  };
  const lines: Line[] = [];
  for (const key of keys) {
    const [index, part] = key.split(':').map(Number) as [number, number];
    const node = nodes[index];
    const owner = node?.parentElement;
    if (!node || !owner) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rect = range.getClientRects()[part];
    // Zeilen außerhalb des Ausschnitts gleich übergehen, der Beschnitt kostet Zeit
    if (!rect || rect.right <= 0 || rect.bottom <= 0) continue;
    if (rect.left >= innerWidth || rect.top >= innerHeight) continue;
    const box = visible(owner, rect);
    if (!box) continue;
    const [left, , right] = box;
    let [, top, , bottom] = box;
    const style = getComputedStyle(owner);
    const size = Number.parseFloat(style.fontSize);
    const lineHeight = style.lineHeight.endsWith('px')
      ? Number.parseFloat(style.lineHeight)
      : Number(style.lineHeight) * size;
    if (lineHeight < rect.height) {
      const middle = rect.top + rect.height / 2;
      top = Math.max(top, middle - lineHeight / 2);
      bottom = Math.min(bottom, middle + lineHeight / 2);
    }
    if (right - left < 2 || bottom - top < 2) continue;
    if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight) continue;
    const y = (top + bottom) / 2;
    const probes = [0.1, 0.3, 0.5, 0.7, 0.9].map((share) => left + share * (right - left));
    if (coveredAt(owner, probes, y)) continue;
    const fill = style.getPropertyValue('-webkit-text-fill-color') || style.color;
    const [r, g, b, a] = toRgba(fill);
    let alpha = a;
    for (let up: Element | null = owner; up; up = up.parentElement) {
      alpha *= Number(getComputedStyle(up).opacity);
    }
    lines.push({
      key,
      text: node.textContent!.trim().slice(0, 60),
      rgb: [r, g, b],
      alpha,
      large: size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700),
      rect: { x: left, y: top, width: right - left, height: bottom - top },
    });
  }
  return lines;
}

/**
 * Setzt allen Text durchsichtig, über CSSOM, denn die Richtlinie der App
 * (`style-src 'self'`) sperrt eingefügte Stilblöcke. Der Stil im Element geht
 * jeder Regel aus Stilblättern vor.
 */
function hide(saved: string) {
  for (const element of Array.from(document.querySelectorAll('body, body *'))) {
    if (!(element instanceof HTMLElement)) continue;
    element.setAttribute(saved, element.style.cssText);
    for (const property of ['color', '-webkit-text-fill-color', 'text-decoration-color']) {
      element.style.setProperty(property, 'transparent', 'important');
    }
    element.style.setProperty('text-shadow', 'none', 'important');
    element.style.setProperty('caret-color', 'transparent', 'important');
    element.style.setProperty('transition', 'none', 'important');
  }
}

function restore(saved: string) {
  for (const element of Array.from(document.querySelectorAll(`[${saved}]`))) {
    if (!(element instanceof HTMLElement)) continue;
    element.style.cssText = element.getAttribute(saved) ?? '';
    element.removeAttribute(saved);
  }
}

function measureLine(bitmap: Bitmap, line: Line): TextContrast {
  const x0 = Math.max(0, Math.floor(line.rect.x));
  const y0 = Math.max(0, Math.floor(line.rect.y));
  const x1 = Math.min(bitmap.width, Math.ceil(line.rect.x + line.rect.width));
  const y1 = Math.min(bitmap.height, Math.ceil(line.rect.y + line.rect.height));
  const [tr, tg, tb] = line.rgb;
  const { alpha } = line;
  let worst = Infinity;
  let background: Rgb = [0, 0, 0];
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const at = (y * bitmap.width + x) * 4;
      const r = bitmap.data[at]!;
      const g = bitmap.data[at + 1]!;
      const b = bitmap.data[at + 2]!;
      // Durchscheinender Text mischt sich mit dem Grund
      const text =
        alpha >= 1
          ? luminance(tr, tg, tb)
          : luminance(
              Math.round(tr * alpha + r * (1 - alpha)),
              Math.round(tg * alpha + g * (1 - alpha)),
              Math.round(tb * alpha + b * (1 - alpha)),
            );
      const ground = luminance(r, g, b);
      const ratio = (Math.max(text, ground) + 0.05) / (Math.min(text, ground) + 0.05);
      if (ratio < worst) {
        worst = ratio;
        background = [r, g, b];
      }
    }
  }
  return {
    text: line.text,
    color: hex(line.rgb),
    background: hex(background),
    // Abgerundet, damit 4,499 nicht als 4,5 durchgeht
    ratio: Math.floor(worst * 100) / 100,
    required: line.large ? 3 : 4.5,
  };
}

/**
 * Wartet, bis sich Text und Elemente der Seite 300 ms nicht geändert haben,
 * höchstens 5 Sekunden. Sonst fehlen Zeilen, die kurz nach dem Laden kommen,
 * etwa Angaben aus dem Inhaltspaket. Attribute zählen nicht, die ändern auch
 * laufende Anzeigen.
 */
async function quiet(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const finish = () => {
          observer.disconnect();
          clearTimeout(timer);
          clearTimeout(limit);
          done();
        };
        let timer = setTimeout(finish, 300);
        const limit = setTimeout(finish, 5000);
        const observer = new MutationObserver(() => {
          clearTimeout(timer);
          timer = setTimeout(finish, 300);
        });
        observer.observe(document.body, { childList: true, characterData: true, subtree: true });
      }),
  );
}

/**
 * Misst jede sichtbare Textzeile der Seite oder der Elemente eines Locators, je
 * mit der eigenen Farbe, am ungünstigsten Pixel des Grundes.
 */
export async function measureContrast(target: Page | Locator): Promise<PageContrast> {
  const locator = 'evaluateAll' in target ? target : undefined;
  const page = locator ? locator.page() : (target as Page);
  await settle(page);
  await quiet(page);
  if (locator) {
    await locator.evaluateAll((elements, mark) => {
      for (const element of elements) element.setAttribute(mark, '');
    }, TARGET);
  }
  const start = await page.evaluate(() => scrollY);
  try {
    const candidates = await page.evaluate(prepare, TARGET);
    const pending = new Map(candidates.map((candidate) => [candidate.key, candidate]));
    const lines: TextContrast[] = [];
    const covered: string[] = [];
    while (pending.size > 0) {
      const first = pending.values().next().value!;
      // Die erste offene Zeile kommt ins obere Viertel, so bringt jeder Ausschnitt viele
      // neue Zeilen. Verdeckt sie dort eine feste Leiste, kommt sie in die Mitte.
      for (const share of [0.25, 0.5]) {
        // Die Lage steht sofort fest, das Bildschirmfoto zeichnet Playwright neu
        await page.evaluate(
          ([key, share]) =>
            (window as unknown as { __kontrastZeige: Show }).__kontrastZeige(key, share),
          [first.key, share] as [string, number],
        );
        const visible = await page.evaluate(collect, [...pending.keys()]);
        if (visible.length > 0) {
          await page.evaluate(hide, SAVED);
          let png: Buffer;
          try {
            png = await page.screenshot({ animations: 'disabled', caret: 'hide', scale: 'css' });
          } finally {
            await page.evaluate(restore, SAVED);
          }
          const bitmap = decodePng(png);
          for (const line of visible) {
            lines.push(measureLine(bitmap, line));
            pending.delete(line.key);
          }
        }
        if (!pending.has(first.key)) break;
      }
      if (pending.delete(first.key)) covered.push(first.text);
    }
    return { lines, covered };
  } finally {
    await page.evaluate(() => {
      const saved = (window as unknown as { __kontrastRollen?: Scrolled }).__kontrastRollen ?? [];
      for (const [element, top, left] of saved)
        element.scrollTo({ top, left, behavior: 'instant' });
    });
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), start);
    await page.evaluate((mark) => {
      for (const element of Array.from(document.querySelectorAll(`[${mark}]`))) {
        element.removeAttribute(mark);
      }
    }, TARGET);
  }
}

/**
 * Erwartet für jede sichtbare Textzeile 4,5 : 1, bei großer Schrift 3 : 1. Ein
 * Fehlschlag beendet den Test nicht sofort, so nennt ein Lauf alle Stellen.
 */
export async function expectReadable(target: Page | Locator, where: string) {
  const { lines } = await measureContrast(target);
  expect(lines.length, `${where}: kein sichtbarer Text gemessen`).toBeGreaterThan(0);
  const failures = lines
    .filter((line) => line.ratio < line.required)
    .map(
      (line) =>
        `„${line.text}“: ${line.color} auf ${line.background} = ${line.ratio} : 1, nötig ${line.required} : 1`,
    );
  expect.soft(failures, `${where}\n${failures.join('\n')}`).toEqual([]);
}
