import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';
import { Link, useViewTransitionState } from 'react-router';
import { MAP } from '../../map/saxony-map.ts';
import { PaperLayers } from '../../design/PaperLayers.tsx';
import { Icon, type IconName } from '../../design/Icon.tsx';
import { LandmarkFigure, type Landmark } from '../../graphics/Landmarks.tsx';
import { useReducedMotion, useSettings } from '../../settings/settings.tsx';
import { pathStretch } from '../../map/stretch.ts';
import { computeProjection } from '../../map/stage.ts';
import { placeCityLabel, type CitySide } from '../../map/layout.ts';
import { NumberedMarkers } from './NumberedMarkers.tsx';

const ELBE_STRETCH = pathStretch(MAP.elbe, MAP.places.meissen, MAP.places.bastei);

export type PlaceState = 'open' | 'started' | 'completed';

/** Lage des Ortsschilds zur Figur, damit sich nahe Orte nicht überdecken. */
export type SignPosition = 'below' | 'above' | 'left' | 'right';

export interface MapPlace {
  id: string;
  name: string;
  region: string;
  /** Gestaltete Figur. Orte ohne Figur bekommen eine nummerierte Marke. */
  landmark?: Landmark;
  /** Nummer auf Karte, Legende und Liste, nur ohne gestaltete Figuren */
  number?: number;
  state: PlaceState;
  /** Erledigte Spiele, etwa „2 von 5“, solange der Ort begonnen ist */
  progress?: string;
  to: string;
  /** Position aus der Kartenaufbereitung */
  point: readonly [number, number];
  finale?: boolean;
  sign?: SignPosition;
  signCompact?: SignPosition;
}

export const STATE: Record<PlaceState, { text: string; icon: IconName }> = {
  open: { text: 'offen', icon: 'forward' },
  started: { text: 'begonnen', icon: 'star' },
  completed: { text: 'abgeschlossen', icon: 'check' },
};

function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

const overlaps = (a: Box, b: Box) =>
  a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;

/** Anteil der Fläche von `b`, den `a` überdeckt */
const covered = (a: Box, b: Box) => {
  const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  const area = (b.right - b.left) * (b.bottom - b.top);
  return width > 0 && height > 0 && area > 0 ? (width * height) / area : 0;
};

/**
 * Liegen die Schilder der Figuren frei? Jedes Schild liegt ganz auf der Bühne,
 * neben der Lesefläche und dem Hinweis auf die Liste, berührt kein anderes
 * Schild und verdeckt höchstens den Rand der Figur eines anderen Ortes. Die
 * Fläche einer Figur ist ein Quadrat, die Zeichnung darin füllt es nicht ganz.
 */
export function signsFit(
  list: HTMLElement,
  stage: HTMLElement,
  ...free: Array<HTMLElement | null | undefined>
) {
  const bounds = stage.getBoundingClientRect();
  const boxes = (selector: string) =>
    Array.from(list.querySelectorAll(selector), (element) => element.getBoundingClientRect());
  const signs = boxes('.place-marker__sign');
  const figures = boxes('.place-marker__figure');
  const blocked = free.flatMap((element) => (element ? [element.getBoundingClientRect()] : []));
  return signs.every(
    (sign, index) =>
      sign.left >= bounds.left &&
      sign.right <= bounds.right &&
      sign.top >= bounds.top &&
      sign.bottom <= bounds.bottom &&
      !blocked.some((area) => overlaps(sign, area)) &&
      !signs.some((other, at) => at !== index && overlaps(sign, other)) &&
      !figures.some((figure, at) => at !== index && covered(sign, figure) > 0.1),
  );
}

export function MapStage({
  places,
  reservedLeft,
  numbered = false,
  panel,
  onCrowded,
}: {
  places: MapPlace[];
  reservedLeft: number;
  /** Nummerierte Marken mit Layout statt gestalteter Figuren */
  numbered?: boolean;
  /** Lesefläche, die auf der Karte frei bleibt */
  panel?: RefObject<HTMLElement | null>;
  /** Meldet, ob die Karte statt der Figuren nummerierte Marken zeigt, weil die Schilder keinen Platz haben */
  onCrowded?: (crowded: boolean) => void;
}) {
  const [stage, { width, height }] = useElementSize<HTMLDivElement>();
  const reduced = useReducedMotion();
  const fontScale = useSettings().settings.fontScalePercent;
  const largeText = fontScale >= 150;
  const list = useRef<HTMLUListElement>(null);
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    let active = true;
    void document.fonts?.ready.then(() => active && setFontsReady(true));
    return () => {
      active = false;
    };
  }, []);
  // Passen die Schilder nicht, etwa bei großer Schrift auf schmalen Geräten, zeigt
  // die Karte nummerierte Marken mit Legende. Geprüft wird für genau diese Größe,
  // Schrift und diesen Stand, nach jeder Änderung erneut mit den Figuren.
  const layoutKey = [
    width,
    height,
    reservedLeft,
    fontScale,
    fontsReady,
    ...places.map((place) => `${place.id}:${place.state}:${place.progress ?? ''}`),
  ].join('|');
  const [crowdedFor, setCrowdedFor] = useState<string>();
  const crowded = !numbered && crowdedFor === layoutKey;
  const showNumbers = numbered || crowded;
  const clipId = useId().replace(/:/g, '');
  const [gloss, setGloss] = useState(false);
  useEffect(() => {
    if (reduced) return;
    const timer = window.setTimeout(() => setGloss(true), 250);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  const projection = width > 0 ? computeProjection(width, height, reservedLeft) : null;
  const compact = !projection || projection.scale < 0.55 || largeText;
  const figureSize = compact ? 40 : projection.scale > 0.8 ? 80 : 68;

  // Vor dem Zeichnen messen, damit kein Bild mit überdeckten Schildern erscheint
  const hint = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (showNumbers || !list.current || !stage.current) return;
    if (!signsFit(list.current, stage.current, panel?.current, hint.current)) {
      setCrowdedFor(layoutKey);
    }
  }, [layoutKey, showNumbers, panel, stage]);
  useLayoutEffect(() => onCrowded?.(crowded), [crowded, onCrowded]);

  // Der Name Dresdens steht auf der ersten Seite seines Punkts, die keine Figur und kein Schild verdeckt
  const city = useRef<HTMLSpanElement>(null);
  const [citySide, setCitySide] = useState<CitySide>('left');
  const cityGap = projection ? Math.round(4 + 8 * projection.scale) : 8;
  useLayoutEffect(() => {
    const label = city.current;
    const area = stage.current;
    if (showNumbers || !label || !list.current || !area) return;
    const origin = area.getBoundingClientRect();
    const boxes = (selector: string) =>
      Array.from(list.current!.querySelectorAll(selector), (element) => {
        const box = element.getBoundingClientRect();
        return {
          x: box.left - origin.left,
          y: box.top - origin.top,
          width: box.width,
          height: box.height,
        };
      });
    setCitySide(
      placeCityLabel(
        { x: parseFloat(label.style.left), y: parseFloat(label.style.top) },
        { width: label.offsetWidth, height: label.offsetHeight },
        parseFloat(label.style.getPropertyValue('--city-gap')),
        { width: area.clientWidth, height: area.clientHeight },
        { signs: boxes('.place-marker__sign'), figures: boxes('.place-marker__figure') },
      ),
    );
  }, [layoutKey, showNumbers, stage]);

  return (
    <div ref={stage} className="map-stage">
      {projection && (
        <PaperLayers
          className="map-stage__layers"
          viewBox={projection.viewBox}
          label={
            showNumbers
              ? `Karte von Sachsen aus Papier mit der Elbe und ${places.length} nummerierten Orten. Die Legende unter der Karte nennt sie mit Namen.`
              : 'Karte von Sachsen aus Papier. Die Elbe fließt von der Bastei im Südosten über Dresden nach Meißen. Freiberg liegt südwestlich von Dresden, Bautzen im Osten.'
          }
          back={
            <>
              <defs>
                <linearGradient id={`${clipId}-sky`} x1="0" y1="0" x2="0.3" y2="1">
                  <stop offset="0" stopColor="var(--sky-top)" />
                  <stop offset="1" stopColor="var(--sky-bottom)" />
                </linearGradient>
              </defs>
              <rect x="-3000" y="-3000" width="7000" height="7000" fill={`url(#${clipId}-sky)`} />
              <g
                fill="var(--neighbor)"
                stroke="var(--neighbor-edge)"
                strokeWidth="2.5"
                strokeLinejoin="round"
              >
                {MAP.neighbours.map((neighbour) => (
                  <path key={neighbour.name} d={neighbour.d} />
                ))}
              </g>
              <path
                d={MAP.elbe}
                fill="none"
                stroke="var(--river)"
                strokeOpacity="0.28"
                strokeWidth="6"
                strokeLinecap="round"
              />
            </>
          }
          middle={
            <>
              <defs>
                <clipPath id={`${clipId}-saxony`}>
                  <path d={MAP.saxony} />
                </clipPath>
              </defs>
              <path d={MAP.saxony} fill="var(--land-deep)" transform="translate(5 8)" />
              <path
                d={MAP.saxony}
                fill="var(--land)"
                stroke="var(--land-edge)"
                strokeWidth="2"
                filter="url(#paper-noise)"
              />
              <g clipPath={`url(#${clipId}-saxony)`}>
                <path
                  d={MAP.saxony}
                  fill="none"
                  stroke="rgb(255 255 255 / .55)"
                  strokeWidth="5"
                  transform="translate(-2 -2)"
                />
                {MAP.highlands.map((highland, index) =>
                  highland.kind === 'forest' ? (
                    <Forest key={index} x={highland.point[0]} y={highland.point[1]} />
                  ) : (
                    <Rocks key={index} x={highland.point[0]} y={highland.point[1]} />
                  ),
                )}
              </g>
              <circle
                cx={MAP.places.dresden[0]}
                cy={MAP.places.dresden[1]}
                r="7"
                fill="var(--paper)"
                stroke="var(--text)"
                strokeWidth="3"
              />
            </>
          }
          front={
            <g clipPath={`url(#${clipId}-saxony)`}>
              <path
                d={MAP.elbe}
                fill="none"
                stroke="var(--river-edge)"
                strokeWidth="19"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={MAP.elbe}
                fill="none"
                stroke="var(--river-bright)"
                strokeWidth="13"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={MAP.elbe}
                fill="none"
                stroke="var(--river-gloss)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                transform="translate(-2 -2)"
                opacity="0.95"
              />
              {/* Von Meißen elbaufwärts zur Bastei breiter und mit mehr Glanz */}
              <path
                d={ELBE_STRETCH}
                fill="none"
                stroke="var(--river-edge)"
                strokeWidth="25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={ELBE_STRETCH}
                fill="none"
                stroke="var(--river-bright)"
                strokeWidth="19"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={ELBE_STRETCH}
                fill="none"
                stroke="var(--river-gloss)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeLinejoin="round"
                transform="translate(-2 -2)"
              />
              {gloss && (
                <path
                  d={MAP.elbe}
                  className="map-stage__gloss-run"
                  pathLength={1000}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="9"
                  strokeLinecap="round"
                />
              )}
            </g>
          }
        >
          {!showNumbers && (
            <span
              ref={city}
              className={`map-stage__city map-stage__city--${citySide}${compact ? ' map-stage__city--compact' : ''}`}
              style={
                {
                  ...projection.toScreen(MAP.places.dresden),
                  '--city-gap': `${cityGap}px`,
                } as CSSProperties
              }
              aria-hidden="true"
            >
              Dresden
            </span>
          )}
          {compact && !showNumbers && (
            // Auf kleiner Karte stehen Namen und Stand knapp, die Liste zeigt sie größer
            <p ref={hint} className="map-stage__hint" style={{ left: reservedLeft + 8 }}>
              Tipp: „Orte als Liste“ zeigt alle Orte mit ihrem Stand.
            </p>
          )}
          {showNumbers ? (
            <NumberedMarkers
              places={places}
              projection={projection}
              width={width}
              height={height}
              compact={compact}
              panel={panel}
            />
          ) : (
            <ul ref={list} className="map-stage__places" aria-label="Orte auf der Karte">
              {places.map((place) => {
                const position = projection.toScreen(place.point);
                const state = STATE[place.state];
                const sign = (compact ? place.signCompact : place.sign) ?? 'below';
                return (
                  <li
                    key={place.id}
                    className={`map-stage__place map-stage__place--${sign}${compact ? ' map-stage__place--compact' : ''}`}
                    style={
                      {
                        left: position.left,
                        top: position.top,
                        '--figure': `${figureSize}px`,
                      } as CSSProperties
                    }
                  >
                    <Link to={place.to} className="place-marker" viewTransition>
                      <ZoomFigure to={place.to} className="place-marker__figure">
                        {place.landmark && (
                          <LandmarkFigure landmark={place.landmark} size={figureSize} />
                        )}
                      </ZoomFigure>
                      <span className="place-marker__sign">
                        <span className="place-marker__name">{place.name}</span>
                        <span className={`place-marker__state place-marker__state--${place.state}`}>
                          <Icon name={state.icon} size={compact ? 14 : 16} />
                          <span>
                            {place.finale ? `Finale, ${state.text}` : state.text}
                            {place.progress && `, ${place.progress}`}
                          </span>
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </PaperLayers>
      )}
    </div>
  );
}

/**
 * Figur, die beim Öffnen des Ortes per View Transition in die Szene des
 * Ortsprofils übergeht. Den Namen trägt nur die Figur des gewählten Ortes.
 */
export function ZoomFigure({
  to,
  className,
  children,
}: {
  to: string;
  className: string;
  children: React.ReactNode;
}) {
  const zooming = useViewTransitionState(to);
  return (
    <span className={className} style={zooming ? { viewTransitionName: 'ort-szene' } : undefined}>
      {children}
    </span>
  );
}

function Forest({ x, y }: { x: number; y: number }) {
  const trees = [
    [-26, 6, 0.8],
    [-12, -4, 1],
    [4, 4, 0.9],
    [18, -6, 1.05],
    [30, 6, 0.8],
    [-2, 16, 0.85],
  ] as const;
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="4" cy="20" rx="44" ry="14" fill="var(--forest-deep)" opacity="0.35" />
      {trees.map(([dx, dy, scale], index) => (
        <g key={index} transform={`translate(${dx} ${dy}) scale(${scale})`}>
          <path d="M0-24 11-2H5l9 14H-14l9-14h-6Z" fill="var(--forest)" />
          <path d="M0-24 11-2H5l9 14H0Z" fill="var(--forest-deep)" />
        </g>
      ))}
    </g>
  );
}

function Rocks({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-18 14v-26c0-6 3-9 6-9s6 3 6 9v26Z" fill="var(--sandstone-200)" />
      <path d="M-11 14v-27c3 0 5 3 5 9v18Z" fill="var(--sandstone-500)" />
      <path d="M0 14v-34c0-7 4-10 7-10s7 3 7 10v34Z" fill="var(--sandstone-200)" />
      <path d="M8 14v-43c4 1 6 4 6 9v34Z" fill="var(--sandstone-500)" />
      <path
        d="M-2-6h16M-2 4h16M-18-2h12"
        stroke="var(--sandstone-700)"
        strokeWidth="1.5"
        opacity="0.6"
      />
    </g>
  );
}
