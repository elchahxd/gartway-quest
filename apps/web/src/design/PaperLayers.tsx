import { useCallback, useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { useReducedMotion } from '../settings/settings.tsx';

interface Props {
  viewBox: string;
  /** Hintergrund: Himmel, ferne Hügel */
  back: ReactNode;
  /** Mittelgrund: Land, Felsen, Gebäude */
  middle: ReactNode;
  /** Vordergrund: Fluss, Brücke, Figuren */
  front: ReactNode;
  label: string;
  /** HTML über den Ebenen, etwa Ortsmarken */
  children?: ReactNode;
  className?: string;
  aspect?: string;
  style?: CSSProperties;
}

/**
 * Genau drei Tiefenebenen mit gemeinsamer Lichtrichtung (links oben).
 * Bei Zeigerbewegung verschieben sich Mittel- und Vordergrund leicht gegeneinander.
 * Bei reduzierter Bewegung bleibt alles ruhig.
 */
export function PaperLayers({
  viewBox,
  back,
  middle,
  front,
  label,
  children,
  className,
  aspect = 'xMidYMid meet',
  style,
}: Props) {
  const wrapper = useRef<HTMLDivElement>(null);
  const frame = useRef<number | null>(null);
  const reduced = useReducedMotion();

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (reduced || event.pointerType !== 'mouse') return;
      const element = wrapper.current;
      if (!element) return;
      const box = element.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width - 0.5) * 2;
      const y = ((event.clientY - box.top) / box.height - 0.5) * 2;
      if (frame.current) cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        element.style.setProperty('--pointer-x', x.toFixed(3));
        element.style.setProperty('--pointer-y', y.toFixed(3));
      });
    },
    [reduced],
  );

  const onPointerLeave = useCallback(() => {
    wrapper.current?.style.setProperty('--pointer-x', '0');
    wrapper.current?.style.setProperty('--pointer-y', '0');
  }, []);

  return (
    <div
      ref={wrapper}
      className={['paper-layers', reduced && 'paper-layers--calm', className]
        .filter(Boolean)
        .join(' ')}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      style={style}
    >
      <svg
        className="paper-layers__layer paper-layers__layer--back"
        viewBox={viewBox}
        preserveAspectRatio={aspect}
        role="img"
        aria-label={label}
      >
        {back}
      </svg>
      <svg
        className="paper-layers__layer paper-layers__layer--middle"
        viewBox={viewBox}
        preserveAspectRatio={aspect}
        aria-hidden="true"
        focusable="false"
      >
        {middle}
      </svg>
      <svg
        className="paper-layers__layer paper-layers__layer--front"
        viewBox={viewBox}
        preserveAspectRatio={aspect}
        aria-hidden="true"
        focusable="false"
      >
        {front}
      </svg>
      {children}
    </div>
  );
}

/** Gemeinsame SVG-Filter. Einmal im Dokument eingebunden. */
export function PaperFilters() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <filter id="paper-noise" x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="1.4"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="0 0 0 0 0.36  0 0 0 0 0.28  0 0 0 0 0.16  0 0 0 1.1 -0.5"
            result="fibres"
          />
          <feComposite in="fibres" in2="SourceGraphic" operator="in" result="mask" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="mask" />
          </feMerge>
        </filter>
      </defs>
    </svg>
  );
}
