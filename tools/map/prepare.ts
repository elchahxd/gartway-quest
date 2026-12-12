/**
 * Bereitet die Sachsen-Karte aus Natural Earth 1:10m auf.
 *
 * Lädt die Daten einmalig in einer festen Version, prüft die Prüfsummen,
 * schneidet Sachsen, die Nachbarn und die Elbe aus, projiziert Grenzen,
 * Fluss und Ortsmarken gemeinsam und schreibt
 *   apps/web/src/map/saxony-map.ts  (Geometrie für die Oberfläche)
 *   apps/web/src/map/saxony.svg     (gestaltete Karte als Einzeldatei)
 * Für Bau und Betrieb ist danach kein Kartendienst nötig.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoConicConformal, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { isMain } from '../lib/platform.ts';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const cacheDir = join(here, '.cache');

export const SOURCE = {
  repository: 'nvkelso/natural-earth-vector',
  version: 'v5.1.2',
  baseUrl: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson',
  files: {
    ne_10m_admin_1_states_provinces:
      '22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5',
    ne_10m_admin_0_countries: '239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255',
    ne_10m_rivers_lake_centerlines:
      'bb854a900ecbd3b408df46d5e16e3e0f974ba55993f9d8b5c26e855273c0905a',
  },
} as const;

type SourceFile = keyof typeof SOURCE.files;

interface Feature {
  type: 'Feature';
  properties: Record<string, unknown>;
  geometry: { type: string; coordinates: unknown };
}
interface FeatureCollection {
  type: 'FeatureCollection';
  features: Feature[];
}

/** Geografische Lage der Ortsmarken (Breite, Länge in Grad, WGS 84). */
export const PLACES = {
  meissen: { name: 'Meißen', lat: 51.1658, lon: 13.4706 },
  bastei: { name: 'Bastei', lat: 50.9617, lon: 14.0731 },
  freiberg: { name: 'Freiberg', lat: 50.9119, lon: 13.3428 },
  bautzen: { name: 'Bautzen', lat: 51.1814, lon: 14.4242 },
  dresden: { name: 'Dresden', lat: 51.0504, lon: 13.7373 },
} as const;

/** Bergland zur Gestaltung: Erzgebirge, Sächsische Schweiz, Zittauer Gebirge, Vogtland. */
const HIGHLANDS: Array<{ lat: number; lon: number; kind: 'forest' | 'rock' }> = [
  { lat: 50.43, lon: 12.35, kind: 'forest' },
  { lat: 50.5, lon: 12.62, kind: 'forest' },
  { lat: 50.48, lon: 12.9, kind: 'forest' },
  { lat: 50.56, lon: 13.12, kind: 'forest' },
  { lat: 50.62, lon: 13.38, kind: 'forest' },
  { lat: 50.71, lon: 13.6, kind: 'forest' },
  { lat: 50.78, lon: 13.84, kind: 'forest' },
  { lat: 50.9, lon: 14.13, kind: 'rock' },
  { lat: 50.88, lon: 14.25, kind: 'rock' },
  { lat: 50.93, lon: 14.02, kind: 'rock' },
  { lat: 50.86, lon: 14.68, kind: 'forest' },
  { lat: 50.34, lon: 12.15, kind: 'forest' },
];

const WIDTH = 1000;
const HEIGHT = 700;

function sha256(content: Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

async function load(file: SourceFile): Promise<FeatureCollection> {
  mkdirSync(cacheDir, { recursive: true });
  const path = join(cacheDir, `${file}.geojson`);
  if (!existsSync(path)) {
    const url = `${SOURCE.baseUrl}/${file}.geojson`;
    console.log(`Lade ${url}`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Download fehlgeschlagen: ${url} (${response.status})`);
    writeFileSync(path, Buffer.from(await response.arrayBuffer()));
  }
  const content = readFileSync(path);
  const actual = sha256(content);
  const expected = SOURCE.files[file];
  if (actual !== expected) {
    throw new Error(`Prüfsumme stimmt nicht für ${file}: erwartet ${expected}, erhalten ${actual}`);
  }
  return JSON.parse(content.toString('utf8')) as FeatureCollection;
}

/**
 * Vereinfacht einen Pfad aus M-, L- und Z-Befehlen: ganze Einheiten,
 * Punkte mit weniger als `minDistance` Einheiten zum Vorgänger fallen weg.
 * Für die blassen Nachbargebiete reicht diese Genauigkeit.
 */
export function simplifyPath(path: string | null, minDistance = 3): string {
  if (!path) return '';
  const commands = path.match(/[MLZ][^MLZ]*/g) ?? [];
  let result = '';
  let previous: [number, number] | null = null;
  for (const command of commands) {
    const letter = command[0];
    if (letter === 'Z') {
      result += 'Z';
      previous = null;
      continue;
    }
    const [x, y] = command
      .slice(1)
      .split(',')
      .map((value) => Math.round(Number(value))) as [number, number];
    if (letter === 'L' && previous && Math.hypot(x - previous[0], y - previous[1]) < minDistance)
      continue;
    result += `${letter}${x},${y}`;
    previous = [x, y];
  }
  return result;
}

/** Rundet alle Zahlen eines Pfads auf eine Nachkommastelle. */
export function roundPath(path: string | null): string {
  if (!path) return '';
  return path.replace(/-?\d+\.\d+/g, (value) => Number(value).toFixed(1).replace(/\.0$/, ''));
}

/** Winkeltreue Kegelprojektion nach Lambert, Bezugsmeridian 13,4° Ost */
const PARALLELS: [number, number] = [50.4, 51.6];
const CENTRAL_MERIDIAN = 13.4;

function projection() {
  return geoConicConformal().parallels(PARALLELS).rotate([-CENTRAL_MERIDIAN, 0]);
}

export async function prepare() {
  const states = await load('ne_10m_admin_1_states_provinces');
  const countries = await load('ne_10m_admin_0_countries');
  const rivers = await load('ne_10m_rivers_lake_centerlines');

  const saxony = states.features.find((feature) => feature.properties.iso_3166_2 === 'DE-SN');
  if (!saxony) throw new Error('Sachsen nicht in den Daten gefunden');

  const germanNeighbours = ['DE-ST', 'DE-TH', 'DE-BY', 'DE-BB', 'DE-NI', 'DE-HE', 'DE-BE', 'DE-MV'];
  const neighbours = [
    ...states.features.filter((feature) =>
      germanNeighbours.includes(String(feature.properties.iso_3166_2)),
    ),
    ...countries.features.filter((feature) =>
      ['CZE', 'POL', 'AUT', 'SVK'].includes(String(feature.properties.ADM0_A3)),
    ),
  ];

  const elbe = rivers.features.find((feature) => feature.properties.name === 'Elbe');
  if (!elbe) throw new Error('Elbe nicht in den Daten gefunden');

  const fitted = projection().fitExtent(
    [
      [16, 16],
      [WIDTH - 16, HEIGHT - 16],
    ],
    saxony as unknown as GeoPermissibleObjects,
  );
  const path = geoPath(fitted);
  const clipped = geoPath(
    projection()
      .scale(fitted.scale())
      .translate(fitted.translate())
      .clipExtent([
        [-900, -500],
        [WIDTH + 900, HEIGHT + 500],
      ]),
  );
  const point = (lon: number, lat: number): [number, number] => {
    const projected = fitted([lon, lat]);
    if (!projected) throw new Error('Punkt außerhalb der Projektion');
    return [Number(projected[0].toFixed(1)), Number(projected[1].toFixed(1))];
  };

  const geometry = {
    width: WIDTH,
    height: HEIGHT,
    // Damit die Oberfläche Orte aus einem Inhaltspaket selbst auf die Karte rechnet
    // (apps/web/src/map/project.ts)
    projection: {
      parallels: PARALLELS,
      centralMeridian: CENTRAL_MERIDIAN,
      scale: Number(fitted.scale().toFixed(4)),
      translate: fitted.translate().map((value) => Number(value.toFixed(4))) as [number, number],
    },
    saxony: roundPath(path(saxony as unknown as GeoPermissibleObjects)),
    bounds: path
      .bounds(saxony as unknown as GeoPermissibleObjects)
      .flat()
      .map((value) => Number(value.toFixed(1))) as [number, number, number, number],
    neighbours: neighbours.map((feature) => ({
      name: String(
        feature.properties.name_de ?? feature.properties.NAME_DE ?? feature.properties.name,
      ),
      d: simplifyPath(clipped(feature as unknown as GeoPermissibleObjects)),
    })),
    elbe: roundPath(clipped(elbe as unknown as GeoPermissibleObjects)),
    places: Object.fromEntries(
      Object.entries(PLACES).map(([key, place]) => [key, point(place.lon, place.lat)]),
    ) as Record<keyof typeof PLACES, [number, number]>,
    highlands: HIGHLANDS.map((highland) => ({
      kind: highland.kind,
      point: point(highland.lon, highland.lat),
    })),
  };

  const target = join(root, 'apps', 'web', 'src', 'map');
  mkdirSync(target, { recursive: true });
  writeFileSync(
    join(target, 'saxony-map.ts'),
    `// Erzeugt mit tools/map/prepare.ts aus Natural Earth ${SOURCE.version} (gemeinfrei).\n` +
      `// Nicht von Hand bearbeiten.\n` +
      `export const MAP = ${JSON.stringify(geometry, null, 2)} as const;\n`,
  );
  writeFileSync(join(target, 'saxony.svg'), designedMap(geometry));
  console.log(`Karte geschrieben nach ${target}`);
  return geometry;
}

type Geometry = Awaited<ReturnType<typeof prepare>>;

/** Gestaltete Einzeldatei der Karte in drei Ebenen, ohne Schrift. */
function designedMap(geometry: Geometry): string {
  const markers = Object.entries(geometry.places)
    .filter(([name]) => name !== 'dresden')
    .map(
      ([, [x, y]]) =>
        `<g transform="translate(${x} ${y})"><circle r="11" fill="#F8FAFD" stroke="#1D4AA8" stroke-width="4"/></g>`,
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${geometry.width} ${geometry.height}" role="img" aria-labelledby="t">
<title id="t">Karte von Sachsen mit Elbe und den Orten Meißen, Bastei, Freiberg und Bautzen</title>
<defs><filter id="s" x="-5%" y="-5%" width="115%" height="120%"><feDropShadow dx="6" dy="9" stdDeviation="5" flood-color="#14213F" flood-opacity=".28"/></filter>
<clipPath id="c"><path d="${geometry.saxony}"/></clipPath></defs>
<rect width="100%" height="100%" fill="#D6E8F0"/>
<g fill="#C4DCE6" stroke="#B3CFDB" stroke-width="2">${geometry.neighbours.map((neighbour) => `<path d="${neighbour.d}"/>`).join('')}</g>
<path d="${geometry.saxony}" fill="#DDBF8E" filter="url(#s)"/>
<g clip-path="url(#c)"><path d="${geometry.elbe}" fill="none" stroke="#4FC0C6" stroke-width="16" stroke-linecap="round"/>
<path d="${geometry.elbe}" fill="none" stroke="#E9FBFB" stroke-width="5" stroke-linecap="round"/></g>
${markers}
</svg>
`;
}

if (isMain(import.meta.url)) {
  await prepare();
}
