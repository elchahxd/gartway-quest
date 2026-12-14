/**
 * Ansagen für Screenreader (WCAG 4.1.3). Eine Region mit `role="status"` und
 * eine mit `role="alert"` stehen dauerhaft im DOM, in der App und in jedem
 * Dialog. Eine Meldung wird erst gesetzt, wenn ihre Region schon steht:
 * Entsteht eine Region mit ihrem Text, sagen NVDA mit Firefox und Chrome nichts.
 */

export type AnnounceKind = 'status' | 'alert';

/** Zwischen Leeren und Setzen. Zwei getrennte Änderungen, sonst bleibt dieselbe Meldung beim zweiten Mal stumm. */
const SET_AFTER_MS = 100;
/** Danach leert sich die Region, damit alte Meldungen beim Lesen nicht am Ende der Seite stehen. */
const CLEAR_AFTER_MS = 7000;
/** So lange nach einem Wechsel der Ansicht gehören neue Meldungen zur Ansicht, längstens bis zur ersten Eingabe. */
const SETTLE_MS = 1500;

interface Entry {
  text: string;
  source?: Element | null;
  /** Text mit Sprache, wenn die Meldung Wendungen in einer anderen Sprache hat */
  nodes?: DocumentFragment;
}

const queues = new Map<HTMLElement, Entry[]>();
const clearTimers = new Map<HTMLElement, number>();
let settleUntil = 0;

if (typeof document !== 'undefined') {
  settleUntil = performance.now() + SETTLE_MS;
  const inputSeen = () => {
    settleUntil = 0;
  };
  document.addEventListener('keydown', inputSeen, true);
  document.addEventListener('pointerdown', inputSeen, true);
}

/** Merkt sich einen Wechsel der Ansicht. Was mit ihr erscheint, liest man mit ihr. */
export function markViewChange() {
  settleUntil = performance.now() + SETTLE_MS;
}

/** Baut sich die Ansicht noch auf, ohne dass jemand etwas getan hat? */
export function viewSettling() {
  return performance.now() < settleUntil;
}

/** Die Region im obersten offenen Dialog, sonst die der App. Außerhalb eines modalen Dialogs liest ein Screenreader nichts. */
function regionFor(kind: AnnounceKind): HTMLElement | null {
  const dialogs = document.querySelectorAll('dialog[open]');
  const scope =
    dialogs.length > 0 ? dialogs[dialogs.length - 1]! : document.getElementById('ansagen');
  return scope?.querySelector<HTMLElement>(`[data-ansage="${kind}"]`) ?? null;
}

/**
 * Liest der Screenreader die Meldung schon, weil der Fokus auf ihr, in ihr oder
 * um sie herum steht? Nur, wenn die Seite den Fokus hat und nicht etwa eine
 * Frage des Browsers.
 */
function readByFocus(source: Element | null | undefined) {
  if (!source?.isConnected || !document.hasFocus()) return false;
  const active = document.activeElement;
  if (!active || active === document.body) return false;
  return active.contains(source) || source.contains(active);
}

/** Elemente, deren Text für sich steht, etwa Absätze und Listenpunkte */
const BLOCK = /^(P|DIV|LI|DT|DD|H[1-6]|UL|OL|DL|TABLE|TR|TD|TH|SECTION|BLOCKQUOTE|FIGCAPTION)$/;

/** Der nächste Block um einen Textknoten innerhalb von `root`, sonst `root` */
function blockOf(node: Node, root: Element): Element {
  for (
    let element = node.parentElement;
    element && element !== root;
    element = element.parentElement
  ) {
    if (BLOCK.test(element.tagName)) return element;
  }
  return root;
}

/**
 * Text eines Elements für eine Ansage. Zwischen zwei Blöcken, etwa zwei Absätzen,
 * steht ein Leerzeichen. Im `textContent` stoßen sie aneinander, und NVDA las
 * „getroffen.Gut“ als „getroffen Punkt Gut“.
 */
export function messageText(content: Element): string {
  let text = '';
  let last: Element | null = null;
  const walker = content.ownerDocument.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const block = blockOf(node, content);
    if (last && block !== last) text += ' ';
    text += node.textContent ?? '';
    last = block;
  }
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Text eines Elements für die Region, ohne seine Elemente. Wendungen in einer
 * anderen Sprache als das Element stehen als `<span lang>` darin (WCAG 3.1.2),
 * Schmuck mit `aria-hidden` fällt weg. Ohne solche Wendungen `undefined`.
 */
function withLanguage(content: Element): DocumentFragment | undefined {
  const doc = content.ownerDocument;
  const base = content.closest('[lang]')?.getAttribute('lang') ?? doc.documentElement.lang;
  const parts: Array<{ text: string; lang?: string }> = [];
  const walker = doc.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  let last: Element | null = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (parent?.closest('[aria-hidden="true"]')) continue;
    let text = (node.textContent ?? '').replace(/\s+/g, ' ');
    if (!text) continue;
    // Zwischen zwei Blöcken ein Leerzeichen ohne Sprache, wie in `messageText`
    const block = blockOf(node, content);
    const previous = parts.at(-1);
    if (previous && last && block !== last) {
      previous.text = previous.text.trimEnd();
      text = text.trimStart();
      parts.push({ text: ' ' });
    }
    last = block;
    const lang = parent?.closest('[lang]')?.getAttribute('lang') ?? base;
    parts.push(lang && lang !== base ? { text, lang } : { text });
  }
  if (!parts.some((part) => part.lang)) return undefined;
  parts[0]!.text = parts[0]!.text.trimStart();
  parts.at(-1)!.text = parts.at(-1)!.text.trimEnd();
  // Satzzeichen direkt hinter einer Wendung bleiben bei ihr. Für sich las NVDA einen Punkt als „Punkt“.
  const merged: typeof parts = [];
  for (const part of parts) {
    const previous = merged.at(-1);
    if (previous?.lang && !part.lang && /^\p{P}[\p{P}\s]*$/u.test(part.text))
      previous.text += part.text;
    else merged.push(part);
  }
  const fragment = doc.createDocumentFragment();
  for (const part of merged) {
    if (!part.lang) {
      fragment.append(part.text);
      continue;
    }
    const span = doc.createElement('span');
    span.lang = part.lang;
    span.textContent = part.text;
    fragment.append(span);
  }
  return fragment;
}

/**
 * Sagt eine Meldung an. Meldungen aus demselben Takt werden zusammen gesetzt.
 * Mit `source` entfällt die Ansage, wenn der Fokus auf der Meldung steht. Mit
 * `content` behält die Ansage die Sprache von Wendungen aus diesem Element.
 */
export function announce(
  text: string,
  kind: AnnounceKind = 'status',
  source?: Element | null,
  content?: Element | null,
) {
  if (typeof document === 'undefined') return;
  const message = text.replace(/\s+/g, ' ').trim();
  if (!message) return;
  const region = regionFor(kind);
  if (!region) return;
  const entry: Entry = {
    text: message,
    source,
    nodes: content ? withLanguage(content) : undefined,
  };
  const queue = queues.get(region);
  if (queue) {
    queue.push(entry);
    return;
  }
  queues.set(region, [entry]);
  window.clearTimeout(clearTimers.get(region));
  region.textContent = '';
  window.setTimeout(() => {
    const entries = queues.get(region) ?? [];
    queues.delete(region);
    const spoken = entries.filter((entry) => !readByFocus(entry.source));
    if (spoken.length === 0) return;
    // Die Meldung kommt als ein Knoten in die Region. Einzeln eingefügte Teile las NVDA mit
    // Firefox getrennt und in anderer Reihenfolge vor, die Wendung zuerst.
    const message = document.createElement('span');
    spoken.forEach((entry, index) => {
      if (index > 0) message.append(' ');
      message.append(entry.nodes ?? entry.text);
    });
    region.replaceChildren(message);
    clearTimers.set(
      region,
      window.setTimeout(() => {
        region.textContent = '';
      }, CLEAR_AFTER_MS),
    );
  }, SET_AFTER_MS);
}

/** Die beiden Regionen. Ihr Inhalt kommt nur über `announce`, nie über React. */
export function AnnounceRegions({ id }: { id?: string }) {
  return (
    <div id={id} className="visually-hidden">
      <p role="status" aria-atomic="true" data-ansage="status" />
      <p role="alert" aria-atomic="true" data-ansage="alert" />
    </div>
  );
}
