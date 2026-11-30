import type { CSSProperties, ReactNode } from 'react';
import type { GroupFigure } from '@gartway-quest/shared/groups';
import { rasterFor } from './slots.ts';

/**
 * Gruppenfiguren als Papierschnitt: sechs Tiere der sächsischen Natur. Sie
 * stehen für die Gruppe, nie für ein Kind. Licht von links oben, der Schatten
 * fällt nach rechts unten. Raster 64 × 64.
 */
const SHADOW = 'rgb(20 33 63 / 0.22)';
const INK = '#14213f';

function Cut({ d, fill }: { d: string; fill: string }) {
  return (
    <>
      <path d={d} fill={SHADOW} transform="translate(1.6 2.2)" />
      <path d={d} fill={fill} />
    </>
  );
}

function Eye({ x, y, r = 2.6, ring }: { x: number; y: number; r?: number; ring?: string }) {
  return (
    <>
      {ring && <circle cx={x} cy={y} r={r + 1.8} fill={ring} />}
      <circle cx={x} cy={y} r={r} fill={INK} />
      <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.32} fill="#ffffff" />
    </>
  );
}

const FIGURES: Record<GroupFigure, ReactNode> = {
  luchs: (
    <>
      <Cut
        d="M15 25 18 6l9 12h10l9-12 3 19c5 6 7 13 4 20l-9 7c-4 4-8 5-12 5s-8-1-12-5l-9-7c-3-7-1-14 4-20Z"
        fill="#c9955a"
      />
      <path d="M18 6 17 1M46 6l1-5" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M19.5 11 25 18h-6ZM44.5 11 39 18h6Z" fill="#7a5530" />
      <path
        d="M11 45c4-2 8-2 12 1M53 45c-4-2-8-2-12 1"
        stroke="#fff4e2"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M22 44c0-6 4-9 10-9s10 3 10 9-4 9-10 9-10-3-10-9Z" fill="#fff4e2" />
      <circle cx="21" cy="24" r="1.3" fill="#7a5530" />
      <circle cx="43" cy="24" r="1.3" fill="#7a5530" />
      <circle cx="17" cy="35" r="1.2" fill="#7a5530" />
      <circle cx="47" cy="35" r="1.2" fill="#7a5530" />
      <Eye x={24.5} y={31} ring="#e9b23b" />
      <Eye x={39.5} y={31} ring="#e9b23b" />
      <path d="M29 39h6l-3 3.5Z" fill="#8a3b2a" />
      <path
        d="M32 42.5v3M32 45.5c-2 1.5-4 1.5-5.5 0M32 45.5c2 1.5 4 1.5 5.5 0"
        stroke={INK}
        strokeWidth="1.3"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  fischotter: (
    <>
      <circle cx="16" cy="19" r="5" fill="#5e3e26" />
      <circle cx="48" cy="19" r="5" fill="#5e3e26" />
      <Cut d="M12 35c0-14 9-22 20-22s20 8 20 22c0 13-9 21-20 21s-20-8-20-21Z" fill="#7a5233" />
      <path d="M17 41c0-8 7-12 15-12s15 4 15 12-7 12-15 12-15-4-15-12Z" fill="#e8d3b0" />
      <path d="M22 18c3-2 6-3 10-3" stroke="#9c714d" strokeWidth="2.6" strokeLinecap="round" />
      <Eye x={24} y={28} r={2.8} />
      <Eye x={40} y={28} r={2.8} />
      <path d="M28 36c0-2 2-3 4-3s4 1 4 3-2 3.5-4 3.5-4-1.5-4-3.5Z" fill="#3b2a20" />
      <path
        d="M32 39.5v3M18 40l8 1M18 44l8-1M46 40l-8 1M46 44l-8-1"
        stroke="#6b4a30"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </>
  ),
  eisvogel: (
    <>
      <Cut
        d="M13 40c-1-14 9-24 21-24 10 0 16 6 18 14l11 3-11 3c-2 10-10 18-22 18-10 0-16-6-17-14Z"
        fill="#1f86b5"
      />
      <path d="M14 42c4 4 10 6 18 6 8 0 14-3 19-9-2 8-10 15-21 15-9 0-14-5-16-12Z" fill="#e2752d" />
      <path d="M24 46c2 2 5 3 8 3l-2 4c-3 0-5-1-7-3Z" fill="#fff4e2" />
      <path d="M17 33c6 2 13 2 21 0" stroke="#e2752d" strokeWidth="4" strokeLinecap="round" />
      <path d="M20 22c4-3 9-5 14-5" stroke="#5fc0e0" strokeWidth="3" strokeLinecap="round" />
      <path d="M52 30l11 3-11 3Z" fill={INK} />
      <Eye x={41} y={28} r={2.6} />
    </>
  ),
  feuersalamander: (
    <>
      <Cut d="M10 38c0-14 10-22 22-22s22 8 22 22c0 10-10 16-22 16S10 48 10 38Z" fill="#2a3042" />
      <path
        d="M13 30c2-7 7-11 13-11-1 5-6 10-13 11ZM51 30c-2-7-7-11-13-11 1 5 6 10 13 11Z"
        fill="#f4be38"
      />
      <path d="M11 40c4-2 8 0 9 4-4 3-8 1-9-4ZM53 40c-4-2-8 0-9 4 4 3 8 1 9-4Z" fill="#f4be38" />
      <path d="M26 19c4-3 8-3 12 0-4 3-8 3-12 0ZM28 49c3-2 5-2 8 0-3 2-5 2-8 0Z" fill="#f4be38" />
      <path d="M17 24c2-3 5-5 8-5" stroke="#4a5d88" strokeWidth="2" strokeLinecap="round" />
      <circle cx="22" cy="32" r="6.5" fill="#f4be38" />
      <circle cx="42" cy="32" r="6.5" fill="#f4be38" />
      <Eye x={22} y={32} r={4.6} />
      <Eye x={42} y={32} r={4.6} />
      <path
        d="M23 44c6 3 12 3 18 0"
        stroke="#8e9bb8"
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  wanderfalke: (
    <>
      <Cut d="M14 30c0-12 8-20 18-20s18 8 18 20c0 14-8 24-18 26-10-2-18-12-18-26Z" fill="#4a5d88" />
      <path
        d="M19 31c1-4 5-6 9-4l2 18c-5 1-9-3-11-8ZM45 31c-1-4-5-6-9-4l-2 18c5 1 9-3 11-8Z"
        fill="#f4f1e8"
      />
      <path d="M24 31l-3 12M40 31l3 12" stroke="#233660" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M26 46c2 4 4 6 6 7 2-1 4-3 6-7" fill="#f4f1e8" />
      <path d="M27 49h2M35 49h2M31 52h2" stroke="#8e9bb8" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M22 16c3-3 7-4 10-4" stroke="#6f84b4" strokeWidth="3" strokeLinecap="round" />
      <Eye x={25.5} y={27} r={3} ring="#f4be38" />
      <Eye x={38.5} y={27} r={3} ring="#f4be38" />
      <path d="M28.5 33h7l-1 4c-1 3-2 4.5-2.5 5-0.5-0.5-1.5-2-2.5-5Z" fill="#f4be38" />
      <path d="M30.5 37h3l-1.5 5Z" fill={INK} />
    </>
  ),
  biber: (
    <>
      <Cut
        d="M17 16a6 6 0 0 1 9-2h12a6 6 0 0 1 9 2c4 5 6 11 6 18 0 13-9 22-21 22S11 47 11 34c0-7 2-13 6-18Z"
        fill="#9b6a43"
      />
      <path d="M20 38c0-6 5-9 12-9s12 3 12 9-5 10-12 10-12-4-12-10Z" fill="#c99668" />
      <Eye x={24} y={26} />
      <Eye x={40} y={26} />
      <ellipse cx="32" cy="33" rx="4.5" ry="3" fill="#3b2a20" />
      <path d="M28.5 39h7v7a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5Z" fill="#fff7e8" />
      <path d="M32 39v8.5" stroke="#c99668" strokeWidth="1.2" />
    </>
  ),
};

/**
 * Ankerpunkte für Ausrüstung im Raster 64 × 64: Hut auf dem Kopf, Anhänger
 * unter dem Kinn, Lampe rechts und Seil links an der Seite. Gleiche Lage bei allen Figuren,
 * kleine Abweichungen je Kopfform.
 */
export type Anchor = 'hat' | 'neck' | 'side' | 'shoulder';

export const FIGURE_ANCHORS: Record<GroupFigure, Record<Anchor, [number, number]>> = {
  luchs: { hat: [32, 13], neck: [32, 57], side: [54, 48], shoulder: [10, 50] },
  fischotter: { hat: [32, 13], neck: [32, 56], side: [53, 46], shoulder: [11, 48] },
  eisvogel: { hat: [32, 16], neck: [30, 55], side: [52, 47], shoulder: [12, 49] },
  feuersalamander: { hat: [32, 16], neck: [32, 54], side: [54, 44], shoulder: [10, 46] },
  wanderfalke: { hat: [32, 10], neck: [32, 56], side: [51, 46], shoulder: [13, 48] },
  biber: { hat: [32, 13], neck: [32, 56], side: [53, 46], shoulder: [11, 48] },
};

/** Der Papierschnitt einer Figur ohne umgebendes SVG, etwa für die Figur mit Ausrüstung */
export function FigureArt({ figure }: { figure: GroupFigure }) {
  return <>{FIGURES[figure]}</>;
}

export function FigureImage({ figure, size = 64 }: { figure: GroupFigure; size?: number }) {
  const raster = rasterFor(`figure-${figure}`);
  if (raster) {
    return (
      <img
        className="figure-image"
        src={raster.file}
        width={size}
        height={size}
        style={{ '--figure-size': `${size}px` } as CSSProperties}
        alt=""
        aria-hidden="true"
      />
    );
  }
  return (
    <svg
      width={size}
      height={size}
      style={{ '--figure-size': `${size}px` } as CSSProperties}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className="figure-image"
    >
      {FIGURES[figure]}
    </svg>
  );
}
