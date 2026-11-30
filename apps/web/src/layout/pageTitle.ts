import { useEffect } from 'react';

export const SITE_TITLE = 'Gartway Quest';

/**
 * Der Titel einer Ansicht aus ihrer Hauptüberschrift, etwa „Bastei | Gartway Quest“.
 * Ein Element mit `data-page-title` im Inhalt geht der Überschrift vor, etwa
 * für den Bereich einer Lerngruppe.
 */
export function titleOf(root: ParentNode): string {
  const main = root.querySelector('#inhalt');
  const explicit = main?.querySelector<HTMLElement>('[data-page-title]')?.dataset.pageTitle;
  const heading = main?.querySelector('h1')?.textContent;
  const text = (explicit ?? heading ?? '').replace(/\s+/g, ' ').trim();
  return text ? `${text} | ${SITE_TITLE}` : SITE_TITLE;
}

/**
 * Hält `document.title` passend zur sichtbaren Ansicht, auch wenn deren
 * Überschrift erst nach dem Laden erscheint (WCAG 2.4.2).
 */
export function usePageTitle() {
  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = titleOf(document);
        if (document.title !== next) document.title = next;
      });
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
}
