/**
 * Symbolsatz im Papierstil: runde Enden, 2,25er Strich, Licht von links oben.
 * Symbole sind immer schmückend und tragen nie allein eine Information. Sie wachsen
 * mit der eingestellten Schriftgröße, damit sie neben großem Text nicht verschwinden.
 */
const ICON_PATHS = {
  settings:
    'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8 3.5-2.1.9a6 6 0 0 1-.6 1.5l.8 2.1-1.9 1.9-2.1-.8a6 6 0 0 1-1.5.6L12 20.4h-.1l-.9-2.1a6 6 0 0 1-1.5-.6l-2.1.8-1.9-1.9.8-2.1a6 6 0 0 1-.6-1.5L3.6 12v-.1l2.1-.9a6 6 0 0 1 .6-1.5l-.8-2.1 1.9-1.9 2.1.8a6 6 0 0 1 1.5-.6L12 3.6h.1l.9 2.1a6 6 0 0 1 1.5.6l2.1-.8 1.9 1.9-.8 2.1a6 6 0 0 1 .6 1.5Z',
  map: 'M3.5 6.5 9 4l6 2.5 5.5-2.5v13.5L15 20l-6-2.5-5.5 2.5ZM9 4v13.5M15 6.5V20',
  back: 'M14.5 5.5 8 12l6.5 6.5',
  forward: 'M9.5 5.5 16 12l-6.5 6.5',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.5 10 17l9-10',
  box: 'M3.5 9h17v10.5h-17ZM2.5 5.5h19V9h-19ZM9.5 12.5h5',
  hint: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3Z',
  problem: 'M12 3.5 21.5 20h-19ZM12 10v4.5M12 17.2v.1',
  teacher: 'M4 19.5V8l8-4 8 4v11.5M8 19.5v-6h8v6M2.5 19.5h19',
  gallery: 'M3.5 4.5h17v15h-17ZM3.5 15.5l5-5 4 4 3-3 5 5M15.5 9a1 1 0 1 0 0-.1',
  info: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM12 11v5.5M12 7.6v.1',
  speaker: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4ZM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
  list: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.1M4.5 12h.1M4.5 17.5h.1',
  offline:
    'M3 3l18 18M8.5 8.6A6 6 0 0 0 6.6 18H17M20.5 15.7A4 4 0 0 0 17 10.5h-.4A6 6 0 0 0 11 6.1',
  cloud: 'M6.6 18a4.5 4.5 0 0 1-.3-9A6 6 0 0 1 17.6 10a4 4 0 0 1-.6 8Z',
  sync: 'M19.5 8.5A8 8 0 0 0 5.2 7M4.5 15.5A8 8 0 0 0 18.8 17M19.5 4v4.5H15M4.5 20v-4.5H9',
  handOver: 'M4 8.5h13.5L14 5M20 15.5H6.5L10 19',
  lock: 'M6.5 11h11v9h-11ZM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  pause: 'M8.5 5.5v13M15.5 5.5v13',
  play: 'M7.5 5v14l11-7Z',
  star: 'M12 3.5l2.4 5.6 6 .5-4.6 4 1.4 5.9L12 16.4l-5.2 3.1 1.4-5.9-4.6-4 6-.5Z',
  qr: 'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h2.5v2.5H14ZM17.5 17.5H20V20h-2.5ZM14 19.5h.1M19.5 14h.1',
  print: 'M7 9V3.5h10V9M7 17H4.5V9h15v8H17M7 14h10v6.5H7Z',
  shuffle:
    'M3.5 7.5H7c5 0 5 9 10 9h3.5M3.5 16.5H7c1.8 0 2.9-1.2 3.8-2.8M13.2 10.3C14.1 8.7 15.2 7.5 17 7.5h3.5M18 5l2.5 2.5L18 10M18 14l2.5 2.5L18 19',
  send: 'M3.5 11.2 20.5 4l-6.2 16.5-3.3-7.2ZM11 13.3 20.5 4',
  trash: 'M4.5 6.5h15M9.5 6.5V4h5v2.5M6.5 6.5l1 13.5h9l1-13.5',
  arrowUp: 'M12 19V5.5M6 11.5l6-6 6 6',
  arrowDown: 'M12 5v13.5M6 12.5l6 6 6-6',
  download: 'M12 3.5V15M6.5 9.5 12 15l5.5-5.5M4.5 19.5h15',
} as const;

export type IconName = keyof typeof ICON_PATHS;

export function Icon({
  name,
  size = 24,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      style={{ width: `calc(${size}px * var(--font-scale, 1))`, height: 'auto', flexShrink: 0 }}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
