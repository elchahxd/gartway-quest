import { Link } from 'react-router';
import { Icon } from '../../design/Icon.tsx';
import { STATE, type MapPlace } from './MapStage.tsx';
import { PlaceNumber } from './NumberedMarkers.tsx';

/**
 * Legende zu den nummerierten Marken: jede Nummer mit Name und Zustand, jeder
 * Eintrag führt zum Ort. Auf schmalen Geräten trägt die Karte nur Nummern,
 * hier stehen die Namen.
 */
export function MapLegend({ places }: { places: MapPlace[] }) {
  return (
    <aside className="map-legend" aria-labelledby="karte-legende">
      <h2 id="karte-legende" className="map-legend__title">
        Legende zur Karte
      </h2>
      <ol className="map-legend__items">
        {places.map((place, index) => {
          const state = STATE[place.state];
          return (
            <li key={place.id}>
              <Link to={place.to} className="map-legend__link">
                <PlaceNumber
                  number={place.number ?? index + 1}
                  finale={place.finale}
                  size="small"
                />
                <span className="map-legend__name">{place.name}</span>
                <span className={`map-legend__state place-marker__state--${place.state}`}>
                  <Icon name={state.icon} size={16} />
                  {place.finale ? `Finale, ${state.text}` : state.text}
                  {place.progress && `, ${place.progress}`}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
