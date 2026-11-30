import { House, River, Sky } from './parts.tsx';

/**
 * Szene „Albrechtsburg Meißen“ in drei Ebenen, Raster 1200 × 260.
 * Hinten ferne Hügel, Mitte der Burgberg mit der Albrechtsburg,
 * ihrem Treppenturm und dem Dom mit zwei spitzen Türmen, vorne die Elbe als
 * hellstes Band mit Uferwiese.
 */
function Spire({
  x,
  base,
  w,
  h,
  cap,
}: {
  x: number;
  base: number;
  w: number;
  h: number;
  cap: number;
}) {
  const top = base - h;
  const mid = x + w / 2;
  return (
    <g>
      <rect x={x} y={top} width={w} height={h} fill="var(--sandstone-200)" />
      <rect x={x + w * 0.62} y={top} width={w * 0.38} height={h} fill="var(--sandstone-400)" />
      <path
        d={`M${x - 3} ${top}L${mid} ${top - cap}L${x + w + 3} ${top}Z`}
        fill="var(--night-500)"
      />
      <path d={`M${mid} ${top - cap}L${x + w + 3} ${top}H${mid}Z`} fill="var(--night-700)" />
      <rect x={mid - 3.5} y={top + 14} width="7" height="14" rx="3.5" fill="var(--night-700)" />
    </g>
  );
}

export const MEISSEN_SCENE = {
  viewBox: '0 0 1200 260',
  back: (
    <>
      <Sky id="meissen-sky" />
      <path
        d="M0 170c120-30 260-40 400-26s220-20 340-20 220 30 320 26 110-8 140-6v116H0Z"
        fill="var(--neighbor)"
      />
    </>
  ),
  middle: (
    <g transform="translate(0 40)">
      <path
        d="M240 260c30-60 100-110 230-128 120-16 250-10 330 20 70 26 120 66 150 108Z"
        fill="var(--pine-300)"
      />
      <path d="M240 260c30-60 100-110 230-128-90 30-150 74-180 128Z" fill="#a9cdb4" />
      <path d="M400 150h360v18H400Z" fill="#c9b08a" />
      <g>
        <rect x="420" y="96" width="210" height="58" fill="var(--porcelain)" />
        <rect x="560" y="96" width="70" height="58" fill="var(--sky-300)" />
        <path d="M412 98l40-46h150l36 46Z" fill="#8a5a3c" />
        <path d="M602 52l36 46h-60Z" fill="#6b4630" />
        <path d="M452 52h150l-12-10H464Z" fill="#a8704c" />
        {[440, 470, 500, 530, 580, 610].map((x) => (
          <rect
            key={x}
            x={x}
            y="110"
            width="10"
            height="16"
            rx="5"
            fill="var(--cobalt-700)"
            opacity="0.75"
          />
        ))}
        {[466, 506, 546].map((x) => (
          <path key={x} d={`M${x} 72l9-14 9 14Z`} fill="var(--porcelain)" />
        ))}
        <rect x="520" y="104" width="28" height="50" fill="var(--sandstone-200)" />
        <rect x="537" y="104" width="11" height="50" fill="var(--sandstone-400)" />
        <path d="M516 106l18-22 18 22Z" fill="var(--night-500)" />
        <path d="M534 84l18 22h-18Z" fill="var(--night-700)" />
        <path
          d="M524 150l10-36 10 36"
          stroke="var(--sandstone-700)"
          strokeWidth="2.5"
          fill="none"
          opacity="0.6"
        />
      </g>
      <Spire x={652} base={150} w={26} h={64} cap={66} />
      <Spire x={690} base={150} w={26} h={64} cap={66} />
      <path d="M640 150V118h88v32Z" fill="var(--sandstone-200)" />
      <path d="M700 150V118h28v32Z" fill="var(--sandstone-400)" />
      <House x={330} base={196} w={44} h={30} roof={22} />
      <House x={780} base={196} w={46} h={30} roof={24} roofColor="#8d4433" />
      <House x={830} base={206} w={40} h={28} roof={20} />
    </g>
  ),
  front: (
    <>
      <River
        d="M0 222c220-20 470-24 700-14s360 8 500-2v54H0Z"
        gloss="M160 224c160-10 340-12 500-6M760 226c120-4 240-5 360-10"
      />
      <path d="M0 250c200-10 420-12 640-6s400 4 560 0v16H0Z" fill="var(--pine-300)" />
      <path d="M0 250c200-10 420-12 640-6-200 2-420 6-640 12Z" fill="#a9cdb4" />
    </>
  ),
};
