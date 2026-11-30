import { House, River, Sky, Tower, Tree } from './parts.tsx';

/**
 * Szene „Bautzen“ in drei Ebenen, Raster 1200 × 260.
 * Hinten die Hügel der Oberlausitz, Mitte die Altstadt auf dem Felsen über
 * dem Tal mit Stadtmauer, Domturm, dem schiefen Reichenturm und dem runden
 * Wasserturm, vorne die Spree mit Ufer und Bäumen.
 */
export const BAUTZEN_SCENE = {
  viewBox: '0 0 1200 260',
  back: (
    <>
      <Sky id="bautzen-sky" />
      <path
        d="M0 160c120-24 240-30 360-18s200-22 320-22 200 26 300 22 160-18 220-12v130H0Z"
        fill="var(--neighbor)"
      />
    </>
  ),
  middle: (
    <g transform="translate(0 38)">
      <path
        d="M120 260c20-70 80-110 180-118 140-10 360-8 520 0 130 6 220 40 280 118Z"
        fill="#c9b08a"
      />
      <path d="M120 260c20-70 80-110 180-118-70 26-120 70-140 118Z" fill="#e2cfab" />
      <path d="M980 160c70 12 110 46 120 100h-40c-10-46-40-80-80-100Z" fill="#a98f68" />
      <path d="M230 168h760v14H230Z" fill="#b39b77" />
      {Array.from({ length: 28 }, (_, i) => (
        <rect key={i} x={234 + i * 27} y="160" width="14" height="10" fill="#b39b77" />
      ))}
      <House x={260} base={160} w={50} h={36} roof={26} />
      <House x={316} base={160} w={44} h={40} roof={24} roofColor="#8d4433" />
      <Tower
        x={372}
        base={160}
        w={40}
        h={96}
        cap={56}
        capColor="var(--cobalt-700)"
        capShade="var(--cobalt-900)"
      />
      <House x={420} base={160} w={56} h={38} roof={30} windows={3} />
      <House x={482} base={160} w={46} h={34} roof={26} roofColor="#8d4433" />
      <Tower
        x={548}
        base={160}
        w={36}
        h={84}
        cap={34}
        capColor="#a5503a"
        capShade="#7d3726"
        tilt={4}
      />
      <House x={600} base={160} w={50} h={38} roof={28} />
      <House x={656} base={160} w={44} h={34} roof={24} roofColor="#8d4433" />
      <g>
        <rect x="730" y="76" width="56" height="84" fill="var(--sandstone-200)" />
        <rect x="764" y="76" width="22" height="84" fill="var(--sandstone-400)" />
        <path d="M724 78c0-26 30-40 34-56 4 16 34 30 34 56Z" fill="var(--pine-500)" />
        <path d="M758 22c4 16 34 30 34 56h-34Z" fill="var(--pine-700)" />
        <rect x="752" y="96" width="10" height="14" rx="5" fill="var(--night-700)" />
        <rect x="752" y="124" width="10" height="14" rx="5" fill="var(--night-700)" />
      </g>
      <House x={800} base={160} w={52} h={36} roof={28} windows={3} />
      <House x={858} base={160} w={44} h={32} roof={24} roofColor="#8d4433" />
      <Tower x={912} base={160} w={28} h={58} cap={42} />
    </g>
  ),
  front: (
    <>
      <River
        d="M0 236c200-18 420-22 640-14s380 8 560-4v42H0Z"
        gloss="M300 236c120-6 260-7 380-3M800 238c90-3 180-5 260-8"
      />
      <path d="M0 226c120-10 230-8 320 2-90 4-200 8-320 14Z" fill="var(--pine-300)" />
      <Tree x={60} y={232} s={1.3} />
      <Tree x={130} y={238} s={1} />
      <Tree x={1100} y={240} s={1.4} />
      <Tree x={1170} y={236} s={1.1} />
      <path d="M1000 260c40-20 120-30 200-30v30Z" fill="var(--forest)" />
    </>
  ),
};
