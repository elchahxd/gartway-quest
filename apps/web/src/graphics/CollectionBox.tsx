import { forwardRef } from 'react';

/**
 * Sammelkiste aus Papier, eigene Zeichnung: eine offene Kiste mit
 * Sandsteinfarben, Licht von links oben. Die Zahl steht immer daneben als Text.
 */
export const CollectionBox = forwardRef<SVGSVGElement, { size?: number }>(function CollectionBox(
  { size = 88 },
  ref,
) {
  return (
    <svg
      ref={ref}
      className="collection-box"
      width={size}
      height={size * 0.75}
      viewBox="0 0 120 90"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="64" cy="84" rx="50" ry="5" fill="#14213f" opacity="0.18" />
      {/* Rückwand und Innenraum */}
      <path
        d="M14 30 24 16h72l10 14Z"
        fill="#8d6a36"
        stroke="#14213f"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M24 16h72l10 14H14Z" fill="#6b4f27" opacity="0.5" />
      {/* Vorderseite */}
      <path
        d="M12 30h96l-6 50H18Z"
        fill="#d6b27a"
        stroke="#14213f"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M12 30h96l-2 14H14Z" fill="#f3e4c8" />
      <path d="M90 30h18l-6 50H86Z" fill="#b08752" />
      <path d="M30 56h44" stroke="#8d6a36" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M20 36c10-2 22-3 34-3"
        stroke="#fffaf0"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      {/* Klappe links wie aufgebogenes Papier */}
      <path
        d="M12 30 2 18l20-4 2 2Z"
        fill="#e6cfa3"
        stroke="#14213f"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
});
