import { createElement, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { announce as say, viewSettling } from '../announce.tsx';
import { Icon, type IconName } from '../Icon.tsx';

/** `hint` für Tipps und Fehlversuche, `problem` für etwas, das nicht geklappt hat */
type Kind = 'info' | 'success' | 'hint' | 'problem';

const ICON: Record<Kind, IconName> = {
  info: 'info',
  success: 'check',
  hint: 'hint',
  problem: 'problem',
};

/**
 * Sichtbare Meldung. Angesagt wird sie über die Region der App, die schon vor
 * ihr im DOM steht, Probleme sofort, alles andere höflich. Was mit der Ansicht
 * erscheint, liest man mit ihr. Angesagt wird, was danach erscheint oder sich
 * ändert, außer der Fokus steht schon auf der Meldung. Mit `announce="always"`
 * auch dann, etwa wenn eine Frage des Browsers den Fokus nehmen kann.
 */
/** Sagt den Text von `text` über die stehende Region an, sobald er erscheint oder sich ändert */
function useAnnounced(
  box: RefObject<HTMLElement | null>,
  text: RefObject<HTMLElement | null>,
  kind: 'status' | 'alert',
  announce: boolean | 'always',
) {
  const said = useRef<string | null>(null);
  useEffect(() => {
    const content = (text.current?.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (content === said.current) return;
    const first = said.current === null;
    said.current = content;
    if (!announce || !content) return;
    if (announce === 'always') say(content, kind, null, text.current);
    else if (!(first && viewSettling())) say(content, kind, box.current, text.current);
  });
}

export function StatusMessage({
  kind = 'info',
  children,
  announce = true,
}: {
  kind?: Kind;
  children: ReactNode;
  announce?: boolean | 'always';
}) {
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  useAnnounced(box, text, kind === 'problem' ? 'alert' : 'status', announce);

  return (
    <div ref={box} className={`status-message status-message--${kind}`}>
      <Icon name={ICON[kind]} />
      <div ref={text} className="status-message__text">
        {children}
      </div>
    </div>
  );
}

/**
 * Text an seiner Stelle ohne eigene Region, etwa die Meldung an einem Feld oder
 * der Stand der Galeriewand. Angesagt wird er wie `StatusMessage` über die
 * Region, die schon vor ihm im DOM steht: Probleme sofort, alles andere höflich.
 */
export function AnnouncedText({
  as = 'p',
  kind = 'alert',
  id,
  className,
  children,
}: {
  as?: 'p' | 'span' | 'div';
  kind?: 'status' | 'alert';
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  useAnnounced(ref, ref, kind, true);
  return createElement(as, { ref, id, className }, children);
}
