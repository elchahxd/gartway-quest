import { MAP } from './saxony-map.ts';

const RADIANS = Math.PI / 180;
const HALF_PI = Math.PI / 2;
const tanY = (y: number) => Math.tan((HALF_PI + y) / 2);

const [p0, p1] = MAP.projection.parallels.map((value) => value * RADIANS) as [number, number];
const cosP0 = Math.cos(p0);
const N = p0 === p1 ? Math.sin(p0) : Math.log(cosP0 / Math.cos(p1)) / Math.log(tanY(p1) / tanY(p0));
const F = (cosP0 * Math.pow(tanY(p0), N)) / N;

/**
 * Rechnet geografische Koordinaten (WGS 84, Grad) in Karteneinheiten von
 * `MAP` um. Dieselbe winkeltreue Kegelprojektion wie in `tools/map/prepare.ts`,
 * nur ohne d3, damit die Oberfläche Orte aus einem Inhaltspaket selbst setzt.
 */
export function projectPoint(lat: number, lon: number): [number, number] {
  const lambda = (lon - MAP.projection.centralMeridian) * RADIANS;
  const phi = lat * RADIANS;
  const r = F / Math.pow(tanY(phi), N);
  const x = r * Math.sin(N * lambda);
  const y = F - r * Math.cos(N * lambda);
  const [tx, ty] = MAP.projection.translate;
  return [tx + MAP.projection.scale * x, ty - MAP.projection.scale * y];
}
