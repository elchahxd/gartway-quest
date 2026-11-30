/**
 * Papierlandschaft am Fuß einfacher Seiten: Sandstein, Elbe und Tannengrün in
 * drei Ebenen, Licht von links oben, Schatten nach rechts unten. Rein
 * schmückend, damit Beitreten, Laden und Fehler in derselben Welt liegen wie
 * Karte und Spiele.
 */
export function PaperGround() {
  return (
    <svg
      className="paper-ground"
      viewBox="0 0 1200 200"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M0 62C320 34 700 88 1200 44V200H0Z"
        fill="rgb(var(--shadow-rgb) / .12)"
        transform="translate(6 8)"
      />
      <path d="M0 62C320 34 700 88 1200 44V200H0Z" fill="var(--land)" />
      <path
        d="M0 112C400 88 820 134 1200 100"
        fill="none"
        stroke="var(--river-edge)"
        strokeWidth="22"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M0 112C400 88 820 134 1200 100"
        fill="none"
        stroke="var(--river-bright)"
        strokeWidth="16"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M0 109C400 85 820 131 1200 97"
        fill="none"
        stroke="var(--river-gloss)"
        strokeWidth="4"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M0 158C460 136 820 174 1200 146V200H0Z"
        fill="rgb(var(--shadow-rgb) / .16)"
        transform="translate(6 7)"
      />
      <path d="M0 158C460 136 820 174 1200 146V200H0Z" fill="var(--forest)" />
    </svg>
  );
}
