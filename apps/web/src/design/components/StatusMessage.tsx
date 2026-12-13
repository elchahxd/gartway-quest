import { useEffect, useRef, type ReactNode } from 'react';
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
  const said = useRef<string | null>(null);

  useEffect(() => {
    const content = (text.current?.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (content === said.current) return;
    const first = said.current === null;
    said.current = content;
    if (!announce || !content) return;
    const kindOf = kind === 'problem' ? 'alert' : 'status';
    if (announce === 'always') say(content, kindOf, null, text.current);
    else if (!(first && viewSettling())) say(content, kindOf, box.current, text.current);
  });

  return (
    <div ref={box} className={`status-message status-message--${kind}`}>
      <Icon name={ICON[kind]} />
      <div ref={text} className="status-message__text">
        {children}
      </div>
    </div>
  );
}
