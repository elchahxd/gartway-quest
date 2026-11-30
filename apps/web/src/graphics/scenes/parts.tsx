/**
 * Bausteine der Szenen im Papierstil. Licht von links oben: die linke Seite
 * jeder Form ist heller, die rechte dunkler, Schatten fallen nach rechts unten.
 */
export function Pine({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-2 0v-26h4V0Z" fill="#5b3a22" />
      <path d="M-26-20c6-12 16-18 26-18s20 6 26 18c-12 5-40 5-52 0Z" fill="var(--forest)" />
      <path d="M0-38c10 0 20 6 26 18-7 3-16 4-26 4Z" fill="var(--forest-deep)" />
      <path d="M-18-36c5-9 11-13 18-13s13 4 18 13c-9 3-27 3-36 0Z" fill="var(--forest)" />
      <path d="M0-49c7 0 13 4 18 13-6 2-12 2-18 2Z" fill="var(--forest-deep)" />
    </g>
  );
}

export function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-3 0v-22h6V0Z" fill="#6b4a2e" />
      <circle cx="0" cy="-34" r="20" fill="var(--pine-300)" />
      <path d="M0-54a20 20 0 0 1 0 40c8-8 10-30 0-40Z" fill="var(--forest)" />
      <circle cx="-7" cy="-40" r="6" fill="#a9cdb4" opacity="0.7" />
    </g>
  );
}

/** Haus mit Giebel: Wand hell, Dach in zwei Flächen, Fenster als kleine Rechtecke */
export function House({
  x,
  base,
  w,
  h,
  roof,
  wall = 'var(--porcelain)',
  wallShade = 'var(--sky-300)',
  roofColor = '#a5503a',
  roofShade = '#7d3726',
  windows = 2,
}: {
  x: number;
  base: number;
  w: number;
  h: number;
  roof: number;
  wall?: string;
  wallShade?: string;
  roofColor?: string;
  roofShade?: string;
  windows?: number;
}) {
  const top = base - h;
  const mid = x + w / 2;
  const gap = w / (windows + 1);
  return (
    <g>
      <rect x={x} y={top} width={w} height={h} fill={wall} />
      <rect x={x + w * 0.7} y={top} width={w * 0.3} height={h} fill={wallShade} />
      <path d={`M${x - 4} ${top}L${mid} ${top - roof}L${x + w + 4} ${top}Z`} fill={roofColor} />
      <path d={`M${mid} ${top - roof}L${x + w + 4} ${top}H${mid}Z`} fill={roofShade} />
      {Array.from({ length: windows }, (_, i) => (
        <rect
          key={i}
          x={x + gap * (i + 1) - 4}
          y={top + h * 0.3}
          width="8"
          height="11"
          rx="1.5"
          fill="var(--cobalt-700)"
          opacity="0.75"
        />
      ))}
    </g>
  );
}

/** Turm mit Spitzdach oder Haube */
export function Tower({
  x,
  base,
  w,
  h,
  cap,
  capColor = 'var(--pine-500)',
  capShade = 'var(--pine-700)',
  wall = 'var(--sandstone-200)',
  wallShade = 'var(--sandstone-400)',
  tilt = 0,
}: {
  x: number;
  base: number;
  w: number;
  h: number;
  cap: number;
  capColor?: string;
  capShade?: string;
  wall?: string;
  wallShade?: string;
  /** Neigung in Grad, etwa für einen schiefen Turm */
  tilt?: number;
}) {
  const top = base - h;
  const mid = x + w / 2;
  return (
    <g transform={tilt ? `rotate(${tilt} ${mid} ${base})` : undefined}>
      <rect x={x} y={top} width={w} height={h} fill={wall} />
      <rect x={x + w * 0.62} y={top} width={w * 0.38} height={h} fill={wallShade} />
      <rect x={mid - 4} y={top + h * 0.18} width="8" height="13" rx="4" fill="var(--night-700)" />
      <rect x={mid - 4} y={top + h * 0.5} width="8" height="13" rx="4" fill="var(--night-700)" />
      <path d={`M${x - 5} ${top}L${mid} ${top - cap}L${x + w + 5} ${top}Z`} fill={capColor} />
      <path d={`M${mid} ${top - cap}L${x + w + 5} ${top}H${mid}Z`} fill={capShade} />
      <path
        d={`M${mid} ${top - cap}v-10`}
        stroke="var(--candle-700)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </g>
  );
}

/** Himmel mit Verlauf. Jede Szene braucht eine eigene Kennung für den Verlauf. */
export function Sky({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky-top)" />
          <stop offset="1" stopColor="var(--sky-bottom)" />
        </linearGradient>
      </defs>
      <rect width="1200" height="260" fill={`url(#${id})`} />
    </>
  );
}

/** Fluss als hellstes, glänzendes Band */
export function River({ d, gloss }: { d: string; gloss: string }) {
  return (
    <>
      <path d={d} fill="var(--river)" />
      <path
        d={gloss}
        stroke="var(--river-gloss)"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
    </>
  );
}
