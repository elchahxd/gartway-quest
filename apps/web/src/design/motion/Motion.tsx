import { AnimatePresence, LazyMotion, type FeatureBundle } from 'motion/react';
import * as m from 'motion/react-m';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion, useTempoFactor } from '../../settings/settings.tsx';

let loadedFeatures: FeatureBundle | undefined;

/**
 * Lädt die Merkmale für Bewegung erst, wenn eine Bewegung sie braucht. Bis dahin ist der
 * Wert leer. So lädt eine Ansicht ohne Bewegung (etwa ein Spiel) rund 20 KB weniger.
 */
function useMotionFeatures() {
  const [features, setFeatures] = useState(loadedFeatures);
  useEffect(() => {
    if (features) return;
    let active = true;
    void import('./features.ts').then((module) => {
      loadedFeatures = module.default;
      if (active) setFeatures(module.default);
    });
    return () => {
      active = false;
    };
  }, [features]);
  return features;
}

/** Höchstdauer jeder Bewegung in Sekunden. */
export const MAX_DURATION = 0.6;

export function duration(seconds: number, tempo: number) {
  return Math.min(MAX_DURATION, seconds * tempo);
}

/** Feder mit fester Dauer, damit sie nie länger als 600 ms läuft. */
export function spring(tempo = 1, bounce = 0.32) {
  return { type: 'spring' as const, duration: duration(0.5, tempo), bounce };
}

/** Einflug von unten mit leichter Drehung wie ein aufgelegtes Blatt. Ruhig: nur Einblenden. */
export function FlyIn({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const tempo = useTempoFactor();
  const features = useMotionFeatures();
  // Bis die Merkmale geladen sind, bleibt das Blatt verborgen und fliegt dann ein
  if (!features) {
    return (
      <div className={className} style={{ opacity: 0 }}>
        {children}
      </div>
    );
  }
  return (
    <LazyMotion features={features}>
      <m.div
        className={className}
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 28, rotate: -1.2 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={
          reduced ? { duration: 0.15 } : { ...spring(tempo), delay: Math.min(0.2, delay) }
        }
      >
        {children}
      </m.div>
    </LazyMotion>
  );
}

/** Federt beim Antippen leicht nach. Ruhig: keine Bewegung. */
export function Springy({ children, className }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  const tempo = useTempoFactor();
  const features = useMotionFeatures();
  if (!features || reduced) return <div className={className}>{children}</div>;
  return (
    <LazyMotion features={features}>
      <m.div className={className} whileTap={{ scale: 0.96 }} transition={spring(tempo, 0.5)}>
        {children}
      </m.div>
    </LazyMotion>
  );
}

interface FlightProps {
  /** Startrechteck des Items (etwa aus getBoundingClientRect) */
  from: DOMRect;
  /** Zielrechteck, meist die Sammelkiste */
  to: DOMRect;
  children: ReactNode;
  onDone: () => void;
}

/**
 * Das Item fliegt in einer Bahn in die Sammelkiste: erst hoch, dann im Bogen hinein.
 * Ruhig: Das Item blendet am Start aus und die Kiste bestätigt den Eingang.
 */
export function FlightIntoBox({ from, to, children, onDone }: FlightProps) {
  const reduced = useReducedMotion();
  const tempo = useTempoFactor();
  const scope = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const element = scope.current;
    if (!element || typeof element.animate !== 'function') {
      done.current();
      return;
    }
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const lift = Math.min(-80, dy - 120);
    const animation = reduced
      ? element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' })
      : element.animate(
          [
            {
              transform: 'translate(0px, 0px) scale(1) rotate(0deg)',
              opacity: 1,
              easing: 'ease-out',
            },
            {
              transform: `translate(${dx * 0.35}px, ${lift}px) scale(1.12) rotate(-10deg)`,
              opacity: 1,
              offset: 0.4,
              easing: 'ease-in',
            },
            { transform: `translate(${dx}px, ${dy}px) scale(0.3) rotate(8deg)`, opacity: 0.2 },
          ],
          { duration: duration(0.58, tempo) * 1000, fill: 'forwards' },
        );
    let active = true;
    animation.finished.then(
      () => active && done.current(),
      () => undefined,
    );
    return () => {
      active = false;
      animation.cancel();
    };
  }, [to, from, reduced, tempo]);

  return (
    <div
      ref={scope}
      className="flight-into-box"
      aria-hidden="true"
      style={{
        position: 'fixed',
        left: from.left,
        top: from.top,
        width: from.width,
        height: from.height,
        zIndex: 60,
        pointerEvents: 'none',
      }}
    >
      {children}
    </div>
  );
}

const SNIPPET_COLOURS = [
  'var(--cobalt-600)',
  'var(--candle-500)',
  'var(--elbe-500)',
  'var(--pine-500)',
  'var(--sandstone-400)',
  'var(--porcelain)',
];

/** Zufallsfreie Verteilung, damit jede Feier gleich aussieht und testbar bleibt. */
function snippetPaths(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 + (index % 3) * 0.21;
    const reach = 110 + ((index * 37) % 90);
    return {
      x: Math.cos(angle) * reach,
      y: Math.sin(angle) * reach * 0.75 + 40,
      rotate: ((index * 53) % 220) - 110,
      width: 8 + (index % 4) * 3,
      height: 12 + ((index * 7) % 4) * 3,
      colour: SNIPPET_COLOURS[index % SNIPPET_COLOURS.length],
      shape: index % 3 === 0 ? '50%' : '2px 4px 2px 3px',
    };
  });
}

/** Papierschnipsel statt Konfetti. Ruhig: keine Schnipsel. */
export function PaperSnippets({ active, count = 28 }: { active: boolean; count?: number }) {
  const reduced = useReducedMotion();
  const tempo = useTempoFactor();
  const paths = useMemo(() => snippetPaths(count), [count]);
  const features = useMotionFeatures();
  // Die Schnipsel starten erst mit geladenen Merkmalen, sonst blieben sie am Start stehen
  if (reduced || !features) return null;
  return (
    <LazyMotion features={features}>
      <AnimatePresence>
        {active && (
          <div className="paper-snippets" aria-hidden="true">
            {paths.map((path, index) => (
              <m.span
                key={index}
                className="paper-snippets__piece"
                style={{
                  width: path.width,
                  height: path.height,
                  background: path.colour,
                  borderRadius: path.shape,
                }}
                initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0.4 }}
                animate={{
                  x: path.x,
                  y: path.y,
                  rotate: path.rotate,
                  opacity: [1, 1, 0],
                  scale: 1,
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: duration(0.6, tempo), ease: [0.2, 0.7, 0.3, 1] }}
              />
            ))}
          </div>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}
