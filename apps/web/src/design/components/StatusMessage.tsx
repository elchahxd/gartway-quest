import type { ReactNode } from 'react';
import { Icon, type IconName } from '../Icon.tsx';

/** `hint` für Tipps und Fehlversuche, `problem` für etwas, das nicht geklappt hat */
type Kind = 'info' | 'success' | 'hint' | 'problem';

const ICON: Record<Kind, IconName> = {
  info: 'info',
  success: 'check',
  hint: 'hint',
  problem: 'problem',
};

/** Meldung mit Live-Region. Wichtige Meldungen werden höflich angesagt. */
export function StatusMessage({
  kind = 'info',
  children,
  announce = true,
}: {
  kind?: Kind;
  children: ReactNode;
  announce?: boolean;
}) {
  return (
    <div
      className={`status-message status-message--${kind}`}
      role={announce ? 'status' : undefined}
    >
      <Icon name={ICON[kind]} />
      <div className="status-message__text">{children}</div>
    </div>
  );
}
