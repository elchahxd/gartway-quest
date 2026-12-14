// @vitest-environment node
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ILLUSTRATION_DIR,
  buildIllustrations,
  manifestText,
  type Manifest,
} from '../scripts/illustrations.tsx';

const onDisk = JSON.parse(
  readFileSync(join(ILLUSTRATION_DIR, 'manifest.json'), 'utf8'),
) as Manifest;

describe('Illustrationen', () => {
  // Alle Bildstellen neu zeichnen und mit SVGO verkleinern dauert unter Last, etwa im
  // vollen Lauf unter Windows, länger als die üblichen fünf Sekunden.
  it('Manifest und Dateien sind auf dem Stand der Zeichnungen', { timeout: 30_000 }, () => {
    const { files, manifest } = buildIllustrations(onDisk);
    expect(manifestText(manifest)).toBe(
      readFileSync(join(ILLUSTRATION_DIR, 'manifest.json'), 'utf8'),
    );
    for (const [file, svg] of files) {
      const path = join(ILLUSTRATION_DIR, file.replace('/illustrationen/', ''));
      expect(
        readFileSync(path, 'utf8'),
        `${file} ist veraltet, neu erzeugen mit pnpm --filter @gartway-quest/web illustrations`,
      ).toBe(svg);
    }
  });

  it('alle SVG zusammen sind höchstens 1,5 MB groß', () => {
    const bytes = Object.values(onDisk.slots)
      .filter((entry) => entry.file.endsWith('.svg'))
      .reduce(
        (sum, entry) =>
          sum + statSync(join(ILLUSTRATION_DIR, entry.file.replace('/illustrationen/', ''))).size,
        0,
      );
    expect(bytes).toBeLessThan(1.5 * 1024 * 1024);
  });

  it('jede Bildstelle hat Datei, Maße und Alternativtext in beiden Fassungen', () => {
    const kinds = new Set<string>();
    for (const [slot, entry] of Object.entries(onDisk.slots)) {
      kinds.add(entry.kind);
      expect(entry.file, slot).toMatch(
        /^\/illustrationen\/[a-z]+\/[a-z0-9-]+\.(svg|webp|avif|png)$/,
      );
      expect(entry.width, slot).toBeGreaterThan(0);
      expect(entry.alt.standard.length, slot).toBeGreaterThan(10);
      expect(entry.alt.plain.length, slot).toBeGreaterThan(3);
    }
    expect([...kinds].sort()).toEqual(['collage', 'figure', 'item', 'puzzle', 'scene']);
    expect(Object.keys(onDisk.slots).filter((slot) => slot.startsWith('item-'))).toHaveLength(16);
    expect(Object.keys(onDisk.slots).filter((slot) => slot.startsWith('figure-'))).toHaveLength(6);
  });

  // Zeichnet wie der erste Test alle Bildstellen neu
  it(
    'eine Rastergrafik im Manifest bleibt beim neuen Erzeugen erhalten',
    { timeout: 30_000 },
    () => {
      const replaced: Manifest = {
        ...onDisk,
        slots: {
          ...onDisk.slots,
          'scene-bastei': {
            ...onDisk.slots['scene-bastei']!,
            file: '/illustrationen/szenen/scene-bastei.webp',
          },
        },
      };
      const { manifest, files } = buildIllustrations(replaced);
      expect(manifest.slots['scene-bastei']!.file).toBe('/illustrationen/szenen/scene-bastei.webp');
      expect(files.has('/illustrationen/szenen/scene-bastei.svg')).toBe(false);
    },
  );
});
