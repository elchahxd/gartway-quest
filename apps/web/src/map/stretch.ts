type Point = readonly [number, number];

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * Teilstück eines Pfads aus M- und L-Befehlen zwischen den Punkten, die zwei
 * Orten am nächsten liegen. So hebt die Karte die Elbe von Meißen bis zur
 * Bastei hervor, ohne dass die Kartendaten ein eigenes Teilstück brauchen.
 */
export function pathStretch(d: string, from: Point, to: Point): string {
  const runs = d
    .split('M')
    .filter(Boolean)
    .map((run) => run.split('L').map((pair) => pair.split(',').map(Number) as unknown as Point));
  let best: { points: Point[]; a: number; b: number; cost: number } | undefined;
  for (const points of runs) {
    const nearest = (target: Point) =>
      points.reduce(
        (found, point, index) =>
          distance(point, target) < distance(points[found]!, target) ? index : found,
        0,
      );
    const a = nearest(from);
    const b = nearest(to);
    const cost = distance(points[a]!, from) + distance(points[b]!, to);
    if (!best || cost < best.cost) best = { points, a, b, cost };
  }
  if (!best) return '';
  const start = Math.min(best.a, best.b);
  const end = Math.max(best.a, best.b);
  return `M${best.points
    .slice(start, end + 1)
    .map((point) => `${point[0]},${point[1]}`)
    .join('L')}`;
}
