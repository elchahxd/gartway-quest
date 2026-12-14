import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { ContentPackage } from '@gartway-quest/shared/content';
import { MAP } from '../../map/saxony-map.ts';
import { Header } from '../../layout/Header.tsx';
import { PaperCard, ButtonLink } from '../../design/components/index.ts';
import { Icon } from '../../design/Icon.tsx';
import { DEFAULT_QUEST_ID, useQuestPackage } from '../../content/packages.ts';
import { useText } from '../../content/text.ts';
import { projectPoint } from '../../map/project.ts';
import { useGroup } from '../../offline/GroupProvider.tsx';
import type { Completion } from '../../play/recording.tsx';
import { MapStage, type MapPlace, type PlaceState } from './MapStage.tsx';
import { PlaceList } from './PlaceList.tsx';
import { MapLegend } from './MapLegend.tsx';

/**
 * Lage, Figur und Schild der vier Orte auf der Karte. Der Zustand kommt aus dem
 * Fortschritt. Die Folge ist die Fokusfolge, wie in der Liste: das Finale zuletzt.
 */
export const MAP_PLACES: MapPlace[] = [
  {
    id: 'bastei',
    name: 'Bastei',
    region: 'Sächsische Schweiz',
    landmark: 'bastei',
    state: 'open',
    to: '/ort/bastei',
    point: MAP.places.bastei,
    sign: 'below',
    signCompact: 'below',
  },
  {
    id: 'freiberg',
    name: 'Freiberg',
    region: 'Erzgebirge',
    landmark: 'freiberg',
    state: 'open',
    to: '/ort/freiberg',
    point: MAP.places.freiberg,
    sign: 'below',
    signCompact: 'left',
  },
  {
    id: 'bautzen',
    name: 'Bautzen',
    region: 'Oberlausitz',
    landmark: 'bautzen',
    state: 'open',
    to: '/ort/bautzen',
    point: MAP.places.bautzen,
    // Über dem Turm, unten läge das Schild auf der Bastei
    sign: 'above',
    signCompact: 'above',
  },
  {
    id: 'meissen',
    name: 'Meißen',
    region: 'Elbland',
    landmark: 'meissen',
    state: 'open',
    to: '/ort/meissen',
    point: MAP.places.meissen,
    finale: true,
    sign: 'left',
    signCompact: 'left',
  },
];

const DESIGNED = new Set(MAP_PLACES.map((place) => place.id));

/**
 * Orte eines Pakets ohne gestaltete Figuren: Lage aus den Koordinaten, Nummer
 * in der Folge des Pakets, das Finale zuletzt.
 */
export function packagePlaces(pkg: ContentPackage): MapPlace[] {
  const ordered = [...pkg.places].sort(
    (a, b) => Number(a.kind === 'final') - Number(b.kind === 'final'),
  );
  return ordered.map((place, index) => ({
    id: place.id,
    name: place.name,
    region: place.region,
    state: 'open',
    to: `/ort/${place.id}`,
    point: projectPoint(place.coordinates.lat, place.coordinates.lon),
    finale: place.kind === 'final',
    number: index + 1,
  }));
}

/** Gestaltete Karte nur, wenn jeder Ort des Pakets eine Figur hat */
export function needsNumbers(pkg: ContentPackage | undefined) {
  return Boolean(pkg?.places.some((place) => !DESIGNED.has(place.id)));
}

const COUNT_WORDS = [
  'kein',
  'ein',
  'zwei',
  'drei',
  'vier',
  'fünf',
  'sechs',
  'sieben',
  'acht',
  'neun',
  'zehn',
  'elf',
  'zwölf',
];
const countWord = (count: number) => COUNT_WORDS[count] ?? String(count);
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Einleitung aus dem Paket, etwa „15 Orte, an jedem fünf kleine Spiele.“ */
export function introFor(pkg: ContentPackage) {
  const places = pkg.places.filter((place) => place.kind !== 'final');
  const counts = new Set(
    places.map((place) => place.stations.flatMap((station) => station.minigames).length),
  );
  const games = counts.size === 1 ? [...counts][0]! : undefined;
  const where = places.length === 1 ? 'Ein Ort' : `${capitalize(countWord(places.length))} Orte`;
  const play =
    games === undefined
      ? 'an jedem kleine Spiele'
      : games === 1
        ? 'an jedem ein kleines Spiel'
        : `an jedem ${countWord(games)} kleine Spiele`;
  return `${where}, ${play}. Was ihr unterwegs gewinnt, wird am Ende euer gemeinsames Bild.`;
}

/** Breite Ansicht: Die Lesefläche liegt links über der Karte, Sachsen rechts daneben. */
function useReservedWidth() {
  const panel = useRef<HTMLDivElement>(null);
  const [reserved, setReserved] = useState(0);
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    const measure = () => {
      const wide = getComputedStyle(element).position === 'absolute';
      setReserved(wide ? element.offsetLeft + element.offsetWidth : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  return [panel, reserved] as const;
}

/** Erledigte und alle Spiele eines Ortes */
export function placeProgress(
  pkg: ContentPackage | undefined,
  placeId: string,
  progress: readonly Completion[],
) {
  const place = pkg?.places.find((entry) => entry.id === placeId);
  const games =
    place?.stations.flatMap((station) => station.minigames.map((game) => game.id)) ?? [];
  const done = games.filter((id) =>
    progress.some((entry) => entry.questId === pkg!.id && entry.gameId === id),
  ).length;
  return { done, total: games.length };
}

/** Offen, begonnen oder abgeschlossen, je nachdem wie viele Spiele des Ortes erledigt sind */
export function placeState(
  pkg: ContentPackage | undefined,
  placeId: string,
  progress: readonly Completion[],
): PlaceState {
  const place = pkg?.places.find((entry) => entry.id === placeId);
  if (!place) return 'open';
  const games = place.stations.flatMap((station) => station.minigames.map((game) => game.id));
  const done = games.filter((id) =>
    progress.some((entry) => entry.questId === pkg!.id && entry.gameId === id),
  ).length;
  if (done === 0) return 'open';
  return done === games.length ? 'completed' : 'started';
}

export function MapView() {
  const [panel, reserved] = useReservedWidth();
  const pkg = useQuestPackage(DEFAULT_QUEST_ID).data?.pkg;
  const pick = useText();
  const { progress, access } = useGroup();
  const [search, setSearch] = useSearchParams();
  const asList = search.get('ansicht') === 'liste';
  const numbered = needsNumbers(pkg);
  // Die Figuren der Demo haben bei großer Schrift auf kleiner Karte keinen Platz
  const [crowded, setCrowded] = useState(false);
  const places = useMemo(
    () =>
      (numbered && pkg ? packagePlaces(pkg) : MAP_PLACES).map((place) => {
        const state = placeState(pkg, place.id, progress);
        const { done, total } = placeProgress(pkg, place.id, progress);
        return {
          ...place,
          state,
          progress: state === 'started' ? `${done} von ${total}` : undefined,
        };
      }),
    [pkg, progress, numbered],
  );
  // Der Schnellweg gehört zur Bastei. Fehlt sie im Paket, ist Beitreten die Hauptaktion.
  const bastei = !pkg || pkg.places.some((place) => place.id === 'bastei');
  const items = new Set(
    progress.filter((entry) => entry.questId === DEFAULT_QUEST_ID).map((entry) => entry.itemId),
  ).size;
  return (
    <div className="map-page">
      <Header />
      <main id="inhalt" className="map-page__stage">
        {!asList && (
          <MapStage
            places={places}
            reservedLeft={reserved}
            numbered={numbered}
            panel={panel}
            onCrowded={setCrowded}
          />
        )}
        <div ref={panel} className="map-page__panel">
          <PaperCard depth={3} textured as="section" aria-labelledby="leitfrage">
            <h1 id="leitfrage" className="map-page__question">
              {numbered && pkg ? pick(pkg.guidingQuestion) : 'Was ist sächsisch?'}
            </h1>
            <p className="map-page__intro">
              {numbered && pkg
                ? introFor(pkg)
                : 'Drei Orte, an jedem fünf kleine Spiele. Was ihr unterwegs gewinnt, wird am Ende euer gemeinsames Bild.'}
            </p>
            {access && (
              <p className="map-page__box">
                <Icon name="box" size={20} />
                <span>
                  Gruppe {access.session.name}, {items} von {pkg?.items.length ?? 16} Items in der
                  Kiste. <Link to="/kiste">Sammelkiste öffnen</Link>
                </span>
              </p>
            )}
            <div className="map-page__actions">
              {bastei ? (
                <ButtonLink to="/ausprobieren/bastei" large block>
                  An der Bastei ausprobieren
                </ButtonLink>
              ) : (
                <ButtonLink to="/beitreten" large block>
                  Mit Klassencode beitreten
                </ButtonLink>
              )}
              <ButtonLink to="/lehrkraefte" variant="secondary" block icon="teacher">
                Lehrkräfteansicht
              </ButtonLink>
            </div>
            <nav className="map-page__links" aria-label="Weitere Wege">
              {bastei && (
                <Link to="/beitreten">
                  <Icon name="lock" size={20} />
                  Mit Klassencode beitreten
                </Link>
              )}
              <Link to="/galerie">
                <Icon name="gallery" size={20} />
                Galeriewand
              </Link>
              <Link to="/ueber">
                <Icon name="info" size={20} />
                Über diese Demo
              </Link>
              <button
                type="button"
                className="map-page__toggle"
                onClick={() => setSearch(asList ? {} : { ansicht: 'liste' }, { replace: true })}
              >
                <Icon name={asList ? 'map' : 'list'} size={20} />
                {asList ? 'Orte auf der Karte' : 'Orte als Liste'}
              </button>
            </nav>
            <p className="map-page__legal">
              <Link to="/impressum">Impressum</Link>
              <Link to="/datenschutz">Datenschutz</Link>
              <Link to="/barrierefreiheit">Barrierefreiheit</Link>
            </p>
          </PaperCard>
        </div>
        {/* Die Liste steht nach der Lesefläche, wie man sie sieht und mit dem Tabulator erreicht */}
        {asList && <PlaceList places={places} pkg={pkg} reservedLeft={reserved} />}
      </main>
      {(numbered || crowded) && !asList && <MapLegend places={places} />}
    </div>
  );
}
