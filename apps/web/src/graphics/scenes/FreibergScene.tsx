import { House, Pine, Sky, Tower } from './parts.tsx';

/**
 * Szene „Freiberg“ in drei Ebenen, Raster 1200 × 260.
 * Hinten die Höhen des Erzgebirges, Mitte die Altstadt auf dem Hügel mit
 * Kirchturm, vorne ein Fördergerüst mit Seilscheibe, das Huthaus der
 * Bergleute und eine Halde.
 */
const FRAME_HEIGHT = 132;

function Headframe({ x, base }: { x: number; base: number }) {
  const top = base - FRAME_HEIGHT;
  return (
    <g>
      <path d={`M${x - 46} ${base}L${x - 12} ${top}h24L${x + 46} ${base}Z`} fill="none" />
      <g stroke="var(--night-700)" strokeWidth="7" strokeLinecap="round">
        <path d={`M${x - 46} ${base}L${x - 10} ${top + 6}`} />
        <path d={`M${x + 46} ${base}L${x + 10} ${top + 6}`} stroke="var(--night-800)" />
      </g>
      <g stroke="var(--night-500)" strokeWidth="3.5" strokeLinecap="round">
        {[0.2, 0.4, 0.6, 0.8].map((t) => {
          const y = base - FRAME_HEIGHT * t;
          const half = 46 - 36 * t;
          return <path key={t} d={`M${x - half} ${y}H${x + half}`} />;
        })}
        {[0.2, 0.4, 0.6].map((t) => {
          const y1 = base - FRAME_HEIGHT * t;
          const y2 = base - FRAME_HEIGHT * (t + 0.2);
          return (
            <path
              key={`d${t}`}
              d={`M${x - (46 - 36 * t)} ${y1}L${x + (46 - 36 * (t + 0.2))} ${y2}`}
            />
          );
        })}
      </g>
      <path d={`M${x - 22} ${top + 6}h44v10h-44Z`} fill="var(--night-700)" />
      <circle cx={x} cy={top - 6} r="24" fill="none" stroke="var(--night-800)" strokeWidth="6" />
      <circle cx={x} cy={top - 6} r="5" fill="var(--night-800)" />
      <path
        d={`M${x} ${top - 30}v48M${x - 24} ${top - 6}h48M${x - 17} ${top - 23}l34 34M${x + 17} ${top - 23}l-34 34`}
        stroke="var(--night-500)"
        strokeWidth="2.5"
      />
      <path
        d={`M${x - 20} ${top - 18}a24 24 0 0 1 14 -10`}
        stroke="var(--sky-100)"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );
}

export const FREIBERG_SCENE = {
  viewBox: '0 0 1200 260',
  back: (
    <>
      <Sky id="freiberg-sky" />
      <path
        d="M0 150c100-30 210-44 330-30 90 10 150-26 260-26s180 30 290 26 200-34 320-20v160H0Z"
        fill="var(--neighbor)"
      />
      <path
        d="M0 190c140-26 280-30 420-18s250 16 400-6 260-14 380 0v114H0Z"
        fill="var(--sky-500)"
        opacity="0.55"
      />
    </>
  ),
  middle: (
    <g transform="translate(0 30)">
      <path
        d="M330 260c30-60 90-92 200-98 120-6 200 10 300 40 70 22 120 40 160 58Z"
        fill="var(--pine-300)"
      />
      <House x={430} base={178} w={46} h={34} roof={26} />
      <House x={480} base={172} w={40} h={36} roof={24} roofColor="#8d4433" />
      <House x={526} base={168} w={54} h={40} roof={30} windows={3} />
      <Tower
        x={590}
        base={166}
        w={34}
        h={70}
        cap={52}
        capColor="var(--cobalt-700)"
        capShade="var(--cobalt-900)"
      />
      <House x={632} base={170} w={44} h={36} roof={26} roofColor="#8d4433" />
      <House x={680} base={176} w={50} h={34} roof={28} windows={3} />
      <House x={734} base={184} w={40} h={30} roof={22} />
      <Tower x={782} base={190} w={26} h={52} cap={40} />
      <Pine x={300} y={250} s={0.8} />
      <Pine x={880} y={240} s={0.7} />
    </g>
  ),
  front: (
    <>
      <path d="M0 260c40-30 90-48 170-52 60-3 110 10 150 30 20 10 30 16 34 22Z" fill="#9c8f7b" />
      <path d="M0 260c40-30 90-48 170-52-50 16-90 34-110 52Z" fill="#b9ad98" />
      <Headframe x={196} base={232} />
      <g>
        <rect x="900" y="186" width="120" height="74" fill="var(--porcelain)" />
        <rect x="984" y="186" width="36" height="74" fill="var(--sky-300)" />
        <path d="M890 188L960 140l70 48Z" fill="#7d3726" />
        <path d="M960 140l70 48h-70Z" fill="#5e2a1d" />
        <rect x="944" y="122" width="14" height="24" fill="var(--porcelain)" />
        <path d="M940 124l11-12 11 12Z" fill="var(--pine-700)" />
        <rect
          x="914"
          y="206"
          width="16"
          height="20"
          rx="2"
          fill="var(--cobalt-700)"
          opacity="0.8"
        />
        <rect x="944" y="222" width="22" height="38" rx="10" fill="#6b4a2e" />
        <rect
          x="984"
          y="206"
          width="16"
          height="20"
          rx="2"
          fill="var(--cobalt-700)"
          opacity="0.8"
        />
      </g>
      <Pine x={1080} y={262} s={1.5} />
      <Pine x={1160} y={262} s={1.2} />
      <Pine x={340} y={262} s={1.1} />
    </>
  ),
};
