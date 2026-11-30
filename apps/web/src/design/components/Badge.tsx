import type { ReactNode } from 'react';
import { Icon, type IconName } from '../Icon.tsx';

type Tone = 'cobalt' | 'pine' | 'candle' | 'sandstone' | 'muted';

/** Kleines Papierschild mit Symbol und Text. Information steht immer im Text. */
export function Badge({
  tone = 'cobalt',
  icon,
  children,
}: {
  tone?: Tone;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <span className={`badge badge--${tone}`}>
      {icon && <Icon name={icon} size={18} />}
      <span>{children}</span>
    </span>
  );
}
