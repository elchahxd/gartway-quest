import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { announce, markViewChange } from '../design/announce.tsx';
import { titleOf } from './pageTitle.ts';

/** So lange wartet die App nach einem Wechsel auf die Überschrift der neuen Ansicht */
const WAIT_MS = 10_000;

/** Fokus ist verloren, wenn er auf `body` steht oder auf einem Element, das nicht mehr im Dokument ist */
function focusLost(): boolean {
  const active = document.activeElement;
  return !active || active === document.body || !active.isConnected;
}

/**
 * Fokus und Ansage nach einem Wechsel der Ansicht innerhalb der App (WCAG 2.4.3).
 * Verschwindet mit dem Wechsel das bediente Element, bekommt die Hauptüberschrift
 * der neuen Ansicht den Fokus, wie nach dem Laden einer Seite der Anfang. Bleibt
 * es stehen, etwa ein Verweis der Bereichsleiste, bleibt auch der Fokus dort.
 * Setzt die Ansicht den Fokus selbst, etwa auf eine Meldung, gilt ihre Wahl.
 *
 * Den neuen Titel sagt die App über ihre Ansageregion an, denn NVDA mit Chrome bleibt nach
 * manchen Wechseln sonst still. Beim ersten Laden und bei Wechseln nur der
 * Suchparameter oder des Ankers ändert sich nichts. Lädt die Ansicht noch,
 * wartet die App auf ihre Überschrift, bis jemand eine Taste drückt oder tippt.
 */
export function useViewFocus() {
  const { pathname } = useLocation();
  const previous = useRef<string | null>(null);

  // Vor den Effekten der neuen Ansicht: Ihre Meldungen gehören zu ihr und werden nicht angesagt
  useLayoutEffect(() => {
    if (previous.current !== null && previous.current !== pathname) markViewChange();
  }, [pathname]);

  useEffect(() => {
    const last = previous.current;
    previous.current = pathname;
    if (last === null || last === pathname) return;
    let announced = false;
    const place = () => {
      const heading = document.querySelector<HTMLElement>('#inhalt h1');
      if (!heading) return;
      if (focusLost()) {
        if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
        heading.focus();
      }
      if (!announced) {
        announced = true;
        // Im nächsten Bild steht der Titel der neuen Ansicht im Dokument
        requestAnimationFrame(() => announce(titleOf(document)));
      }
    };
    const observer = new MutationObserver(place);
    const stop = () => {
      observer.disconnect();
      clearTimeout(timer);
      window.removeEventListener('keydown', stop, true);
      window.removeEventListener('pointerdown', stop, true);
    };
    // Bis die Ansicht steht, kann sie ihre Überschrift noch ersetzen, etwa nach dem Laden
    observer.observe(document.body, { childList: true, subtree: true });
    const timer = setTimeout(stop, WAIT_MS);
    window.addEventListener('keydown', stop, true);
    window.addEventListener('pointerdown', stop, true);
    place();
    return stop;
  }, [pathname]);
}
