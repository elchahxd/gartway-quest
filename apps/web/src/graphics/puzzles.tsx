import { useId, type ReactNode } from 'react';

/**
 * Puzzlebilder als eigene Zeichnungen im Papierstil. Jedes Bild ist so
 * gegliedert, dass jedes Teil ein eigenes, beschriebenes Motiv trägt
 * (Beschreibungen im Inhaltspaket). Teile entstehen als Ausschnitte über die
 * viewBox, das Bild selbst wird nicht zerschnitten.
 */
export interface PuzzleArt {
  width: number;
  height: number;
  /**
   * Zeichnet das Bild. Jedes Teil zeichnet das ganze Bild, deshalb bildet `id`
   * die IDs von Verläufen und Masken je Zeichnung eindeutig (`usePuzzleIds`).
   */
  draw: (id: (name: string) => string) => ReactNode;
}

/** IDs einer Zeichnung, eindeutig im Dokument, auch wenn jedes Teil das Bild zeichnet */
export function usePuzzleIds(): (name: string) => string {
  const suffix = useId().replace(/[^A-Za-z0-9_-]/g, '');
  return (name) => `${name}-${suffix}`;
}

function Block({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h + 3} rx="8" fill="var(--sandstone-400)" />
      <rect x={x} y={y} width={w * 0.45} height={h + 3} rx="8" fill="var(--sandstone-200)" />
      <rect
        x={x + w * 0.72}
        y={y + 3}
        width={w * 0.28}
        height={h - 2}
        rx="7"
        fill="var(--sandstone-500)"
      />
      <path
        d={`M${x + 5} ${y + h}h${w - 10}`}
        stroke="var(--sandstone-700)"
        strokeWidth="2.5"
        opacity="0.45"
        strokeLinecap="round"
      />
    </g>
  );
}

function Spire({ x, top, blocks }: { x: number; top: number; blocks: Array<[number, number]> }) {
  let y = top;
  return (
    <g>
      {blocks.map(([w, h], index) => {
        const block = <Block key={index} x={x - w / 2} y={y} w={w} h={h} />;
        y += h;
        return block;
      })}
    </g>
  );
}

function Candle({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y - 34} rx="13" ry="16" fill="var(--candle-500)" opacity="0.35" />
      <path d={`M${x} ${y - 46}c5 6 6 10 0 15-6-5-5-9 0-15Z`} fill="var(--candle-500)" />
      <path d={`M${x} ${y - 40}c2 3 2 5 0 7-2-2-2-4 0-7Z`} fill="#fff4cf" />
      <rect x={x - 6} y={y - 30} width="12" height="30" rx="2" fill="#fbfbf7" />
      <rect x={x + 1.5} y={y - 30} width="4.5" height="30" rx="1.5" fill="#dde3ee" />
    </g>
  );
}

function Miner({ x, base }: { x: number; base: number }) {
  return (
    <g>
      <ellipse cx={x + 26} cy={base - 70} rx="18" ry="18" fill="var(--candle-500)" opacity="0.4" />
      <path
        d={`M${x - 22} ${base}l6-66c2-12 10-18 16-18s14 6 16 18l6 66Z`}
        fill="var(--night-800)"
      />
      <circle cx={x} cy={base - 96} r="15" fill="var(--night-800)" />
      <path d={`M${x - 14} ${base - 104}c0-14 6-24 14-24s14 10 14 24Z`} fill="var(--night-800)" />
      <path d={`M${x - 4} ${base - 128}h8v-6h-8Z`} fill="var(--night-800)" />
      <path
        d={`M${x + 12} ${base - 66}l14-6`}
        stroke="var(--night-800)"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <rect x={x + 21} y={base - 82} width="12" height="16" rx="3" fill="var(--night-800)" />
      <rect x={x + 23} y={base - 79} width="8" height="9" rx="2" fill="var(--candle-500)" />
    </g>
  );
}

export const PUZZLE_ART: Record<string, PuzzleArt> = {
  'puzzle-bastei-bruecke': {
    width: 600,
    height: 400,
    draw: (id) => (
      <>
        <defs>
          <linearGradient id={id('puzzle-bastei-sky')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--sky-top)" />
            <stop offset="1" stopColor="var(--sky-bottom)" />
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill={`url(#${id('puzzle-bastei-sky')})`} />
        <path
          d="M0 300c120-20 220-24 300-20s200 10 300-6v126H0Z"
          fill="var(--pine-700)"
          opacity="0.55"
        />
        <path d="M0 360c160-14 320-16 600-6v46H0Z" fill="var(--pine-900)" opacity="0.6" />
        <g fill="#ffffff">
          <ellipse cx="500" cy="58" rx="46" ry="16" />
          <ellipse cx="470" cy="50" rx="24" ry="16" />
          <ellipse cx="520" cy="46" rx="22" ry="14" />
        </g>
        <path
          d="M454 66c30 4 64 2 92-6"
          stroke="var(--sky-300)"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
        <Spire
          x={95}
          top={86}
          blocks={[
            [86, 48],
            [104, 56],
            [118, 62],
            [130, 72],
            [140, 90],
          ]}
        />
        <Spire
          x={505}
          top={110}
          blocks={[
            [90, 46],
            [106, 58],
            [120, 64],
            [132, 72],
            [142, 60],
          ]}
        />
        <g transform="translate(96 88)">
          <path d="M-3 0v-30h6V0Z" fill="#5b3a22" />
          <path d="M-32-24c8-14 20-22 32-22s24 8 32 22c-14 6-50 6-64 0Z" fill="var(--forest)" />
          <path d="M0-46c12 0 24 8 32 22-9 3-20 5-32 5Z" fill="var(--forest-deep)" />
          <path d="M-22-44c6-11 13-16 22-16s16 5 22 16c-11 3-33 3-44 0Z" fill="var(--forest)" />
          <path d="M0-60c9 0 16 5 22 16-7 2-15 3-22 3Z" fill="var(--forest-deep)" />
        </g>
        <path d="M150 176h300v10H150Z" fill="var(--sandstone-500)" />
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d={`M${160 + i * 25.5} 176v-16`}
            stroke="var(--sandstone-700)"
            strokeWidth="4"
            strokeLinecap="round"
          />
        ))}
        <path
          d="M156 160h288"
          stroke="var(--sandstone-700)"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path d="M150 186h300v22H150Z" fill="var(--sandstone-200)" />
        <path
          d="M170 208v132h22v-80a26 26 0 0 1 52 0v80h22v-80a26 26 0 0 1 52 0v80h22v-80a26 26 0 0 1 52 0v80h22V208Z"
          fill="var(--sandstone-400)"
        />
        <path d="M170 208v132h22v-80a26 26 0 0 1 14-23V208Z" fill="var(--sandstone-200)" />
        <path d="M410 208v132h20V208Z" fill="var(--sandstone-500)" />
        <path d="M170 232h260" stroke="var(--sandstone-700)" strokeWidth="2" opacity="0.4" />
        <g fill="var(--pine-500)">
          <ellipse cx="470" cy="378" rx="34" ry="12" />
          <ellipse cx="540" cy="384" rx="40" ry="14" />
          <ellipse cx="505" cy="370" rx="22" ry="9" fill="var(--pine-300)" />
        </g>
      </>
    ),
  },
  'puzzle-freiberg-schwibbogen': {
    width: 600,
    height: 400,
    draw: () => (
      <>
        <rect width="600" height="400" fill="var(--candle-200)" />
        <circle cx="300" cy="180" r="170" fill="#fff6d6" opacity="0.7" />
        <path d="M40 214a260 180 0 0 1 520 0h-30a230 152 0 0 0-460 0Z" fill="var(--night-800)" />
        <path
          d="M40 214a260 180 0 0 1 64-118l18 16a230 152 0 0 0-52 102Z"
          fill="var(--night-700)"
        />
        <Candle x={96} y={150} />
        <Candle x={180} y={86} />
        <Candle x={300} y={58} />
        <Candle x={420} y={86} />
        <Candle x={504} y={150} />
        <path d="M24 214h552v20H24Z" fill="var(--night-800)" />
        <path d="M24 380h552v20H24Z" fill="var(--night-800)" />
        <Miner x={70} base={380} />
        <g fill="var(--night-800)">
          <path d="M140 380v-48h44v48Z" />
          <path d="M134 334l28-26 28 26Z" />
          <rect x="152" y="346" width="12" height="16" fill="var(--candle-500)" />
        </g>
        <g stroke="var(--night-800)" strokeWidth="7" strokeLinecap="round">
          <path d="M278 290l44-44M322 290l-44-44" />
        </g>
        <path d="M268 250l16-8 8 16-16 8ZM316 242l16 8-8 16-16-8Z" fill="var(--night-800)" />
        <g stroke="var(--night-800)" strokeWidth="5" strokeLinecap="round">
          <path d="M262 380l22-58M338 380l-22-58M268 362h64M274 344h52M262 380l70-38M338 380l-70-38" />
        </g>
        <path d="M280 314h40v10h-40Z" fill="var(--night-800)" />
        <circle
          cx="300"
          cy="306"
          r="14"
          fill="var(--candle-200)"
          stroke="var(--night-800)"
          strokeWidth="5"
        />
        <circle cx="300" cy="306" r="3.5" fill="var(--night-800)" />
        <Miner x={530} base={380} />
        <g fill="var(--night-800)">
          <path d="M410 380v-56h40v56Z" />
          <path d="M422 324v-30h16v30Z" />
          <path d="M418 296l12-28 12 28Z" />
          <rect x="424" y="340" width="12" height="20" rx="6" fill="var(--candle-500)" />
        </g>
      </>
    ),
  },
  'puzzle-bautzen-osterei': {
    width: 400,
    height: 400,
    draw: (id) => (
      <>
        <rect width="400" height="400" fill="var(--sky-100)" />
        <ellipse cx="212" cy="378" rx="120" ry="14" fill="rgb(20 33 63 / 0.18)" />
        <defs>
          <clipPath id={id('puzzle-ei')}>
            <path d="M200 30c70 0 132 120 132 220 0 78-58 124-132 124S68 328 68 250C68 150 130 30 200 30Z" />
          </clipPath>
        </defs>
        <path
          d="M200 30c70 0 132 120 132 220 0 78-58 124-132 124S68 328 68 250C68 150 130 30 200 30Z"
          fill="#fbf6ec"
        />
        <g clipPath={`url(#${id('puzzle-ei')})`}>
          <path d="M60 200h340v26H60Z" fill="#c4352b" />
          <path d="M60 230h340v8H60Z" fill="var(--cobalt-600)" />
          <g stroke="#c4352b" strokeWidth="6" strokeLinecap="round">
            {[14, 30, 46, 62].map((angle) => (
              <path key={angle} d="M200 34l0 150" transform={`rotate(${angle} 200 34)`} />
            ))}
          </g>
          <g fill="var(--cobalt-600)">
            {[
              [226, 80],
              [252, 112],
              [232, 136],
              [270, 150],
              [212, 160],
              [250, 178],
              [292, 182],
            ].map(([cx, cy]) => (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="8" />
            ))}
          </g>
          <g>
            {[80, 116, 152, 188].map((x, i) => (
              <path
                key={x}
                d={`M${x - 16} 300l16-34 16 34Z`}
                fill={i % 2 === 0 ? '#c4352b' : 'var(--cobalt-600)'}
              />
            ))}
            {[98, 134, 170].map((x) => (
              <path key={x} d={`M${x - 10} 266l10 22 10-22Z`} fill="#c4352b" opacity="0.6" />
            ))}
          </g>
          <path d="M60 314h340v10H60Z" fill="var(--cobalt-600)" />
          <path
            d="M204 282c14-18 28-18 42 0s28 18 42 0 28-18 42 0"
            stroke="var(--cobalt-600)"
            strokeWidth="9"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M204 300c14 14 28 14 42 0s28-14 42 0 28 14 42 0"
            stroke="#c4352b"
            strokeWidth="6"
            fill="none"
            strokeLinecap="round"
          />
        </g>
        <path
          d="M200 30c70 0 132 120 132 220 0 78-58 124-132 124S68 328 68 250C68 150 130 30 200 30Z"
          fill="none"
          stroke="#14213f"
          strokeWidth="5"
        />
        <path
          d="M120 120c10-30 30-60 56-74"
          stroke="#ffffff"
          strokeWidth="8"
          fill="none"
          strokeLinecap="round"
          opacity="0.8"
        />
      </>
    ),
  },
};
