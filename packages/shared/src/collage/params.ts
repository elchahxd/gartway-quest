import { z } from 'zod';
import { contentId } from '../events/schema.ts';

/** Steigt bei jeder Änderung, die das Bild verändert. Ältere Fassungen bleiben erhalten. */
export const RENDERER_VERSION = 1;

/** Kantenlänge der Zeichenfläche des kanonischen SVG */
export const COLLAGE_SIZE = 1024;
/** Maße des maßgeblichen PNG und der WebP-Vorschau */
export const PNG_SIZE = 2048;
export const PREVIEW_SIZE = 512;
export const MAX_COLLAGE_ITEMS = 16;

export const ARRANGEMENTS = ['mosaic', 'circle', 'layers', 'scatter'] as const;
export type Arrangement = (typeof ARRANGEMENTS)[number];
export const ARRANGEMENT_NAMES: Record<Arrangement, string> = {
  mosaic: 'Mosaik',
  circle: 'Kreis',
  layers: 'Schichten',
  scatter: 'Streuung',
};

export const MOODS = ['elbmorgen', 'erzgebirgsnacht', 'sandstein', 'kobalt'] as const;
export type Mood = (typeof MOODS)[number];
export const MOOD_NAMES: Record<Mood, string> = {
  elbmorgen: 'Elbmorgen',
  erzgebirgsnacht: 'Erzgebirgsnacht',
  sandstein: 'Sandstein',
  kobalt: 'Kobalt',
};

/** Reglerwerte des Studios. Der Startwert macht die Streuung wiederholbar. */
export const collageParams = z.strictObject({
  arrangement: z.enum(ARRANGEMENTS),
  /** Größe der Items in fünf Stufen */
  size: z.int().min(1).max(5),
  mood: z.enum(MOODS),
  seed: z.int().min(0).max(0x7fffffff),
});
export type CollageParams = z.infer<typeof collageParams>;

export const collageVersions = z.strictObject({
  content: z.string().regex(/^\d+\.\d+\.\d+$/),
  graphics: z.int().positive(),
  renderer: z.int().positive(),
});
export type CollageVersions = z.infer<typeof collageVersions>;

/**
 * Alles, woraus ein Bild entsteht. Die Items sind sortiert und eindeutig, so
 * führt dieselbe Auswahl immer zu derselben Eingabe.
 */
export const collageInput = z
  .strictObject({
    questId: contentId,
    itemIds: z.array(contentId).min(1).max(MAX_COLLAGE_ITEMS),
    params: collageParams,
    versions: collageVersions,
  })
  .refine((input) => input.itemIds.every((id, index, all) => index === 0 || all[index - 1]! < id), {
    message: 'Die Items müssen sortiert und eindeutig sein.',
    path: ['itemIds'],
  });
export type CollageInput = z.infer<typeof collageInput>;

/** Sortiert und entfernt doppelte Items. */
export function normalizeItemIds(ids: Iterable<string>): string[] {
  return [...new Set(ids)].sort();
}

export const collageMetadata = z.strictObject({
  id: z.uuid(),
  createdAt: z.iso.datetime({ offset: true }),
  generation: z.literal('item-collage'),
  questId: contentId,
  items: z.array(contentId),
  params: collageParams,
  versions: collageVersions,
  image: z.strictObject({
    format: z.literal('png'),
    width: z.literal(PNG_SIZE),
    height: z.literal(PNG_SIZE),
  }),
  preview: z.strictObject({
    format: z.literal('webp'),
    width: z.literal(PREVIEW_SIZE),
    height: z.literal(PREVIEW_SIZE),
  }),
  license: z.literal('CC-BY-SA-4.0'),
});
export type CollageMetadata = z.infer<typeof collageMetadata>;

/** Metadaten eines Bildbeitrags. Keine Gruppenbezeichnung, keine Namen. */
export function describeCollage(input: CollageInput, id: string, createdAt: Date): CollageMetadata {
  return collageMetadata.parse({
    id,
    createdAt: createdAt.toISOString(),
    generation: 'item-collage',
    questId: input.questId,
    items: input.itemIds,
    params: input.params,
    versions: input.versions,
    image: { format: 'png', width: PNG_SIZE, height: PNG_SIZE },
    preview: { format: 'webp', width: PREVIEW_SIZE, height: PREVIEW_SIZE },
    license: 'CC-BY-SA-4.0',
  });
}

/** Je Gruppe höchstens so viele Bildbeiträge, damit die Freigabe überschaubar bleibt */
export const MAX_CONTRIBUTIONS_PER_GROUP = 3;

/**
 * Einreichen eines Bildbeitrags. Die Kennung erzeugt das Gerät (UUIDv7), so
 * entsteht auch nach einer verlorenen Antwort kein zweiter Beitrag.
 */
export const contributionSubmission = z.strictObject({
  id: z.uuid(),
  input: collageInput,
});
export type ContributionSubmission = z.infer<typeof contributionSubmission>;

export const CONTRIBUTION_STATES = ['pending', 'released', 'rejected', 'revoked'] as const;
export type ContributionState = (typeof CONTRIBUTION_STATES)[number];

export const groupContribution = z.strictObject({
  id: z.uuid(),
  createdAt: z.iso.datetime({ offset: true }),
  state: z.enum(CONTRIBUTION_STATES),
  input: collageInput,
});
export type GroupContribution = z.infer<typeof groupContribution>;

export const submissionResult = z.strictObject({
  id: z.uuid(),
  outcome: z.enum(['created', 'known']),
});
