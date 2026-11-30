import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import type { ContentPackage } from '@gartway-quest/shared/content';
import { Icon } from '../../design/Icon.tsx';
import { useText } from '../../content/text.ts';
import { LandmarkFigure } from '../../graphics/Landmarks.tsx';
import { STATE, ZoomFigure, type MapPlace } from './MapStage.tsx';
import { PlaceNumber } from './NumberedMarkers.tsx';

/**
 * Gleichwertige Listenansicht der Orte: dieselben Ziele wie auf der Karte,
 * mit Region, Zustand und Anzahl der Spiele als Text. Gut mit Tastatur,
 * Screenreader und großer Schrift.
 */
export function PlaceList({
  places,
  pkg,
  reservedLeft,
}: {
  places: MapPlace[];
  pkg: ContentPackage | undefined;
  reservedLeft: number;
}) {
  const pick = useText();
  const ordered = [...places].sort((a, b) => Number(Boolean(a.finale)) - Number(Boolean(b.finale)));
  return (
    <section
      className="place-list"
      aria-labelledby="orte-liste"
      style={{ '--reserved': `${reservedLeft}px` } as CSSProperties}
    >
      <h2 id="orte-liste" className="place-list__title">
        Orte der Quest
      </h2>
      <ul className="place-list__items">
        {ordered.map((place) => {
          const content = pkg?.places.find((entry) => entry.id === place.id);
          const games = content?.stations.flatMap((station) => station.minigames).length;
          const state = STATE[place.state];
          return (
            <li key={place.id} className="place-list__item">
              <Link to={place.to} className="place-list__link" viewTransition>
                {place.landmark ? (
                  <ZoomFigure to={place.to} className="place-list__figure">
                    <LandmarkFigure landmark={place.landmark} size={72} />
                  </ZoomFigure>
                ) : (
                  <span className="place-list__figure">
                    <PlaceNumber number={place.number ?? 0} finale={place.finale} size="large" />
                  </span>
                )}
                <span className="place-list__text">
                  <span className="place-list__name">{content?.name ?? place.name}</span>
                  <span className="place-list__meta">
                    {place.region}
                    {content ? `, ${pick(content.perspective)}` : ''}
                    {games ? `, ${games} ${games === 1 ? 'Spiel' : 'Spiele'}` : ''}
                  </span>
                  <span className={`place-list__state place-marker__state--${place.state}`}>
                    <Icon name={state.icon} size={18} />
                    {place.finale ? `Finale, ${state.text}` : state.text}
                    {place.progress && `, ${place.progress}`}
                  </span>
                </span>
                <Icon name="forward" className="place-list__arrow" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
