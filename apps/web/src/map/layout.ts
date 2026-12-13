/**
 * Legt nummerierte Ortsmarken auf die Karte, ohne dass sich zwei überdecken.
 *
 * Jede Marke beginnt auf ihrem Ort. Liegen Orte enger, als die Trefferflächen
 * der Marken (Quadrate) breit sind, schieben sie sich gegenseitig auseinander, so wenig wie möglich, und
 * ein Faden führt von der Marke zum Ort. Danach bekommt jede Marke ein
 * Namensschild auf der ersten freien Seite, rechts, links, unten, oben oder schräg daneben.
 * Findet sich keine, bleibt das Schild weg und die Legende nennt den Namen.
 * Alles in Pixeln der Bühne und ohne Zufall, damit Tests und Bilder gleich
 * bleiben.
 */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MarkerInput {
  id: string;
  /** Lage des Ortes auf der Bühne */
  x: number;
  y: number;
  /** Breite des Namensschilds, 0 ohne Schild */
  labelWidth: number;
}

export interface LayoutOptions {
  width: number;
  height: number;
  /** Flächen, die frei bleiben, etwa die Lesefläche über der Karte */
  blocked: readonly Rect[];
  /** Durchmesser einer Marke */
  size: number;
  /** Mindestabstand zwischen zwei Marken */
  gap: number;
  /** Höhe eines Namensschilds */
  labelHeight: number;
  /** Abstand zum Rand der Bühne */
  margin: number;
}

export interface PlacedMarker {
  id: string;
  x: number;
  y: number;
  anchorX: number;
  anchorY: number;
  /** Die Marke liegt nicht mehr auf ihrem Ort, ein Faden zeigt hin */
  moved: boolean;
  label?: Rect;
}

export interface MarkerLayout {
  markers: PlacedMarker[];
  /** Alle Marken haben Platz, keine überdeckt eine andere oder eine gesperrte Fläche */
  fits: boolean;
}

const ROUNDS = 400;

export function intersects(a: Rect, b: Rect, slack = 0) {
  return (
    a.x < b.x + b.width + slack &&
    b.x < a.x + a.width + slack &&
    a.y < b.y + b.height + slack &&
    b.y < a.y + a.height + slack
  );
}

function markerRect(x: number, y: number, size: number): Rect {
  return { x: x - size / 2, y: y - size / 2, width: size, height: size };
}

export function layoutMarkers(
  inputs: readonly MarkerInput[],
  options: LayoutOptions,
): MarkerLayout {
  const { width, height, blocked, size, gap, margin } = options;
  const radius = size / 2;
  const distance = size + gap;
  const minX = margin + radius;
  const maxX = Math.max(minX, width - margin - radius);
  const minY = margin + radius;
  const maxY = Math.max(minY, height - margin - radius);

  const points = inputs.map((input) => ({ x: input.x, y: input.y }));

  /** Hält eine Marke auf der Bühne und schiebt sie aus gesperrten Flächen hinaus. */
  const keepInside = (point: { x: number; y: number }) => {
    point.x = Math.min(maxX, Math.max(minX, point.x));
    point.y = Math.min(maxY, Math.max(minY, point.y));
    for (const area of blocked) {
      const left = area.x - radius - gap / 2;
      const right = area.x + area.width + radius + gap / 2;
      const top = area.y - radius - gap / 2;
      const bottom = area.y + area.height + radius + gap / 2;
      if (point.x <= left || point.x >= right || point.y <= top || point.y >= bottom) continue;
      // Kürzester Weg hinaus, aber nur auf eine Seite, die auf der Bühne liegt
      const exits = [
        { axis: 'x' as const, value: left, cost: point.x - left, ok: left >= minX },
        { axis: 'x' as const, value: right, cost: right - point.x, ok: right <= maxX },
        { axis: 'y' as const, value: top, cost: point.y - top, ok: top >= minY },
        { axis: 'y' as const, value: bottom, cost: bottom - point.y, ok: bottom <= maxY },
      ]
        .filter((exit) => exit.ok)
        .sort((a, b) => a.cost - b.cost);
      const exit = exits[0];
      if (exit) point[exit.axis] = exit.value;
    }
  };

  points.forEach(keepInside);

  for (let round = 0; round < ROUNDS; round++) {
    let overlapping = false;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const a = points[i]!;
        const b = points[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        // Die Trefferflächen sind Quadrate: getrennt, sobald eine Achse genug Abstand hat
        const overlapX = distance - Math.abs(dx);
        const overlapY = distance - Math.abs(dy);
        if (overlapX <= 0 || overlapY <= 0) continue;
        overlapping = true;
        // Auf der Achse mit dem kürzeren Weg trennen, bei gleicher Lage in fester Richtung
        const alongX = overlapX < overlapY || (overlapX === overlapY && (i + j) % 2 === 0);
        const sign = (value: number) =>
          Math.abs(value) < 0.01 ? ((i * 7 + j * 3) % 2 ? 1 : -1) : Math.sign(value);
        if (alongX) {
          const push = overlapX / 2 + 0.01;
          a.x -= sign(dx) * push;
          b.x += sign(dx) * push;
        } else {
          const push = overlapY / 2 + 0.01;
          a.y -= sign(dy) * push;
          b.y += sign(dy) * push;
        }
      }
    }
    // In der ersten Hälfte ziehen die Orte ihre Marken sanft zurück
    if (round < ROUNDS / 2) {
      const pull = 0.04 * (1 - round / (ROUNDS / 2));
      points.forEach((point, index) => {
        point.x += (inputs[index]!.x - point.x) * pull;
        point.y += (inputs[index]!.y - point.y) * pull;
      });
    }
    points.forEach(keepInside);
    if (!overlapping && round >= ROUNDS / 2) break;
  }

  const markers: PlacedMarker[] = inputs.map((input, index) => {
    const point = points[index]!;
    return {
      id: input.id,
      x: round1(point.x),
      y: round1(point.y),
      anchorX: round1(input.x),
      anchorY: round1(input.y),
      moved: Math.hypot(point.x - input.x, point.y - input.y) > radius * 0.6,
    };
  });

  const fits =
    markers.every((marker, i) =>
      markers.every(
        (other, j) =>
          j <= i ||
          Math.max(Math.abs(other.x - marker.x), Math.abs(other.y - marker.y)) >= size + gap / 2,
      ),
    ) &&
    markers.every(
      (marker) =>
        marker.x >= minX - 0.5 &&
        marker.x <= maxX + 0.5 &&
        marker.y >= minY - 0.5 &&
        marker.y <= maxY + 0.5 &&
        blocked.every((area) => !intersects(markerRect(marker.x, marker.y, size), area)),
    );

  placeLabels(markers, inputs, options);
  return { markers, fits };
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

/** Schilder auf die erste freie Seite, sonst keins. */
function placeLabels(
  markers: PlacedMarker[],
  inputs: readonly MarkerInput[],
  { width, height, blocked, size, labelHeight, margin }: LayoutOptions,
) {
  const radius = size / 2;
  const obstacles: Rect[] = [
    ...blocked,
    ...markers.map((marker) => markerRect(marker.x, marker.y, size)),
    // Die Punkte der Orte bleiben sichtbar
    ...markers.map((marker) => markerRect(marker.anchorX, marker.anchorY, 10)),
  ];
  markers.forEach((marker, index) => {
    const labelWidth = inputs[index]!.labelWidth;
    if (labelWidth <= 0) return;
    const candidates: Rect[] = [
      { x: marker.x + radius + 4, y: marker.y - labelHeight / 2 },
      { x: marker.x - radius - 4 - labelWidth, y: marker.y - labelHeight / 2 },
      { x: marker.x - labelWidth / 2, y: marker.y + radius + 3 },
      { x: marker.x - labelWidth / 2, y: marker.y - radius - 3 - labelHeight },
      // Schräg daneben, wenn alle vier Seiten belegt sind
      { x: marker.x + radius * 0.5, y: marker.y + radius - 2 },
      { x: marker.x + radius * 0.5, y: marker.y - radius + 2 - labelHeight },
      { x: marker.x - radius * 0.5 - labelWidth, y: marker.y + radius - 2 },
      { x: marker.x - radius * 0.5 - labelWidth, y: marker.y - radius + 2 - labelHeight },
    ].map((corner) => ({ ...corner, width: labelWidth, height: labelHeight }));
    const free = candidates.find(
      (rect) =>
        rect.x >= margin &&
        rect.y >= margin &&
        rect.x + rect.width <= width - margin &&
        rect.y + rect.height <= height - margin &&
        obstacles.every(
          (obstacle, obstacleIndex) =>
            // Die eigene Marke darf das Schild berühren
            obstacleIndex === blocked.length + index || !intersects(rect, obstacle, 2),
        ),
    );
    if (free) {
      marker.label = {
        x: round1(free.x),
        y: round1(free.y),
        width: free.width,
        height: free.height,
      };
      obstacles.push(free);
    }
  });
}

/** Seiten, auf denen der Name einer Stadt neben ihrem Punkt stehen kann, in dieser Folge versucht */
export const CITY_SIDES = ['left', 'below', 'right', 'above'] as const;
export type CitySide = (typeof CITY_SIDES)[number];

/** Fläche des Stadtnamens auf einer Seite seines Punkts, mit `gap` Pixeln Abstand */
export function cityRect(
  point: { x: number; y: number },
  label: { width: number; height: number },
  gap: number,
  side: CitySide,
): Rect {
  const { width, height } = label;
  switch (side) {
    case 'left':
      return { x: point.x - gap - width, y: point.y - height / 2, width, height };
    case 'right':
      return { x: point.x + gap, y: point.y - height / 2, width, height };
    case 'below':
      return { x: point.x - width / 2, y: point.y + gap, width, height };
    case 'above':
      return { x: point.x - width / 2, y: point.y - gap - height, width, height };
  }
}

function overlapArea(a: Rect, b: Rect) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

/**
 * Wählt die Seite für den Namen einer Stadt ohne eigene Marke, etwa Dresden:
 * die erste, auf der der Name ganz auf der Bühne liegt und kein Ortsschild und
 * keine Figur berührt. Passt keine, die mit der kleinsten Überdeckung, damit der
 * Name nie fehlt. Ein Schild zu berühren wiegt schwerer als eine Figur, denn der
 * Name liegt über den Figuren, aber unter den Schildern.
 */
export function placeCityLabel(
  point: { x: number; y: number },
  label: { width: number; height: number },
  gap: number,
  stage: { width: number; height: number },
  obstacles: { signs: readonly Rect[]; figures: readonly Rect[] },
): CitySide {
  const covered = (rect: Rect, boxes: readonly Rect[]) =>
    boxes.reduce((sum, box) => sum + overlapArea(rect, box), 0);
  let best: { side: CitySide; cost: number } = { side: CITY_SIDES[0], cost: Infinity };
  for (const side of CITY_SIDES) {
    const rect = cityRect(point, label, gap, side);
    const outside =
      rect.x < 0 ||
      rect.y < 0 ||
      rect.x + rect.width > stage.width ||
      rect.y + rect.height > stage.height;
    const cost =
      (outside ? 1000 * stage.width * stage.height : 0) +
      1000 * covered(rect, obstacles.signs) +
      covered(rect, obstacles.figures);
    if (cost === 0) return side;
    if (cost < best.cost) best = { side, cost };
  }
  return best.side;
}
