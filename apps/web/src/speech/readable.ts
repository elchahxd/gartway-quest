import { sentences } from './voices.ts';

/**
 * Was die Vorleseleiste aus einer Ansicht liest. Gelesen wird nur sichtbarer
 * Text, Sätze einzeln, mit ihrer Lage im Text des Elements für die
 * Hervorhebung.
 */

/** Teil eines Satzes in einer Sprache. `lang` fehlt für Deutsch. */
export interface SentencePart {
  text: string;
  lang?: string;
}

export interface Sentence {
  text: string;
  node: Element;
  /** Lage im `textContent` des Elements */
  start: number;
  end: number;
  /** Der Satz nach Sprachen, für Wendungen mit `lang` (WCAG 3.1.2) */
  parts: SentencePart[];
  /** Der Satz steht nicht als Text im Element, hervorgehoben wird das ganze Element */
  whole?: boolean;
}

/** Sprache eines Knotens aus dem nächsten `lang`, ohne Angabe für Deutsch */
function languageOf(node: Element | null): string | undefined {
  const lang = node?.closest('[lang]')?.getAttribute('lang') ?? '';
  return lang && !/^de(-|$)/i.test(lang) ? lang : undefined;
}

const READABLE = 'h1, h2, h3, p, li, legend, dt, dd, label > span';

/**
 * Inhalt in Schaltflächen, der trotzdem zur Ansicht gehört, etwa die Begriffe
 * im Zuordnen und die Teile im Puzzle. Ohne Wert liest die Leiste den
 * sichtbaren Text des Elements, mit Wert den Wert, für Teile ohne Text.
 */
const SPOKEN = '[data-vorlesen]';
const BLOCKS = `${READABLE}, ${SPOKEN}`;

/** Text, der nicht vorgelesen wird: Schmuck, Text nur für Screenreader, Schaltflächen */
const SILENT = '[aria-hidden="true"], [hidden], .visually-hidden, button';

/**
 * Der gesprochene Text eines Elements. Text in stummen Teilen fällt weg. Stoßen
 * zwei Teile ohne Leerzeichen aneinander, etwa „Hinweis“ und „Ein Haus …“ in
 * zwei Spannen, entsteht ein Satzende dazwischen. `offsets` nennt für jedes
 * Zeichen die Stelle im `textContent`, eingefügte Zeichen haben -1. `langs`
 * nennt für jedes Zeichen seine Sprache, eingefügte Zeichen die des vorigen.
 */
export function spokenText(element: Element): {
  text: string;
  offsets: number[];
  langs: Array<string | undefined>;
} {
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let text = '';
  const offsets: number[] = [];
  const langs: Array<string | undefined> = [];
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
        const before = langs.at(-1);
        for (const char of separator) {
          text += char;
          offsets.push(-1);
          langs.push(before);
        }
      }
      const lang = languageOf(parent);
      for (let index = 0; index < value.length; index += 1) {
        text += value[index];
        offsets.push(position + index);
        langs.push(lang);
      }
      lastParent = parent;
    }
    position += value.length;
  }
  return { text, offsets, langs };
}

/** Zerlegt einen Abschnitt des gesprochenen Texts nach Sprachen */
function partsOf(
  text: string,
  langs: Array<string | undefined>,
  start: number,
  end: number,
): SentencePart[] {
  const parts: SentencePart[] = [];
  for (let index = start; index < end; index += 1) {
    const lang = langs[index];
    const last = parts.at(-1);
    if (last && last.lang === lang) last.text += text[index];
    else parts.push(lang ? { text: text[index]!, lang } : { text: text[index]! });
  }
  return parts;
}

/** Sätze eines Elements mit ihrer Lage im `textContent` und ihren Teilen nach Sprache */
export function sentencesOf(element: Element): Sentence[] {
  const given = element.getAttribute('data-vorlesen');
  if (given) {
    const lang = languageOf(element);
    return sentences(given).map((part) => ({
      text: part.text,
      node: element,
      start: 0,
      end: 0,
      parts: [lang ? { text: part.text, lang } : { text: part.text }],
      whole: true,
    }));
  }
  const { text, offsets, langs } = spokenText(element);
  return sentences(text).flatMap((part) => {
    const inside = offsets.slice(part.start, part.end).filter((offset) => offset >= 0);
    if (inside.length === 0) return [];
    return [
      {
        text: part.text,
        node: element,
        start: inside[0]!,
        end: inside.at(-1)! + 1,
        parts: partsOf(text, langs, part.start, part.end),
      },
    ];
  });
}

/**
 * Bleibt ein Block stumm? Schmuck, Text nur für Screenreader, Navigation,
 * Schaltflächen außer ihrem Inhalt mit `data-vorlesen` und der Inhalt
 * zugeklappter Details. Browser legen diesen Inhalt zum Teil aus, obwohl er
 * nicht zu sehen ist, die Größe allein reicht deshalb nicht.
 */
export function silentBlock(element: Element): boolean {
  if (element.closest('[aria-hidden="true"], [hidden], .visually-hidden, nav')) return true;
  if (element.closest('button') && !element.closest(SPOKEN)) return true;
  const closed = element.closest('details:not([open])');
  return Boolean(closed && element.closest('summary')?.parentElement !== closed);
}

/** Lesbare Sätze der Ansicht in Lesereihenfolge, ohne Schmuck und ohne Verborgenes */
export function collect(root: ParentNode = document): Sentence[] {
  const main = root.querySelector('#inhalt');
  if (!main) return [];
  const blocks = [...main.querySelectorAll(BLOCKS)].filter((element) => {
    if (silentBlock(element)) return false;
    if (element.querySelector(BLOCKS)) return false;
    const box = element.getBoundingClientRect();
    const text = element.getAttribute('data-vorlesen') || element.textContent || '';
    return box.width > 0 && box.height > 0 && text.trim().length > 0;
  });
  return blocks.flatMap((node) => sentencesOf(node));
}
