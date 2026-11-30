import type { HTMLAttributes, ReactNode } from 'react';

type Tone = 'porcelain' | 'sandstone' | 'candle' | 'night';

interface Props extends HTMLAttributes<HTMLElement> {
  depth?: 1 | 2 | 3;
  tone?: Tone;
  as?: 'div' | 'section' | 'article' | 'aside';
  textured?: boolean;
  children: ReactNode;
}

/** Eine Fläche aus geschnittenem Papier. Text liegt immer auf ruhiger, deckender Fläche. */
export function PaperCard({
  depth = 1,
  tone = 'porcelain',
  as = 'div',
  textured = false,
  className,
  children,
  ...rest
}: Props) {
  const Element = as;
  const classList = [
    'paper-card',
    `paper-card--depth-${depth}`,
    `paper-card--${tone}`,
    textured && 'paper-texture',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <Element className={classList} {...rest}>
      {children}
    </Element>
  );
}
