import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router';
import { Icon } from '../../design/Icon.tsx';
import { layoutMarkers, type Rect } from '../../map/layout.ts';
import type { Projection } from '../../map/stage.ts';
import { useSettings } from '../../settings/settings.tsx';
import { STATE, type MapPlace } from './MapStage.tsx';

/** Durchmesser einer Marke und Abstand zwischen zwei Marken in Pixeln */
const SIZE = 48;
const GAP = 6;
const MARGIN = 6;

/**
 * Nummerierte Papiermarken für Orte ohne gestaltete Figur, etwa aus einem
 * eigenen Inhaltspaket. Die Lage kommt aus den Koordinaten des Pakets, das
 * Layout aus `layoutMarkers`: keine Marke überdeckt eine andere oder die
 * Lesefläche. Namensschilder erscheinen, wo Platz ist, die Legende unter der
 * Karte nennt alle Orte mit Nummer.
 */
export function NumberedMarkers({
  places,
  projection,
  width,
  height,
  compact,
  panel,
}: {
  places: MapPlace[];
  projection: Projection;
  width: number;
  height: number;
  compact: boolean;
  panel?: RefObject<HTMLElement | null>;
}) {
  // Unsichtbare Fläche so groß wie die Bühne: misst die Schilder und dient als Bezug
  const measure = useRef<HTMLDivElement>(null);
  const fontScale = useSettings().settings.fontScalePercent;
  const [labels, setLabels] = useState<{ widths: number[]; height: number }>();
  const [blocked, setBlocked] = useState<Rect[]>([]);
  const [fontsReady, setFontsReady] = useState(false);
  const names = places.map((place) => place.name).join('|');

  useEffect(() => {
    let active = true;
    void document.fonts?.ready.then(() => active && setFontsReady(true));
    return () => {
      active = false;
    };
  }, []);

  // Schilder in echter Schrift messen, nach dem Laden der Schriften erneut
  useLayoutEffect(() => {
    const element = measure.current;
    if (!element) return;
    const spans = Array.from(element.children) as HTMLElement[];
    setLabels({
      widths: spans.map((span) => Math.ceil(span.getBoundingClientRect().width) + 2),
      height: Math.ceil(Math.max(0, ...spans.map((span) => span.getBoundingClientRect().height))),
    });
  }, [names, fontScale, fontsReady]);

  // Die Lesefläche über der Karte bleibt frei
  useLayoutEffect(() => {
    const list = measure.current;
    const target = panel?.current;
    if (!list || !target) return;
    const update = () => {
      const stage = list.getBoundingClientRect();
      const area = target.getBoundingClientRect();
      const x = Math.max(0, area.left - stage.left);
      const y = Math.max(0, area.top - stage.top);
      const right = Math.min(stage.width, area.right - stage.left);
      const bottom = Math.min(stage.height, area.bottom - stage.top);
      setBlocked(right > x && bottom > y ? [{ x, y, width: right - x, height: bottom - y }] : []);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(list);
    observer.observe(target);
    return () => observer.disconnect();
  }, [panel, width, height]);

  const layout = useMemo(() => {
    if (!labels) return undefined;
    return layoutMarkers(
      places.map((place, index) => {
        const point = projection.toScreen(place.point);
        return {
          id: place.id,
          x: point.left,
          y: point.top,
          labelWidth: compact ? 0 : (labels.widths[index] ?? 0),
        };
      }),
      { width, height, blocked, size: SIZE, gap: GAP, labelHeight: labels.height, margin: MARGIN },
    );
  }, [places, projection, width, height, blocked, labels, compact]);

  return (
    <>
      <div ref={measure} className="numbered-markers__measure" aria-hidden="true">
        {places.map((place) => (
          <span key={place.id} className="numbered-marker__label">
            {place.name}
          </span>
        ))}
      </div>
      {layout && !layout.fits && (
        <p className="numbered-markers__note">
          Für alle Orte ist die Karte hier zu klein. Die Legende unter der Karte führt zu jedem Ort.
        </p>
      )}
      {layout?.fits && (
        <svg
          className="numbered-markers__threads"
          width={width}
          height={height}
          aria-hidden="true"
          focusable="false"
        >
          {layout.markers.map((marker) => (
            <g key={marker.id}>
              {marker.moved && (
                <line
                  x1={marker.anchorX}
                  y1={marker.anchorY}
                  x2={marker.x}
                  y2={marker.y}
                  className="numbered-markers__thread"
                />
              )}
              <circle
                cx={marker.anchorX}
                cy={marker.anchorY}
                r={marker.moved ? 4.5 : 3}
                className="numbered-markers__pin"
              />
            </g>
          ))}
        </svg>
      )}
      {layout?.fits && (
        <ul className="numbered-markers" aria-label="Orte auf der Karte">
          {places.map((place, index) => {
            const marker = layout.markers[index]!;
            const state = STATE[place.state];
            return (
              <li
                key={place.id}
                className="numbered-marker"
                style={{ left: marker.x, top: marker.y }}
              >
                <Link
                  to={place.to}
                  className={`numbered-marker__link numbered-marker__link--${place.state}`}
                  viewTransition
                >
                  <PlaceNumber number={place.number ?? index + 1} finale={place.finale} />
                  {place.state !== 'open' && (
                    <span className="numbered-marker__state" aria-hidden="true">
                      <Icon name={state.icon} size={14} />
                    </span>
                  )}
                  {marker.label && (
                    // Sichtbares Schild. Der Name für Screenreader steht einmal im Text darunter.
                    <span
                      className="numbered-marker__label"
                      aria-hidden="true"
                      style={{
                        left: marker.label.x - marker.x + SIZE / 2,
                        top: marker.label.y - marker.y + SIZE / 2,
                      }}
                    >
                      {place.name}
                    </span>
                  )}
                  <span className="visually-hidden">
                    {`${place.name}, ${place.finale ? `Finale, ${state.text}` : state.text}`}
                    {place.progress && `, ${place.progress}`}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/** Nummer eines Ortes auf einer runden Papiermarke, für Karte, Legende und Liste */
export function PlaceNumber({
  number,
  finale,
  size,
}: {
  number: number;
  finale?: boolean;
  size?: 'small' | 'large';
}) {
  return (
    <span
      className={['place-number', finale && 'place-number--finale', size && `place-number--${size}`]
        .filter(Boolean)
        .join(' ')}
      aria-hidden="true"
    >
      {number}
    </span>
  );
}
