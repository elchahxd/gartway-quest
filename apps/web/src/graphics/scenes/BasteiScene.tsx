import { Pine } from './parts.tsx';

/**
 * Szene „Bastei“ in drei Ebenen, Raster 1200 × 300.
 * Hinten Dunst, ferne Felsen und die Elbe tief unten, Mitte Felsnadeln aus
 * geschichtetem Sandstein, vorne die steinerne Bogenbrücke und Kiefern.
 */
interface Block {
  w: number;
  h: number;
  dx?: number;
}

/** Felsnadel aus gestapelten Blöcken mit runden Kanten, von unten nach oben. */
function RockSpire({
  x,
  base,
  blocks,
  light = 'var(--sandstone-200)',
  mid = 'var(--sandstone-400)',
  dark = 'var(--sandstone-500)',
}: {
  x: number;
  base: number;
  blocks: Block[];
  light?: string;
  mid?: string;
  dark?: string;
}) {
  let y = base;
  return (
    <g>
      {blocks.map((block, i) => {
        y -= block.h;
        const left = x + (block.dx ?? 0) - block.w / 2;
        const r = Math.min(9, block.h / 5);
        return (
          <g key={i}>
            <rect x={left} y={y} width={block.w} height={block.h + 4} rx={r} fill={mid} />
            <rect x={left} y={y} width={block.w * 0.46} height={block.h + 4} rx={r} fill={light} />
            <rect
              x={left + block.w * 0.72}
              y={y + 3}
              width={block.w * 0.28}
              height={block.h}
              rx={r * 0.8}
              fill={dark}
            />
            <path
              d={`M${left + block.w * 0.3} ${y + 6}v${block.h - 10}`}
              stroke="var(--sandstone-700)"
              strokeWidth="2"
              opacity="0.3"
              strokeLinecap="round"
            />
            <path
              d={`M${left + 4} ${y + block.h}h${block.w - 8}`}
              stroke="var(--sandstone-700)"
              strokeWidth="2.5"
              opacity="0.45"
              strokeLinecap="round"
            />
          </g>
        );
      })}
    </g>
  );
}

export const BASTEI_SCENE = {
  viewBox: '0 0 1200 260',
  label:
    'Gezeichnete Szene der Bastei: Felsnadeln aus geschichtetem Sandstein, dazwischen eine steinerne Bogenbrücke, vorne Kiefern, tief unten die Elbe.',
  back: (
    <>
      <defs>
        <linearGradient id="bastei-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky-top)" />
          <stop offset="1" stopColor="var(--sky-bottom)" />
        </linearGradient>
      </defs>
      <rect width="1200" height="260" fill="url(#bastei-sky)" />
      <path
        d="M0 180c90-20 170-26 260-20 70 6 110-22 190-22 90 0 120 26 210 26s140-30 240-30 160 26 300 22v104H0Z"
        fill="var(--neighbor)"
      />
      <g fill="var(--sky-500)" opacity="0.75">
        <rect x="470" y="96" width="44" height="160" rx="8" />
        <rect x="560" y="120" width="40" height="140" rx="8" />
        <rect x="640" y="104" width="52" height="160" rx="8" />
        <rect x="1000" y="90" width="56" height="170" rx="8" />
      </g>
      <path d="M0 248c240-12 520-14 760-6s320 4 440-4v22H0Z" fill="var(--river)" opacity="0.85" />
      <path
        d="M440 246c120-6 240-7 340-4"
        stroke="var(--river-gloss)"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  middle: (
    <>
      <RockSpire
        x={70}
        base={260}
        blocks={[
          { w: 120, h: 64 },
          { w: 104, h: 52, dx: 4 },
          { w: 86, h: 44, dx: -2 },
          { w: 60, h: 34, dx: 6 },
        ]}
      />
      <RockSpire
        x={210}
        base={260}
        blocks={[
          { w: 120, h: 70 },
          { w: 104, h: 56, dx: -6 },
          { w: 90, h: 48 },
          { w: 70, h: 40, dx: 4 },
        ]}
      />
      <RockSpire
        x={360}
        base={260}
        blocks={[
          { w: 110, h: 66 },
          { w: 96, h: 58, dx: 6 },
          { w: 84, h: 52 },
          { w: 66, h: 40, dx: -4 },
        ]}
      />
      <RockSpire
        x={820}
        base={260}
        blocks={[
          { w: 116, h: 68 },
          { w: 100, h: 58, dx: -4 },
          { w: 86, h: 50, dx: 2 },
          { w: 64, h: 40 },
        ]}
      />
      <RockSpire
        x={960}
        base={260}
        blocks={[
          { w: 130, h: 72 },
          { w: 112, h: 58, dx: 6 },
          { w: 92, h: 50, dx: -4 },
          { w: 64, h: 36 },
        ]}
      />
      <RockSpire
        x={1110}
        base={260}
        blocks={[
          { w: 130, h: 70 },
          { w: 108, h: 56, dx: -6 },
          { w: 82, h: 44, dx: 4 },
        ]}
      />
      <Pine x={360} y={46} s={0.85} />
      <Pine x={966} y={54} s={0.9} />
      <Pine x={1110} y={92} s={0.75} />
      <Pine x={70} y={68} s={0.7} />
    </>
  ),
  front: (
    <>
      <path d="M412 92h376v18H412Z" fill="var(--sandstone-200)" />
      <path d="M412 92h376" stroke="var(--porcelain)" strokeWidth="3" />
      <path d="M412 86h376v-6H412Z" fill="var(--sandstone-500)" />
      {Array.from({ length: 14 }, (_, i) => (
        <path
          key={i}
          d={`M${422 + i * 27.5} 80v-10`}
          stroke="var(--sandstone-700)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      ))}
      <path
        d="M432 110v150h18v-96a22 22 0 0 1 44 0v96h16v-96a22 22 0 0 1 44 0v96h16v-96a22 22 0 0 1 44 0v96h16v-96a22 22 0 0 1 44 0v96h16v-96a22 22 0 0 1 44 0v96h18V110Z"
        fill="var(--sandstone-400)"
      />
      <path d="M432 110v150h18v-96a22 22 0 0 1 12-19.6V110Z" fill="var(--sandstone-200)" />
      <path d="M750 110v150h18V110Z" fill="var(--sandstone-500)" />
      <path d="M432 134h336" stroke="var(--sandstone-700)" strokeWidth="2" opacity="0.4" />
      <Pine x={40} y={262} s={1.5} />
      <Pine x={1160} y={262} s={1.6} />
      <Pine x={290} y={262} s={1} />
    </>
  ),
};
