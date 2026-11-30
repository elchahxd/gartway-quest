import type { ReactNode } from 'react';

/** Sprechblase aus Papier, etwa für Rückmeldungen der Gruppenfigur. */
export function SpeechBubble({
  children,
  direction = 'left',
}: {
  children: ReactNode;
  direction?: 'left' | 'down';
}) {
  return <div className={`speech-bubble speech-bubble--${direction}`}>{children}</div>;
}
