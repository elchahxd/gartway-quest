/**
 * Wahrzeichen der Orte als kleine Papierfiguren, eigene stilisierte Zeichnungen.
 * Licht von links oben: linke Flächen hell, rechte Flächen dunkel.
 * Raster 80 × 80, Standfuß unten mittig.
 */
export type Landmark = 'bastei' | 'freiberg' | 'bautzen' | 'meissen';

function Base() {
  return (
    <g>
      <ellipse cx="42" cy="74" rx="26" ry="5" fill="rgb(20 33 63 / .22)" />
      <path
        d="M14 70c8-4 44-4 52 0l-2 5c-10 3-38 3-48 0Z"
        fill="#f8fafd"
        stroke="#14213f"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </g>
  );
}

function BasteiFigure() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <Base />
      <path
        d="M12 70V36c0-6 3-10 7-10s7 4 7 10v34Z"
        fill="#e7cfa3"
        stroke="#14213f"
        strokeWidth="2"
      />
      <path d="M22 70V34c0-6 1-8 4-8 3 0 3 4 3 10v34Z" fill="#c69d61" />
      <path
        d="M50 70V28c0-7 4-11 8-11s8 4 8 11v42Z"
        fill="#e7cfa3"
        stroke="#14213f"
        strokeWidth="2"
      />
      <path d="M61 70V27c0-6 1-9 3-9 3 1 2 5 2 10v42Z" fill="#c69d61" />
      <path d="M14 44h10M14 54h10M52 38h11M52 50h11M52 60h11" stroke="#a47e47" strokeWidth="1.6" />
      <path
        d="M24 37h28v7c-3 0-5 2-5 6v6h-4v-6a5 5 0 0 0-10 0v6h-4v-6c0-4-2-6-5-6Z"
        fill="#d8c19a"
        stroke="#14213f"
        strokeWidth="2"
      />
      <path d="M24 37h28" stroke="#f8fafd" strokeWidth="1.5" />
      <path d="M30 22l4-7 4 7M37 24l3-6 3 6" fill="none" stroke="#24563e" strokeWidth="3" />
    </g>
  );
}

function FreibergFigure() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <Base />
      <path d="M44 70V52h22v18Z" fill="#dde7f8" stroke="#14213f" strokeWidth="2" />
      <path d="M41 53l14-10 14 10Z" fill="#7a3b2e" stroke="#14213f" strokeWidth="2" />
      <path d="M50 70v-8h6v8" fill="#14213f" />
      <path d="M18 70 30 18 42 70" fill="none" stroke="#14213f" strokeWidth="3.2" />
      <path
        d="M22 54h16M25 40h10M27 30h6M22 54l13-14M25 40l8-10"
        stroke="#3c4b6b"
        strokeWidth="2"
      />
      <circle cx="30" cy="16" r="9" fill="#f4be38" stroke="#14213f" strokeWidth="2.4" />
      <circle cx="30" cy="16" r="2.4" fill="#14213f" />
      <path d="M30 7v18M21 16h18M24 10l12 12M36 10 24 22" stroke="#14213f" strokeWidth="1.4" />
    </g>
  );
}

function BautzenFigure() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <Base />
      <path d="M10 70V50h18v20Z" fill="#f1e1c4" stroke="#14213f" strokeWidth="2" />
      <path d="M8 51l11-9 11 9Z" fill="#7a3b2e" stroke="#14213f" strokeWidth="2" />
      <g transform="rotate(4 46 70)">
        <path d="M36 70V30h20v40Z" fill="#f8fafd" stroke="#14213f" strokeWidth="2" />
        <path d="M48 70V30h8v40Z" fill="#dde7f8" />
        <path d="M34 30h24v-4H34Z" fill="#c3cfe0" stroke="#14213f" strokeWidth="2" />
        <path
          d="M37 26c0-7 4-11 9-13 5 2 9 6 9 13Z"
          fill="#2f6b4f"
          stroke="#14213f"
          strokeWidth="2"
        />
        <path d="M46 13V5" stroke="#14213f" strokeWidth="2" />
        <circle cx="46" cy="4" r="2.2" fill="#f4be38" stroke="#14213f" strokeWidth="1.4" />
        <path d="M42 38h4v6h-4ZM42 52h4v6h-4Z" fill="#14213f" />
      </g>
      <path d="M58 70V54h12v16Z" fill="#f1e1c4" stroke="#14213f" strokeWidth="2" />
      <path d="M56 55l8-7 8 7Z" fill="#7a3b2e" stroke="#14213f" strokeWidth="2" />
    </g>
  );
}

function MeissenFigure() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <Base />
      <path
        d="M8 70c4-10 14-16 32-16s28 6 32 16Z"
        fill="#3f7d5c"
        stroke="#14213f"
        strokeWidth="2"
      />
      <path d="M14 58V40h34v18Z" fill="#f8fafd" stroke="#14213f" strokeWidth="2" />
      <path d="M34 58V40h14v18Z" fill="#dde7f8" />
      <path d="M11 41l8-14h26l6 14Z" fill="#3e4a66" stroke="#14213f" strokeWidth="2" />
      <path d="M18 48h4v6h-4ZM28 48h4v6h-4ZM40 48h4v6h-4Z" fill="#14213f" />
      <path d="M54 58V30h10v28Z" fill="#f8fafd" stroke="#14213f" strokeWidth="2" />
      <path d="M59 58V30h5v28Z" fill="#dde7f8" />
      <path d="M53 30l6-22 6 22Z" fill="#3e4a66" stroke="#14213f" strokeWidth="2" />
      <path d="M66 58V36h8v22Z" fill="#f8fafd" stroke="#14213f" strokeWidth="2" />
      <path d="M65 36l5-18 5 18Z" fill="#3e4a66" stroke="#14213f" strokeWidth="2" />
    </g>
  );
}

const FIGURES: Record<Landmark, () => React.JSX.Element> = {
  bastei: BasteiFigure,
  freiberg: FreibergFigure,
  bautzen: BautzenFigure,
  meissen: MeissenFigure,
};

export function LandmarkFigure({ landmark, size = 72 }: { landmark: Landmark; size?: number }) {
  const Figure = FIGURES[landmark];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      aria-hidden="true"
      focusable="false"
      className="landmark"
    >
      <Figure />
    </svg>
  );
}
