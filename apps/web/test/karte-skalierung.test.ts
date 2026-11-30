import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ContentPackage } from '@gartway-quest/shared/content';
import { writeScalePackage } from './support/scale-package-dir.ts';
import { buildPackages } from '../plugins/content-packages.ts';
import { intersects, layoutMarkers, type LayoutOptions, type Rect } from '../src/map/layout.ts';
import { projectPoint } from '../src/map/project.ts';
import { MAP } from '../src/map/saxony-map.ts';
import { computeProjection } from '../src/map/stage.ts';
import { introFor, needsNumbers, packagePlaces } from '../src/views/map/MapView.tsx';

function load(root: string) {
  const [built] = buildPackages(root);
  if (!built) throw new Error('Kein Paket gebaut.');
  return JSON.parse(built.body) as ContentPackage;
}
const demo = load(join(import.meta.dirname, '../../../content'));
const scale = load(writeScalePackage());

describe('Projektion der Ortskoordinaten', () => {
  it('trifft die Punkte aus der Kartenaufbereitung auf 0,1 Einheiten', () => {
    // Lagen aus PLACES in tools/map/prepare.ts
    const known = {
      meissen: [51.1658, 13.4706],
      bastei: [50.9617, 14.0731],
      freiberg: [50.9119, 13.3428],
      bautzen: [51.1814, 14.4242],
      dresden: [51.0504, 13.7373],
    } as const;
    for (const [id, [lat, lon]] of Object.entries(known)) {
      const [x, y] = projectPoint(lat, lon);
      const [expectedX, expectedY] = MAP.places[id as keyof typeof known];
      expect(Math.abs(x - expectedX)).toBeLessThan(0.1);
      expect(Math.abs(y - expectedY)).toBeLessThan(0.1);
    }
  });
});

describe('Karte für ein Paket', () => {
  it('nutzt die gestaltete Karte nur, wenn jeder Ort eine Figur hat', () => {
    expect(needsNumbers(demo)).toBe(false);
    expect(needsNumbers(scale)).toBe(true);
    expect(needsNumbers(undefined)).toBe(false);
  });

  it('nummeriert die Orte in der Folge des Pakets, das Finale zuletzt', () => {
    const places = packagePlaces(scale);
    expect(places.map((place) => place.number)).toEqual(
      Array.from({ length: 15 }, (_, index) => index + 1),
    );
    expect(places[0]!.name).toBe('Platzhalterort 1');
    const demoPlaces = packagePlaces(demo);
    expect(demoPlaces.at(-1)).toMatchObject({ id: 'meissen', finale: true, number: 4 });
  });

  it('beschreibt die Quest aus dem Paket, für die Demo wörtlich wie bisher', () => {
    expect(introFor(demo)).toBe(
      'Drei Orte, an jedem fünf kleine Spiele. Was ihr unterwegs gewinnt, wird am Ende euer gemeinsames Bild.',
    );
    expect(introFor(scale)).toBe(
      '15 Orte, an jedem fünf kleine Spiele. Was ihr unterwegs gewinnt, wird am Ende euer gemeinsames Bild.',
    );
  });
});

/** Bühnen wie im Browser: Telefon mit 360 px, iPad quer mit Lesefläche links, iPad hoch */
const STAGES = [
  {
    name: 'Telefon',
    width: 360,
    height: 295,
    reserved: 0,
    panel: { x: 0, y: 271, width: 360, height: 24 },
    label: 0,
  },
  {
    name: 'iPad quer',
    width: 1180,
    height: 756,
    reserved: 414,
    panel: { x: 0, y: 0, width: 422, height: 756 },
    label: 150,
  },
  {
    name: 'iPad hoch',
    width: 820,
    height: 519,
    reserved: 0,
    panel: { x: 0, y: 495, width: 820, height: 24 },
    label: 150,
  },
];
const SIZE = 48;
const GAP = 6;

function layoutFor(stage: (typeof STAGES)[number], pkg: ContentPackage) {
  const projection = computeProjection(stage.width, stage.height, stage.reserved);
  const inputs = packagePlaces(pkg).map((place) => {
    const point = projection.toScreen(place.point);
    return { id: place.id, x: point.left, y: point.top, labelWidth: stage.label };
  });
  const options: LayoutOptions = {
    width: stage.width,
    height: stage.height,
    blocked: [stage.panel],
    size: SIZE,
    gap: GAP,
    labelHeight: 30,
    margin: 6,
  };
  return layoutMarkers(inputs, options);
}

const square = (x: number, y: number): Rect => ({
  x: x - SIZE / 2,
  y: y - SIZE / 2,
  width: SIZE,
  height: SIZE,
});

describe('Layout der nummerierten Marken', () => {
  for (const stage of STAGES) {
    it(`legt 15 Orte ohne Überdeckung: ${stage.name}`, () => {
      const { markers, fits } = layoutFor(stage, scale);
      expect(fits).toBe(true);
      // Jede Marke und jedes Schild, das Schild darf nur die eigene Marke berühren
      const rects = markers.flatMap((marker, owner) => [
        { owner, rect: square(marker.x, marker.y) },
        ...(marker.label ? [{ owner, rect: marker.label }] : []),
      ]);
      for (const [index, { owner, rect }] of rects.entries()) {
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(stage.width);
        expect(rect.y + rect.height).toBeLessThanOrEqual(stage.height);
        expect(intersects(rect, stage.panel)).toBe(false);
        for (const other of rects.slice(index + 1)) {
          if (other.owner !== owner) expect(intersects(rect, other.rect)).toBe(false);
        }
      }
      if (stage.label) expect(markers.filter((marker) => marker.label).length).toBeGreaterThan(10);
    });
  }

  it('ist ohne Zufall: gleiche Eingabe, gleiches Ergebnis', () => {
    expect(layoutFor(STAGES[0]!, scale)).toEqual(layoutFor(STAGES[0]!, scale));
  });

  it('trennt Orte an derselben Stelle und markiert sie als verschoben', () => {
    const inputs = Array.from({ length: 4 }, (_, index) => ({
      id: `ort-${index}`,
      x: 200,
      y: 150,
      labelWidth: 0,
    }));
    const { markers, fits } = layoutMarkers(inputs, {
      width: 400,
      height: 300,
      blocked: [],
      size: SIZE,
      gap: GAP,
      labelHeight: 30,
      margin: 6,
    });
    expect(fits).toBe(true);
    expect(markers.filter((marker) => marker.moved).length).toBeGreaterThanOrEqual(3);
  });

  it('meldet, wenn die Bühne für alle Marken zu klein ist', () => {
    const inputs = Array.from({ length: 15 }, (_, index) => ({
      id: `ort-${index}`,
      x: 60 + index,
      y: 60,
      labelWidth: 0,
    }));
    const { fits } = layoutMarkers(inputs, {
      width: 120,
      height: 120,
      blocked: [],
      size: SIZE,
      gap: GAP,
      labelHeight: 30,
      margin: 6,
    });
    expect(fits).toBe(false);
  });
});
