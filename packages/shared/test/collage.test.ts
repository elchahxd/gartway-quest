import { describe, expect, it } from 'vitest';
import {
  ARRANGEMENTS,
  MOODS,
  RENDERER_VERSION,
  collageInput,
  collageMetadata,
  describeCollage,
  normalizeItemIds,
  renderCollageSvg,
  type CollageInput,
} from '../src/collage/index.ts';
import { GRAPHICS_VERSIONS, graphicsFor } from '../src/graphics/archive.ts';
import { GRAPHICS_VERSION, ITEM_GRAPHICS } from '../src/graphics/items.ts';
import itemsJson from '../../../content/was-ist-saechsisch/items.json' with { type: 'json' };

const allItems = normalizeItemIds(Object.keys(ITEM_GRAPHICS));

function input(overrides: Partial<CollageInput['params']> = {}, itemIds = allItems): CollageInput {
  return {
    questId: 'was-ist-saechsisch',
    itemIds,
    params: { arrangement: 'mosaic', size: 3, mood: 'elbmorgen', seed: 4711, ...overrides },
    versions: { content: '1.0.0', graphics: GRAPHICS_VERSION, renderer: RENDERER_VERSION },
  };
}

/** Fingerabdruck eines Textes (cyrb53), genügt zum Erkennen jeder Änderung */
function sha(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}:${text.length}`;
}

describe('Collage-Renderer', () => {
  it('erzeugt aus derselben Eingabe bytegleich dasselbe SVG', () => {
    for (const arrangement of ARRANGEMENTS) {
      for (const mood of MOODS) {
        const a = renderCollageSvg(input({ arrangement, mood }));
        const b = renderCollageSvg(structuredClone(input({ arrangement, mood })));
        expect(a).toBe(b);
      }
    }
  });

  it('enthält jedes gewählte Item genau einmal und keine Schrift', () => {
    for (const arrangement of ARRANGEMENTS) {
      const svg = renderCollageSvg(input({ arrangement }));
      const placed = [...svg.matchAll(/data-item="([^"]+)"/g)].map((match) => match[1]);
      expect(placed.sort()).toEqual(allItems);
      expect(svg).not.toMatch(/<text|<tspan|<foreignObject|<image|href=/);
      expect(svg).not.toMatch(/was-ist-saechsisch/);
    }
  });

  it('ändert das Bild mit Anordnung, Stimmung, Größe und Startwert', () => {
    const base = renderCollageSvg(input());
    expect(renderCollageSvg(input({ arrangement: 'circle' }))).not.toBe(base);
    expect(renderCollageSvg(input({ mood: 'kobalt' }))).not.toBe(base);
    expect(renderCollageSvg(input({ size: 5 }))).not.toBe(base);
    expect(renderCollageSvg(input({ arrangement: 'scatter', seed: 1 }))).not.toBe(
      renderCollageSvg(input({ arrangement: 'scatter', seed: 2 })),
    );
  });

  it('nutzt die Farben der gewählten Stimmung', () => {
    expect(renderCollageSvg(input({ mood: 'erzgebirgsnacht' }))).toContain('fill="#14213f"/>');
    expect(renderCollageSvg(input({ mood: 'kobalt' }))).toContain('#1d4aa8');
    expect(renderCollageSvg(input({ mood: 'sandstein' }))).toContain('#e6cfa3');
    expect(renderCollageSvg(input({ mood: 'elbmorgen' }))).toContain('#2fa3b5');
  });

  it('hält jedes Item innerhalb der Zeichenfläche', () => {
    for (const arrangement of ARRANGEMENTS) {
      for (const size of [1, 3, 5]) {
        for (const count of [1, 2, 5, allItems.length]) {
          const svg = renderCollageSvg(input({ arrangement, size }, allItems.slice(0, count)));
          for (const match of svg.matchAll(
            /translate\(([\d.-]+) ([\d.-]+)\) rotate\([\d.-]+\) scale\(([\d.]+)\) translate\(-100 -100\)/g,
          )) {
            const [x, y, scale] = [Number(match[1]), Number(match[2]), Number(match[3])];
            const half = 100 * scale;
            expect(x - half).toBeGreaterThanOrEqual(-0.01);
            expect(y - half).toBeGreaterThanOrEqual(-0.01);
            expect(x + half).toBeLessThanOrEqual(1024.01);
            expect(y + half).toBeLessThanOrEqual(1024.01);
          }
        }
      }
    }
  });

  it('lehnt unsortierte Items, unbekannte Items und unbekannte Versionen ab', () => {
    expect(collageInput.safeParse(input({}, ['b', 'a'])).success).toBe(false);
    expect(() => renderCollageSvg(input({}, ['kein-item']))).toThrow('Unbekannte Items');
    expect(() =>
      renderCollageSvg({ ...input(), versions: { ...input().versions, graphics: 999 } }),
    ).toThrow('Grafikversion');
    expect(() =>
      renderCollageSvg({ ...input(), versions: { ...input().versions, renderer: 999 } }),
    ).toThrow('Rendererversion');
  });

  it('hat für jedes Item der Beispielquest eine Grafik', () => {
    expect(Object.keys(ITEM_GRAPHICS).sort()).toEqual(
      itemsJson.items.map((item) => item.id).sort(),
    );
  });

  it('bewahrt jeden Grafikstand auf', () => {
    expect(GRAPHICS_VERSIONS).toContain(GRAPHICS_VERSION);
    for (const version of GRAPHICS_VERSIONS) expect(graphicsFor(version)).toBeDefined();
  });

  it('bleibt für einen festgehaltenen Stand unverändert', () => {
    // Fingerabdrücke von Grafik- und Rendererversion 1. Ändert sich einer, muss
    // die Version steigen und der alte Stand im Archiv bleiben.
    const fingerprints = Object.fromEntries(
      ARRANGEMENTS.map((arrangement) => {
        const old = input({ arrangement });
        return [
          arrangement,
          sha(renderCollageSvg({ ...old, versions: { ...old.versions, graphics: 1 } })),
        ];
      }),
    );
    expect(fingerprints).toMatchSnapshot();
  });

  it('bleibt für Grafikstand 2 unverändert', () => {
    const fingerprints = Object.fromEntries(
      ARRANGEMENTS.map((arrangement) => {
        const current = input({ arrangement });
        return [
          arrangement,
          sha(renderCollageSvg({ ...current, versions: { ...current.versions, graphics: 2 } })),
        ];
      }),
    );
    expect(fingerprints).toMatchSnapshot();
  });
});

describe('Metadaten eines Bildbeitrags', () => {
  it('beschreiben Erzeugung, Items, Regler und Versionen ohne Gruppenbezeichnung', () => {
    const metadata = describeCollage(
      input(),
      '0193a5b0-7e1c-7000-8000-000000000001',
      new Date('2026-11-28T10:00:00Z'),
    );
    expect(collageMetadata.parse(metadata)).toEqual(metadata);
    expect(metadata).toMatchObject({
      generation: 'item-collage',
      items: allItems,
      image: { format: 'png', width: 2048, height: 2048 },
      preview: { format: 'webp', width: 512, height: 512 },
      versions: { content: '1.0.0', graphics: GRAPHICS_VERSION, renderer: RENDERER_VERSION },
    });
    expect(Object.keys(metadata).sort()).toEqual(
      [
        'createdAt',
        'generation',
        'id',
        'image',
        'items',
        'license',
        'params',
        'preview',
        'questId',
        'versions',
      ].sort(),
    );
  });
});
