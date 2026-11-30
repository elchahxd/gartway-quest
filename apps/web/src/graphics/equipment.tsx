import type { ReactNode } from 'react';
import type { GroupFigure } from '@gartway-quest/shared/groups';
import { FIGURE_ANCHORS, FigureArt, type Anchor } from './figures.tsx';

/**
 * Ausrüstung der Gruppenfigur. Jedes Stück wird durch ein bestimmtes Item
 * freigeschaltet, nie zufällig, und bleibt über die Quest hinaus erhalten.
 */
export type EquipmentId = 'hut' | 'seil' | 'lampe' | 'anhaenger';

export interface Equipment {
  id: EquipmentId;
  name: string;
  itemId: string;
  anchor: Anchor;
}

export const EQUIPMENT: readonly Equipment[] = [
  { id: 'hut', name: 'Hut', itemId: 'freiberg-bergmannshut', anchor: 'hat' },
  { id: 'seil', name: 'Seil', itemId: 'bastei-kletterseil', anchor: 'shoulder' },
  { id: 'lampe', name: 'Lampe', itemId: 'freiberg-grubenlampe', anchor: 'side' },
  { id: 'anhaenger', name: 'Anhänger', itemId: 'meissen-porzellanschale', anchor: 'neck' },
];

const INK = '#14213f';

const PIECES: Record<EquipmentId, ReactNode> = {
  hut: (
    <>
      <path
        d="M-11 0-8-15h16l3 15Z"
        fill="#262a35"
        stroke={INK}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <ellipse cx="0" cy="0" rx="14" ry="3" fill={INK} />
      <path d="M-4-11l8 6M4-11l-8 6" stroke="#f2b632" strokeWidth="2" strokeLinecap="round" />
      <path d="M-6-15c-4-5-4-10-1-14 3 3 4 8 2 14Z" fill="#f8fafd" stroke={INK} strokeWidth="1" />
      <path d="M-3-15c-1-6 1-11 5-13 1 5 0 10-4 13Z" fill="#2f7d5b" />
    </>
  ),
  seil: (
    <>
      <ellipse cx="0" cy="3" rx="9" ry="4" fill="#1d4aa8" stroke={INK} strokeWidth="1.3" />
      <ellipse cx="0" cy="0" rx="9" ry="4" fill="#2556bd" stroke={INK} strokeWidth="1.3" />
      <ellipse cx="0" cy="-3" rx="9" ry="4" fill="#2f62cc" stroke={INK} strokeWidth="1.3" />
      <ellipse cx="0" cy="-3" rx="5" ry="1.8" fill="#173f93" />
      <path
        d="M-6-1l1.5 1M0 0l1 1.5M5-1l1 1.5"
        stroke="#f2b632"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </>
  ),
  lampe: (
    <>
      <circle cx="0" cy="-2" r="9" fill="#f4be38" opacity="0.35" />
      <path d="M-2-12h4l1 3h-6Z" fill="#c98a14" stroke={INK} strokeWidth="1" />
      <rect
        x="-5"
        y="-9"
        width="10"
        height="12"
        rx="2"
        fill="#e2b24a"
        stroke={INK}
        strokeWidth="1.3"
      />
      <rect x="-3" y="-7" width="6" height="7" rx="1.5" fill="#fff4cf" />
      <path d="M0-6c1.5 1.5 1.5 3 0 4-1.5-1-1.5-2.5 0-4Z" fill="#f4be38" />
    </>
  ),
  anhaenger: (
    <>
      <path d="M-9-7 0 0l9-7" fill="none" stroke="#8a5d00" strokeWidth="1.2" />
      <circle cx="0" cy="3" r="5.5" fill="#f8fafd" stroke={INK} strokeWidth="1.3" />
      <circle cx="0" cy="3" r="1.6" fill="#1d4aa8" />
      <path
        d="M0-0.5v1.5M0 5v1.5M-3.5 3h1.5M2 3h1.5"
        stroke="#1d4aa8"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </>
  ),
};

/** Gruppenfigur mit der Ausrüstung, die die Gruppe trägt */
export function DressedFigure({
  figure,
  worn,
  size = 160,
}: {
  figure: GroupFigure;
  worn: readonly EquipmentId[];
  size?: number;
}) {
  const anchors = FIGURE_ANCHORS[figure];
  return (
    <svg
      width={size}
      height={size}
      viewBox="-6 -14 76 82"
      aria-hidden="true"
      focusable="false"
      className="dressed-figure"
      data-worn={[...worn].sort().join(' ')}
    >
      <FigureArt figure={figure} />
      {EQUIPMENT.filter((piece) => worn.includes(piece.id)).map((piece) => {
        const [x, y] = anchors[piece.anchor];
        return (
          <g key={piece.id} transform={`translate(${x} ${y})`}>
            {PIECES[piece.id]}
          </g>
        );
      })}
    </svg>
  );
}
