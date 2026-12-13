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
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (parent?.closest('[aria-hidden="true"]')) continue;
    const text = (node.textContent ?? '').replace(/\s+/g, ' ');
    if (!text) continue;
    const lang = parent?.closest('[lang]')?.getAttribute('lang') ?? base;
    parts.push(lang && lang !== base ? { text, lang } : { text });
  }
  if (!parts.some((part) => part.lang)) return undefined;
  parts[0]!.text = parts[0]!.text.trimStart();
  parts.at(-1)!.text = parts.at(-1)!.text.trimEnd();
  const fragment = doc.createDocumentFragment();
  for (const part of parts) {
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
    region.replaceChildren();
    spoken.forEach((entry, index) => {
      if (index > 0) region.append(' ');
      region.append(entry.nodes ?? entry.text);
    });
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
