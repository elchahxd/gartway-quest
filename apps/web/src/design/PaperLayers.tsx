import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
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
  /**
   * Für Kopfbilder: Sie sind unten verankert, schneiden auf breiten Flächen aber
   * unten statt oben ab, sobald sonst Turmspitzen oder Fördergerüst aus Mittel-
   * und Vordergrund fehlen würden.
   */
  keepTop?: boolean;
  style?: CSSProperties;
}

/** Luft über der höchsten Spitze, in Einheiten der viewBox */
const TOP_MARGIN = 8;

/** Oberkante der Zeichnung in Mittel- und Vordergrund, in Einheiten der viewBox */
function contentTop(groups: Array<SVGGElement | null>) {
  let top: number | undefined;
  for (const group of groups) {
    if (!group?.hasChildNodes()) continue;
    try {
      const box = group.getBBox();
      if (box.height > 0) top = Math.min(top ?? box.y, box.y);
    } catch {
      // Nicht dargestellt, etwa in einem verborgenen Bereich: dann gilt die Verankerung unten
    }
  }
  return top;
}

/**
 * Sichtbarer Ausschnitt wie bei „slice“: Die Fläche ist immer gefüllt und
 * waagrecht mittig. Senkrecht unten verankert, aber nie über der Oberkante der
 * Zeichnung abgeschnitten.
 */
export function visibleWindow(
  viewBox: string,
  width: number,
  height: number,
  top: number | undefined,
) {
  const [minX = 0, minY = 0, boxWidth = 1, boxHeight = 1] = viewBox
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const scale = Math.max(width / boxWidth, height / boxHeight);
  const w = width / scale;
  const h = height / scale;
  let y = minY + boxHeight - h;
  if (top !== undefined) y = Math.min(y, Math.max(minY, top - TOP_MARGIN));
  const x = minX + (boxWidth - w) / 2;
  const round = (value: number) => Math.round(value * 100) / 100;
  return `${round(x)} ${round(y)} ${round(w)} ${round(h)}`;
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
  keepTop = false,
  style,
}: Props) {
  const wrapper = useRef<HTMLDivElement>(null);
  const middleGroup = useRef<SVGGElement>(null);
  const frontGroup = useRef<SVGGElement>(null);
  const frame = useRef<number | null>(null);
  const reduced = useReducedMotion();
  const [view, setView] = useState(viewBox);

  // Vor dem ersten Zeichnen und bei jeder Größenänderung den Ausschnitt setzen
  useLayoutEffect(() => {
    const element = wrapper.current;
    if (!keepTop || !element) {
      setView(viewBox);
      return;
    }
    const update = () => {
      const { clientWidth, clientHeight } = element;
      if (clientWidth === 0 || clientHeight === 0) return;
      const top = contentTop([middleGroup.current, frontGroup.current]);
      setView(visibleWindow(viewBox, clientWidth, clientHeight, top));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [keepTop, viewBox, middle, front]);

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
        viewBox={view}
        preserveAspectRatio={aspect}
        role="img"
        aria-label={label}
      >
        {back}
      </svg>
      <svg
        className="paper-layers__layer paper-layers__layer--middle"
        viewBox={view}
        preserveAspectRatio={aspect}
        aria-hidden="true"
        focusable="false"
      >
        <g ref={middleGroup}>{middle}</g>
      </svg>
      <svg
        className="paper-layers__layer paper-layers__layer--front"
        viewBox={view}
        preserveAspectRatio={aspect}
        aria-hidden="true"
        focusable="false"
      >
        <g ref={frontGroup}>{front}</g>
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
