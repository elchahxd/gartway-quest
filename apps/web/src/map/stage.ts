import { MAP } from './saxony-map.ts';

/** Rand der Bühne in Pixeln und Luft um Sachsen in Karteneinheiten. */
const MARGIN = 20;
const AIR = { left: 20, right: 24, top: 24, bottom: 20 };
/** So weit darf Sachsens Westrand unter die Lesefläche reichen (Pixel). */
const OVERLAP = 90;

export interface Projection {
  scale: number;
  viewBox: string;
  toScreen: (point: readonly [number, number]) => { left: number; top: number };
}

/** Rechnet den Ausschnitt so, dass Sachsen rechts neben der Lesefläche liegt. */
export function computeProjection(width: number, height: number, reservedLeft: number): Projection {
  const [x0, y0, x1, y1] = MAP.bounds;
  const boxWidth = x1 - x0 + AIR.left + AIR.right;
  const boxHeight = y1 - y0 + AIR.top + AIR.bottom;
  const reserve = reservedLeft > 0 ? Math.max(0, reservedLeft - OVERLAP) : 0;
  const freeWidth = Math.max(80, width - reserve - 2 * MARGIN);
  const freeHeight = Math.max(80, height - 2 * MARGIN);
  const scale = Math.min(freeWidth / boxWidth, freeHeight / boxHeight);
  const offsetX = reserve + MARGIN + (freeWidth - boxWidth * scale) / 2;
  const offsetY = MARGIN + (freeHeight - boxHeight * scale) / 2;
  const viewX = x0 - AIR.left - offsetX / scale;
  const viewY = y0 - AIR.top - offsetY / scale;
  return {
    scale,
    viewBox: `${viewX.toFixed(1)} ${viewY.toFixed(1)} ${(width / scale).toFixed(1)} ${(height / scale).toFixed(1)}`,
    toScreen: ([x, y]) => ({ left: (x - viewX) * scale, top: (y - viewY) * scale }),
  };
}
