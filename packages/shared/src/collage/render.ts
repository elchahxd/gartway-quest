import { graphicsFor } from '../graphics/archive.ts';
import type { ItemGraphic } from '../graphics/items.ts';
import {
  COLLAGE_SIZE,
  RENDERER_VERSION,
  collageInput,
  type CollageInput,
  type Mood,
} from './params.ts';

/**
 * Collage-Renderer. Eine reine Funktion: Aus sortierten Items, Reglerwerten,
 * Startwert und den Versionen von Inhalt, Grafik und Renderer entsteht ein
 * kanonisches SVG. Dieselbe Eingabe ergibt bytegleich dasselbe SVG, im
 * Browser wie auf dem Server. Das Bild enthält keine Schrift und keine Namen.
 */

export interface Palette {
  sky: string;
  back: string;
  middle: string;
  front: string;
  accent: string;
  tile: string;
  ring: string;
}

/** Farben je Stimmung, auch für die Auswahl im Studio */
export const MOOD_PALETTES: Record<Mood, Palette> = {
  elbmorgen: {
    sky: '#e3f2f5',
    back: '#bfe0e6',
    middle: '#8fcad3',
    front: '#f3e4c8',
    accent: '#2fa3b5',
    tile: '#fdfdf8',
    ring: '#f2b632',
  },
  erzgebirgsnacht: {
    sky: '#14213f',
    back: '#1f3266',
    middle: '#2a447f',
    front: '#eef2f8',
    accent: '#f2b632',
    tile: '#fdf6e3',
    ring: '#f2b632',
  },
  sandstein: {
    sky: '#f6ead3',
    back: '#e6cfa3',
    middle: '#d6b27a',
    front: '#b08752',
    accent: '#fffaf0',
    tile: '#fffaf0',
    ring: '#8d6a36',
  },
  kobalt: {
    sky: '#f8fafd',
    back: '#dbe5f6',
    middle: '#1d4aa8',
    front: '#0f2659',
    accent: '#1d4aa8',
    tile: '#ffffff',
    ring: '#1d4aa8',
  },
};

const SHADOW = '#14213f';

/** Feste Schreibweise für Zahlen, damit das SVG überall bytegleich ist */
function n(value: number): string {
  const fixed = Number(value.toFixed(2));
  return Object.is(fixed, -0) ? '0' : String(fixed);
}

/** Zufallszahlen aus einem festen Startwert (mulberry32) */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Eine Papierfläche mit Schatten nach rechts unten, Licht von links oben */
function paper(d: string, fill: string, depth = 8): string {
  return (
    `<path d="${d}" fill="${SHADOW}" opacity="0.16" transform="translate(${n(depth * 0.6)} ${n(depth)})"/>` +
    `<path d="${d}" fill="${fill}"/>`
  );
}

/** Wellige Papierkante quer über das Bild */
function hills(baseline: number, amplitude: number, phase: number): string {
  const steps = 8;
  const width = COLLAGE_SIZE / steps;
  let d = `M0 ${n(baseline)}`;
  for (let i = 0; i < steps; i += 1) {
    const x = (i + 1) * width;
    const y = baseline - amplitude * Math.sin((i + 1 + phase) * 1.3);
    d += ` Q${n(x - width / 2)} ${n(y - amplitude * 0.6)} ${n(x)} ${n(y)}`;
  }
  return `${d} L${COLLAGE_SIZE} ${COLLAGE_SIZE} L0 ${COLLAGE_SIZE} Z`;
}

function background(mood: Mood, palette: Palette, next: () => number): string {
  let out = `<rect width="${COLLAGE_SIZE}" height="${COLLAGE_SIZE}" fill="${palette.sky}"/>`;
  if (mood === 'erzgebirgsnacht') {
    for (let i = 0; i < 26; i += 1) {
      const x = 30 + next() * (COLLAGE_SIZE - 60);
      const y = 30 + next() * 420;
      out += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(2 + next() * 3)}" fill="${palette.accent}" opacity="0.75"/>`;
    }
  } else if (mood === 'elbmorgen') {
    out += `<circle cx="790" cy="190" r="92" fill="#fff6d8"/>`;
  } else if (mood === 'kobalt') {
    for (let i = 0; i < 4; i += 1) {
      const y = 120 + i * 70;
      out += `<path d="M60 ${y} C260 ${y - 60} 460 ${y + 60} 660 ${y} S964 ${y - 40} 964 ${y}" fill="none" stroke="${palette.back}" stroke-width="10" stroke-linecap="round"/>`;
    }
  }
  out += paper(hills(560, 40, 0.3), palette.back, 10);
  if (mood === 'elbmorgen') {
    out += paper(
      `M0 700 C240 650 520 760 1024 690 L1024 760 C620 820 300 740 0 790 Z`,
      palette.accent,
      6,
    );
    out += `<path d="M120 712 C300 690 460 740 640 726" fill="none" stroke="#f4ffff" stroke-width="6" stroke-linecap="round" opacity="0.8"/>`;
  } else {
    out += paper(hills(700, 30, 2.1), palette.middle, 10);
  }
  out += paper(hills(860, 22, 4.2), palette.front, 12);
  if (mood === 'sandstein') {
    for (let i = 0; i < 3; i += 1) {
      const y = 900 + i * 34;
      out += `<path d="M0 ${y} C300 ${y - 14} 700 ${y + 14} 1024 ${y}" fill="none" stroke="${palette.middle}" stroke-width="5" opacity="0.7"/>`;
    }
  }
  return out;
}

interface Placement {
  id: string;
  x: number;
  y: number;
  scale: number;
  rotate: number;
}

function item(graphic: ItemGraphic, place: Placement): string {
  return `<g transform="translate(${n(place.x)} ${n(place.y)}) rotate(${n(place.rotate)}) scale(${n(place.scale)}) translate(-100 -100)">${graphic.svg}</g>`;
}

const SIZE_FACTORS = [0.7, 0.85, 1, 1.15, 1.3] as const;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** Hält ein Item mit seiner halben Breite innerhalb der Zeichenfläche. */
function inside(place: Placement): Placement {
  // Mit dem Maßstab rechnen, der im SVG steht, damit die Rundung nichts hinausschiebt.
  const scale = Number(place.scale.toFixed(2));
  const half = 100 * scale;
  return {
    ...place,
    scale,
    x: clamp(place.x, half, COLLAGE_SIZE - half),
    y: clamp(place.y, half, COLLAGE_SIZE - half),
  };
}

function mosaic(ids: string[], factor: number, next: () => number, palette: Palette) {
  const columns = Math.ceil(Math.sqrt(ids.length));
  const rows = Math.ceil(ids.length / columns);
  const cell = Math.min(820 / columns, 820 / rows);
  const left = (COLLAGE_SIZE - cell * columns) / 2;
  const top = (COLLAGE_SIZE - cell * rows) / 2;
  const tile = cell * clamp(0.78 * factor, 0.6, 0.94);
  let tiles = '';
  const places = ids.map((id, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = left + cell * (column + 0.5);
    const y = top + cell * (row + 0.5);
    const rotate = (next() - 0.5) * 6;
    const half = tile / 2;
    tiles += `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rotate)})">${paper(
      `M${n(-half)} ${n(-half + 14)} Q${n(-half)} ${n(-half)} ${n(-half + 14)} ${n(-half)} L${n(half - 14)} ${n(-half)} Q${n(half)} ${n(-half)} ${n(half)} ${n(-half + 14)} L${n(half)} ${n(half - 14)} Q${n(half)} ${n(half)} ${n(half - 14)} ${n(half)} L${n(-half + 14)} ${n(half)} Q${n(-half)} ${n(half)} ${n(-half)} ${n(half - 14)} Z`,
      palette.tile,
      7,
    )}</g>`;
    return { id, x, y, scale: (tile * 1.02) / 200, rotate };
  });
  return { underlay: tiles, places };
}

function ring(center: number, radius: number, colour: string, width: number): string {
  return (
    `<circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="${SHADOW}" stroke-width="${width}" opacity="0.14" transform="translate(5 8)"/>` +
    `<circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="${colour}" stroke-width="${width}"/>`
  );
}

function circle(ids: string[], factor: number, next: () => number, palette: Palette) {
  const center = COLLAGE_SIZE / 2;
  if (ids.length === 1) {
    return {
      underlay: ring(center, 300, palette.ring, 18),
      places: [{ id: ids[0]!, x: center, y: center, scale: clamp(2 * factor, 1, 2.4), rotate: 0 }],
    };
  }
  // Bis acht Items liegt ein Ring, darüber ein zweiter, innerer Ring.
  const outerCount = ids.length <= 8 ? ids.length : Math.ceil(ids.length * 0.62);
  const rings = [
    { radius: ids.length <= 8 ? 320 : 380, members: ids.slice(0, outerCount) },
    { radius: 170, members: ids.slice(outerCount) },
  ].filter((entry) => entry.members.length > 0);
  let underlay = '';
  const places: Placement[] = [];
  rings.forEach((entry, ringIndex) => {
    underlay += ring(center, entry.radius, palette.ring, ringIndex === 0 ? 18 : 12);
    const room = (2 * Math.PI * entry.radius) / entry.members.length;
    const largest = ringIndex === 0 ? 1.2 : 0.85;
    const scale = clamp((room * 0.95 * factor) / 200, 0.45, largest * factor);
    const offset = ringIndex === 0 ? -Math.PI / 2 : -Math.PI / 2 + Math.PI / entry.members.length;
    entry.members.forEach((id, index) => {
      const angle = offset + (index * 2 * Math.PI) / entry.members.length;
      places.push(
        inside({
          id,
          x: center + entry.radius * Math.cos(angle),
          y: center + entry.radius * Math.sin(angle),
          scale,
          rotate: (next() - 0.5) * 12,
        }),
      );
    });
  });
  return { underlay, places };
}

function layers(ids: string[], factor: number, next: () => number, palette: Palette) {
  // Drei Ebenen wie in einem Pop-up-Buch: hinten klein, vorn groß.
  const rows = [
    { y: 400, scale: 0.85, strip: palette.back },
    { y: 630, scale: 1.05, strip: palette.middle },
    { y: 870, scale: 1.25, strip: palette.front },
  ];
  const groups: string[][] = [[], [], []];
  ids.forEach((id, index) => groups[index % 3]!.push(id));
  let underlay = '';
  const places: Placement[] = [];
  rows.forEach((row, rowIndex) => {
    const members = groups[rowIndex]!;
    if (members.length === 0) return;
    underlay += paper(
      `M30 ${row.y + 30} Q512 ${row.y} 994 ${row.y + 30} L994 ${row.y + 86} Q512 ${row.y + 60} 30 ${row.y + 86} Z`,
      row.strip,
      8,
    );
    const step = (COLLAGE_SIZE - 80) / members.length;
    // Breite je Item begrenzt die Größe, leicht überlappend wie aufgestellte Papierfiguren
    const scale = clamp(Math.min(row.scale * factor, (step * 1.08) / 200), 0.4, 1.6);
    members.forEach((id, index) => {
      places.push(
        inside({
          id,
          x: 40 + step * (index + 0.5),
          y: row.y - 40 * scale + (next() - 0.5) * 14,
          scale,
          rotate: (next() - 0.5) * 8,
        }),
      );
    });
  });
  return { underlay, places };
}

function scatter(ids: string[], factor: number, next: () => number) {
  const placed: Placement[] = [];
  const base = clamp((1.5 - ids.length * 0.04) * factor, 0.5, 1.6);
  for (const id of ids) {
    const scale = base * (0.85 + next() * 0.3);
    let best: Placement | undefined;
    let bestDistance = -1;
    // Mehrere Kandidaten, der mit dem größten Abstand zu den anderen gewinnt.
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const candidate = inside({
        id,
        x: 110 + next() * (COLLAGE_SIZE - 220),
        y: 140 + next() * (COLLAGE_SIZE - 260),
        scale,
        rotate: (next() - 0.5) * 50,
      });
      const distance = placed.reduce(
        (min, other) => Math.min(min, Math.hypot(other.x - candidate.x, other.y - candidate.y)),
        Number.POSITIVE_INFINITY,
      );
      if (distance > bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    }
    placed.push(best!);
  }
  return { underlay: '', places: placed };
}

export class CollageError extends Error {}

/** Erzeugt das kanonische SVG. Wirft bei unbekannten Versionen oder Items. */
export function renderCollageSvg(raw: CollageInput): string {
  const input = collageInput.parse(raw);
  if (input.versions.renderer !== RENDERER_VERSION) {
    throw new CollageError(`Rendererversion ${input.versions.renderer} ist nicht vorhanden.`);
  }
  const graphics = graphicsFor(input.versions.graphics);
  if (!graphics) {
    throw new CollageError(`Grafikversion ${input.versions.graphics} ist nicht vorhanden.`);
  }
  const missing = input.itemIds.filter((id) => !graphics[id]);
  if (missing.length > 0) throw new CollageError(`Unbekannte Items: ${missing.join(', ')}`);

  const { arrangement, mood, size, seed } = input.params;
  const palette = MOOD_PALETTES[mood];
  const next = random(seed);
  const factor = SIZE_FACTORS[size - 1]!;
  const layout =
    arrangement === 'mosaic'
      ? mosaic(input.itemIds, factor, next, palette)
      : arrangement === 'circle'
        ? circle(input.itemIds, factor, next, palette)
        : arrangement === 'layers'
          ? layers(input.itemIds, factor, next, palette)
          : scatter(input.itemIds, factor, next);

  const body =
    background(mood, palette, random(seed ^ 0x5bd1e995)) +
    layout.underlay +
    layout.places
      .map((place) => `<g data-item="${place.id}">${item(graphics[place.id]!, place)}</g>`)
      .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COLLAGE_SIZE} ${COLLAGE_SIZE}" ` +
    `width="${COLLAGE_SIZE}" height="${COLLAGE_SIZE}" data-renderer="${RENDERER_VERSION}" ` +
    `data-arrangement="${arrangement}" data-mood="${mood}">${body}</svg>`
  );
}

/** Hintergrund einer Stimmung ohne Items, etwa für Übersichten und das Übergabepaket. */
export function collageBackgroundSvg(mood: Mood, seed = 2026): string {
  const body = background(mood, MOOD_PALETTES[mood], random(seed ^ 0x5bd1e995));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COLLAGE_SIZE} ${COLLAGE_SIZE}" ` +
    `width="${COLLAGE_SIZE}" height="${COLLAGE_SIZE}">${body}</svg>`
  );
}
