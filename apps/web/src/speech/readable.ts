import { sentences } from './voices.ts';

/**
 * Was die Vorleseleiste aus einer Ansicht liest. Gelesen wird nur sichtbarer
 * Text, Sätze einzeln, mit ihrer Lage im Text des Elements für die
 * Hervorhebung.
 */

export interface Sentence {
  text: string;
  node: Element;
  /** Lage im `textContent` des Elements */
  start: number;
  end: number;
}

const READABLE = 'h1, h2, h3, p, li, legend, dt, dd, label > span';

/** Text, der nicht vorgelesen wird: Schmuck, Text nur für Screenreader, Schaltflächen */
const SILENT = '[aria-hidden="true"], [hidden], .visually-hidden, button';

/**
 * Der gesprochene Text eines Elements. Text in stummen Teilen fällt weg. Stoßen
 * zwei Teile ohne Leerzeichen aneinander, etwa „Hinweis“ und „Ein Haus …“ in
 * zwei Spannen, entsteht ein Satzende dazwischen. `offsets` nennt für jedes
 * Zeichen die Stelle im `textContent`, eingefügte Zeichen haben -1.
 */
export function spokenText(element: Element): { text: string; offsets: number[] } {
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let text = '';
  const offsets: number[] = [];
  let position = 0;
  let lastParent: Element | null = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.textContent ?? '';
    const parent = node.parentElement;
    const silent = parent?.closest(SILENT);
    if (value && !(silent && element.contains(silent))) {
      if (lastParent && parent !== lastParent && /\S$/.test(text) && /^\S/.test(value)) {
        const separator =
          /[\p{L}\p{N}]$/u.test(text) && /^[\p{Lu}\p{N}]/u.test(value)
            ? '. '
            : /[.!?…:;,)]$/.test(text)
              ? ' '
              : '';
        for (const char of separator) {
          text += char;
          offsets.push(-1);
        }
      }
      for (let index = 0; index < value.length; index += 1) {
        text += value[index];
        offsets.push(position + index);
      }
      lastParent = parent;
    }
    position += value.length;
  }
  return { text, offsets };
}

/** Sätze eines Elements mit ihrer Lage im `textContent` */
export function sentencesOf(element: Element): Sentence[] {
  const { text, offsets } = spokenText(element);
  return sentences(text).flatMap((part) => {
    const inside = offsets.slice(part.start, part.end).filter((offset) => offset >= 0);
    if (inside.length === 0) return [];
    return [{ text: part.text, node: element, start: inside[0]!, end: inside.at(-1)! + 1 }];
  });
}

/**
 * Bleibt ein Block stumm? Schmuck, Text nur für Screenreader, Navigation,
 * Schaltflächen und der Inhalt zugeklappter Details. Browser legen diesen
 * Inhalt zum Teil aus, obwohl er nicht zu sehen ist, die Größe allein reicht
 * deshalb nicht.
 */
export function silentBlock(element: Element): boolean {
  if (element.closest('[aria-hidden="true"], [hidden], .visually-hidden, nav, button')) {
    return true;
  }
  const closed = element.closest('details:not([open])');
  return Boolean(closed && element.closest('summary')?.parentElement !== closed);
}

/** Lesbare Sätze der Ansicht in Lesereihenfolge, ohne Schmuck und ohne Verborgenes */
export function collect(root: ParentNode = document): Sentence[] {
  const main = root.querySelector('#inhalt');
  if (!main) return [];
  const blocks = [...main.querySelectorAll(READABLE)].filter((element) => {
    if (silentBlock(element)) return false;
    if (element.querySelector(READABLE)) return false;
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && (element.textContent ?? '').trim().length > 0;
  });
  return blocks.flatMap((node) => sentencesOf(node));
}
