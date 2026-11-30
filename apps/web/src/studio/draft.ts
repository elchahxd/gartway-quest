import { z } from 'zod';
import {
  MAX_COLLAGE_ITEMS,
  collageParams,
  normalizeItemIds,
  type CollageParams,
} from '@gartway-quest/shared/collage';

/** Was die Gruppe im Studio eingestellt hat. Nur Auswahl und Reglerwerte, kein Text. */
export interface StudioDraft {
  itemIds: string[];
  params: CollageParams;
}

export const INITIAL_PARAMS: CollageParams = {
  arrangement: 'mosaic',
  size: 3,
  mood: 'elbmorgen',
  seed: 1,
};

const storedDraft = z.strictObject({
  itemIds: z.array(z.string()).max(64),
  params: collageParams,
});

/** Am Anfang liegen alle Items der Kiste im Bild, höchstens so viele, wie hineinpassen. */
export function initialDraft(owned: readonly string[]): StudioDraft {
  return { itemIds: normalizeItemIds(owned).slice(0, MAX_COLLAGE_ITEMS), params: INITIAL_PARAMS };
}

/** Liest einen gespeicherten Entwurf. Items, die nicht (mehr) in der Kiste liegen, fallen weg. */
export function restoreDraft(json: string | undefined, owned: readonly string[]): StudioDraft {
  if (!json) return initialDraft(owned);
  try {
    const parsed = storedDraft.parse(JSON.parse(json));
    const available = new Set(owned);
    const itemIds = normalizeItemIds(parsed.itemIds.filter((id) => available.has(id))).slice(
      0,
      MAX_COLLAGE_ITEMS,
    );
    return itemIds.length > 0 ? { itemIds, params: parsed.params } : initialDraft(owned);
  } catch {
    return initialDraft(owned);
  }
}

/**
 * Nächster Startwert für „Neu mischen“. Fest berechnet statt zufällig, damit
 * dieselbe Folge von Schritten immer dieselben Bilder ergibt.
 */
export function nextSeed(seed: number): number {
  return (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 1) % 0x7fffffff || 1;
}

export function toggleItem(draft: StudioDraft, id: string): StudioDraft {
  const has = draft.itemIds.includes(id);
  if (has && draft.itemIds.length === 1) return draft;
  if (!has && draft.itemIds.length >= MAX_COLLAGE_ITEMS) return draft;
  const itemIds = has
    ? draft.itemIds.filter((entry) => entry !== id)
    : normalizeItemIds([...draft.itemIds, id]);
  return { ...draft, itemIds };
}
