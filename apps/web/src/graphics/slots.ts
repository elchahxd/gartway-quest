import manifestJson from '../../public/illustrationen/manifest.json';

/**
 * Bildstellen aus `public/illustrationen/manifest.json`. Zeigt eine Bildstelle dort
 * auf eine Rastergrafik (WebP, AVIF oder PNG) oder auf drei Rasterebenen, nutzt
 * die App diese statt der eingebauten Zeichnung. So lässt sich eine Bildstelle
 * ohne Änderung am Programmcode austauschen.
 */
export interface SlotEntry {
  kind: 'scene' | 'puzzle' | 'item' | 'figure' | 'collage';
  file: string;
  width: number;
  height: number;
  alt: { standard: string; plain: string };
  replaceable: boolean;
  layers?: { back: string; middle: string; front: string };
}

export const ILLUSTRATIONS = manifestJson as { version: 1; slots: Record<string, SlotEntry> };

const RASTER = /\.(webp|avif|png)$/i;

/** Rastergrafik einer Bildstelle, falls das Manifest eine nennt */
export function rasterFor(slot: string): SlotEntry | undefined {
  const entry = ILLUSTRATIONS.slots[slot];
  if (!entry?.replaceable) return undefined;
  return entry.layers || RASTER.test(entry.file) ? entry : undefined;
}
