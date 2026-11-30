import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RENDERER_VERSION } from '@gartway-quest/shared/collage';
import { GRAPHICS_VERSION, ITEM_GRAPHICS } from '@gartway-quest/shared/graphics';
import { GROUP_FIGURES } from '@gartway-quest/shared/groups';
import { SUGGESTED_GROUP_NAMES } from '@gartway-quest/shared/teacher';

/**
 * Die Lasttests laufen in k6 und können die Konstanten der App nicht importieren. Sie
 * stehen deshalb als Kopie in tools/last/common.js. Dieser Test hält die Kopie aktuell.
 */
const source = readFileSync(join(import.meta.dirname, '../last/common.js'), 'utf8');

function literal(name: string): unknown {
  const match = new RegExp(`export const ${name} = (\\[[^\\]]*\\]|\\{[^}]*\\});`).exec(source);
  if (!match) throw new Error(`${name} fehlt in tools/last/common.js`);
  const json = match[1]!
    .replace(/'/g, '"')
    .replace(/(\w+):/g, '"$1":')
    .replace(/,(\s*[\]}])/g, '$1');
  return JSON.parse(json);
}

describe('Konstanten der Lasttests', () => {
  it('nennen sechs bekannte Items, sortiert', () => {
    const items = literal('ITEMS') as string[];
    expect(items).toHaveLength(6);
    expect([...items].sort()).toEqual(items);
    for (const item of items) expect(ITEM_GRAPHICS[item], item).toBeDefined();
  });

  it('verwenden den aktuellen Stand von Grafik und Renderer', () => {
    expect(literal('VERSIONS')).toEqual({ graphics: GRAPHICS_VERSION, renderer: RENDERER_VERSION });
  });

  it('kennen alle Figuren und nur Namen aus der Vorschlagsliste', () => {
    expect(literal('FIGURES')).toEqual([...GROUP_FIGURES]);
    for (const name of literal('GROUP_NAMES') as string[]) {
      expect(SUGGESTED_GROUP_NAMES, name).toContain(name);
    }
  });
});
