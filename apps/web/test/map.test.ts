import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ContentPackage } from '@gartway-quest/shared/content';
import { buildPackages } from '../plugins/content-packages.ts';
import type { Completion } from '../src/play/recording.tsx';
import { MAP_PLACES, placeState } from '../src/views/map/MapView.tsx';
import { MAP } from '../src/map/saxony-map.ts';
import { pathStretch } from '../src/map/stretch.ts';

const [built] = buildPackages(join(import.meta.dirname, '../../../content'));
if (!built) throw new Error('Kein Inhaltspaket gefunden.');
const pkg = JSON.parse(built.body) as ContentPackage;

function done(placeId: string, count: number): Completion[] {
  const place = pkg.places.find((entry) => entry.id === placeId)!;
  return place.stations
    .flatMap((station) =>
      station.minigames.map((game) => ({
        questId: pkg.id,
        placeId,
        stationId: station.id,
        gameId: game.id,
        itemId: game.itemId,
        solved: true,
        completedAt: '2026-11-28T10:00:00.000Z',
      })),
    )
    .slice(0, count);
}

describe('Zustand eines Ortes auf der Karte', () => {
  it('ist offen, begonnen oder abgeschlossen nach den erledigten Spielen des Ortes', () => {
    expect(placeState(pkg, 'bastei', [])).toBe('open');
    expect(placeState(pkg, 'bastei', done('bastei', 1))).toBe('started');
    expect(placeState(pkg, 'bastei', done('bastei', 5))).toBe('completed');
    expect(placeState(pkg, 'freiberg', done('bastei', 5))).toBe('open');
    expect(placeState(pkg, 'meissen', done('meissen', 1))).toBe('completed');
  });

  it('zählt Spiele einer anderen Quest nicht mit', () => {
    const other = done('bastei', 5).map((entry) => ({ ...entry, questId: 'andere-quest' }));
    expect(placeState(pkg, 'bastei', other)).toBe('open');
    expect(placeState(undefined, 'bastei', done('bastei', 5))).toBe('open');
  });

  it('kennt für jeden Ort der Karte einen Ort im Inhaltspaket', () => {
    expect(MAP_PLACES.map((place) => place.id).sort()).toEqual(
      pkg.places.map((place) => place.id).sort(),
    );
  });
});

describe('Teilstück der Elbe', () => {
  it('nimmt das Stück zwischen den nächsten Punkten aus dem passenden Teilpfad', () => {
    const d = 'M0,0L10,0L20,0M100,100L110,100L120,100L130,100';
    expect(pathStretch(d, [109, 101], [131, 99])).toBe('M110,100L120,100L130,100');
    expect(pathStretch(d, [131, 99], [109, 101])).toBe('M110,100L120,100L130,100');
  });

  it('führt auf der Karte von Meißen zur Bastei', () => {
    const stretch = pathStretch(MAP.elbe, MAP.places.meissen, MAP.places.bastei);
    const points = stretch.slice(1).split('L');
    expect(points.length).toBeGreaterThan(10);
    expect(stretch.length).toBeLessThan(MAP.elbe.length);
  });
});
