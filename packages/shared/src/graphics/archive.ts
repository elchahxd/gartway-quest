import { GRAPHICS_VERSION, ITEM_GRAPHICS, ITEM_GRAPHICS_V1, type ItemGraphic } from './items.ts';

/**
 * Alle Grafikstände, die je in einem Bildbeitrag verwendet werden konnten.
 * Ändert sich eine Grafik sichtbar, steigt GRAPHICS_VERSION, und der alte
 * Stand bleibt hier unverändert erhalten. So wird ein freigegebener Beitrag
 * auch nach einem Inhaltsupdate genau so ausgeliefert, wie er entstand.
 */
const ARCHIVE: Record<number, Readonly<Record<string, ItemGraphic>>> = {
  1: ITEM_GRAPHICS_V1,
  [GRAPHICS_VERSION]: ITEM_GRAPHICS,
};

export function graphicsFor(version: number): Readonly<Record<string, ItemGraphic>> | undefined {
  return ARCHIVE[version];
}

export const GRAPHICS_VERSIONS: readonly number[] = Object.keys(ARCHIVE).map(Number);
