import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { optimize } from 'svgo';
import { MOODS, MOOD_NAMES, collageBackgroundSvg } from '@gartway-quest/shared/collage';
import type { ContentPackage, Text } from '@gartway-quest/shared/content';
import { ITEM_GRAPHICS, itemSvg } from '@gartway-quest/shared/graphics';
import { GROUP_FIGURES, GROUP_FIGURE_NAMES } from '@gartway-quest/shared/groups';
import { buildPackages } from '../plugins/content-packages.ts';
import { FigureImage } from '../src/graphics/figures.tsx';
import { PUZZLE_ART } from '../src/graphics/puzzles.tsx';
import { SCENE_ART } from '../src/graphics/scenes/index.tsx';

/**
 * Schreibt jede Bildstelle als optimierte SVG-Datei nach
 * `public/illustrationen/` und das Manifest `manifest.json`. Bildstellen, die im
 * Manifest auf eine Rastergrafik zeigen, bleiben dabei unverändert.
 *
 *   pnpm --filter @gartway-quest/web illustrations
 */
export type SlotKind = 'scene' | 'puzzle' | 'item' | 'figure' | 'collage';

export interface SlotEntry {
  kind: SlotKind;
  file: string;
  width: number;
  height: number;
  alt: Text;
  /** Darf durch eine Rastergrafik ersetzt werden. Collage-Hintergründe nicht, sie gehören zum Renderer. */
  replaceable: boolean;
  /** Bei Szenen optional drei Rasterebenen statt einer Datei */
  layers?: { back: string; middle: string; front: string };
}

export interface Manifest {
  version: 1;
  slots: Record<string, SlotEntry>;
}

const webRoot = fileURLToPath(new URL('..', import.meta.url));
export const ILLUSTRATION_DIR = join(webRoot, 'public', 'illustrationen');
const contentRoot = fileURLToPath(new URL('../../../content', import.meta.url));

/** Variablen des Standardthemas, damit die Dateien auch ohne die App ihre Farben haben */
function themeStyle(): string {
  const tokens = readFileSync(join(webRoot, 'src', 'design', 'tokens.css'), 'utf8');
  const root = /:root\s*\{([\s\S]*?)\n\}/.exec(tokens)?.[1] ?? '';
  const variables = [...root.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)]
    .filter(([, name]) => !name!.startsWith('--shadow') && !name!.startsWith('--font'))
    .map(([, name, value]) => `${name}:${value!.trim()}`);
  return `svg{${variables.join(';')}}`;
}

function svgOf(viewBox: string, body: string, style = ''): string {
  const css = style ? `<style>${style}</style>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${css}${body}</svg>`;
}

/** Rendert SVG-Elemente im Zusammenhang eines <svg>, damit React sie richtig erkennt. */
function markup(node: ReactNode): string {
  return renderToStaticMarkup(<svg>{node}</svg>).replace(/^<svg>|<\/svg>$/g, '');
}

function optimized(svg: string): string {
  return optimize(svg, {
    multipass: true,
    plugins: [
      {
        name: 'preset-default',
        params: { overrides: { inlineStyles: false, cleanupIds: false } },
      },
    ],
  }).data;
}

function altOf(pkg: ContentPackage, slot: string): Text {
  for (const place of pkg.places) {
    if (place.scene.slot === slot) return place.scene.alt;
    for (const station of place.stations) {
      for (const game of station.minigames) {
        if (game.format === 'puzzle' && game.image.slot === slot) return game.image.alt;
      }
    }
  }
  const item = pkg.items.find((entry) => entry.image.slot === slot);
  if (item) return item.image.alt;
  throw new Error(`Kein Alternativtext für ${slot} im Inhaltspaket.`);
}

export function buildIllustrations(previous?: Manifest) {
  const pkg = buildPackages(contentRoot).map(
    (entry) => JSON.parse(entry.body) as ContentPackage,
  )[0]!;
  const style = themeStyle();
  const files = new Map<string, string>();
  const slots: Record<string, SlotEntry> = {};

  const add = (slot: string, entry: Omit<SlotEntry, 'file'>, folder: string, svg: string) => {
    const kept = previous?.slots[slot];
    if (kept && entry.replaceable && (kept.layers || !kept.file.endsWith('.svg'))) {
      slots[slot] = { ...kept, alt: entry.alt };
      return;
    }
    const file = `/illustrationen/${folder}/${slot}.svg`;
    files.set(file, optimized(svg));
    slots[slot] = { ...entry, file };
  };

  for (const [placeId, art] of Object.entries(SCENE_ART)) {
    const slot = `scene-${placeId}`;
    const [, , width, height] = art.viewBox.split(' ').map(Number) as [
      number,
      number,
      number,
      number,
    ];
    const body = markup(
      <>
        <g data-ebene="hinten">{art.back}</g>
        <g data-ebene="mitte">{art.middle}</g>
        <g data-ebene="vorn">{art.front}</g>
      </>,
    );
    add(
      slot,
      { kind: 'scene', width, height, alt: altOf(pkg, slot), replaceable: true },
      'szenen',
      svgOf(art.viewBox, body, style),
    );
  }
  for (const [slot, art] of Object.entries(PUZZLE_ART)) {
    add(
      slot,
      {
        kind: 'puzzle',
        width: art.width,
        height: art.height,
        alt: altOf(pkg, slot),
        replaceable: true,
      },
      'puzzles',
      // Eine Datei zeichnet das Bild einmal, die IDs bleiben, wie sie heißen
      svgOf(`0 0 ${art.width} ${art.height}`, markup(art.draw((name) => name)), style),
    );
  }
  for (const id of Object.keys(ITEM_GRAPHICS).sort()) {
    const slot = `item-${id}`;
    add(
      slot,
      { kind: 'item', width: 200, height: 200, alt: altOf(pkg, slot), replaceable: true },
      'items',
      itemSvg(id),
    );
  }
  for (const figure of GROUP_FIGURES) {
    const name = GROUP_FIGURE_NAMES[figure];
    const inner = renderToStaticMarkup(<FigureImage figure={figure} />).replace(
      /^<svg[^>]*>|<\/svg>$/g,
      '',
    );
    add(
      `figure-${figure}`,
      {
        kind: 'figure',
        width: 64,
        height: 64,
        alt: { standard: `Gruppenfigur ${name} als Papierschnitt`, plain: `Figur ${name}` },
        replaceable: true,
      },
      'figuren',
      svgOf('0 0 64 64', inner),
    );
  }
  for (const mood of MOODS) {
    add(
      `collage-${mood}`,
      {
        kind: 'collage',
        width: 1024,
        height: 1024,
        alt: {
          standard: `Hintergrund der Collage in der Stimmung ${MOOD_NAMES[mood]}, drei Papierebenen ohne Items`,
          plain: `Hintergrund für das Bild, Stimmung ${MOOD_NAMES[mood]}`,
        },
        replaceable: false,
      },
      'collage',
      collageBackgroundSvg(mood),
    );
  }
  const manifest: Manifest = { version: 1, slots };
  return { files, manifest };
}

export function manifestText(manifest: Manifest): string {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

function readPrevious(): Manifest | undefined {
  try {
    return JSON.parse(readFileSync(join(ILLUSTRATION_DIR, 'manifest.json'), 'utf8')) as Manifest;
  } catch {
    return undefined;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { files, manifest } = buildIllustrations(readPrevious());
  for (const [file, svg] of files) {
    const target = join(ILLUSTRATION_DIR, file.replace('/illustrationen/', ''));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, svg);
  }
  writeFileSync(join(ILLUSTRATION_DIR, 'manifest.json'), manifestText(manifest));
  const bytes = [...files.values()].reduce((sum, svg) => sum + Buffer.byteLength(svg), 0);
  console.warn(
    `${Object.keys(manifest.slots).length} Bildstellen, ${files.size} SVG-Dateien, ${(bytes / 1024).toFixed(0)} KB`,
  );
}
