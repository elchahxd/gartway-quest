import { useCallback } from 'react';
import { ARRANGEMENT_NAMES, MOOD_NAMES, type CollageParams } from '@gartway-quest/shared/collage';
import type { ContentPackage } from '@gartway-quest/shared/content';
import { useText } from '../content/text.ts';

/** Größe der Items in den fünf Stufen des Studios */
export const SIZE_NAMES = ['sehr klein', 'klein', 'mittel', 'groß', 'sehr groß'] as const;

/** Aufzählung mit „und“ vor dem letzten Namen */
function listOf(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} und ${names.at(-1)}`;
}

/**
 * Beschreibung einer Collage, gleich im Studio, im Lehrkräftebereich und auf
 * der Galeriewand: die Items mit Namen, dazu Anordnung, Größe und Stimmung.
 * Kennt die Ansicht einen Namen nicht, nennt sie die Zahl der Items. Fehlen
 * die Reglerwerte noch, etwa solange die Wand die Angaben zum Bild lädt,
 * nennt sie nur die Items.
 */
export function describeCollage(names: string[], count: number, params?: CollageParams): string {
  const items =
    count > 0 && names.length === count
      ? listOf(names)
      : `${count} ${count === 1 ? 'Item' : 'Items'}`;
  const design = params
    ? ` Anordnung ${ARRANGEMENT_NAMES[params.arrangement]}, Größe ${SIZE_NAMES[params.size - 1]}, Stimmung ${MOOD_NAMES[params.mood]}.`
    : '';
  return `Item-Collage mit ${items}.${design}`;
}

/**
 * Beschreibt Collagen mit den Namen aus dem Paket in der gewählten
 * Sprachfassung. Die Items stehen in der Reihenfolge des Pakets, damit
 * dieselbe Collage überall gleich klingt, gleich in welcher Folge sie
 * gewählt wurden.
 */
export function useCollageDescription(pkg: ContentPackage | undefined) {
  const pick = useText();
  return useCallback(
    (itemIds: readonly string[], params?: CollageParams) => {
      const names = (pkg?.items ?? [])
        .filter((item) => itemIds.includes(item.id))
        .map((item) => pick(item.name));
      return describeCollage(names, itemIds.length, params);
    },
    [pkg, pick],
  );
}
