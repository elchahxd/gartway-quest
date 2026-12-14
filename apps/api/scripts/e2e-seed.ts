import { randomUUID } from 'node:crypto';
import type { Database } from '../src/db/client.ts';
import { ARRANGEMENTS, MOODS, RENDERER_VERSION } from '@gartway-quest/shared/collage';
import { GRAPHICS_VERSION } from '@gartway-quest/shared/graphics';
import {
  classSession,
  group,
  imageContribution,
  questRelease,
  releaseDecision,
  teacher,
  workspace,
} from '../src/db/schema.ts';

/** Vorgegebene, neutrale Gruppennamen für die Testklassen */
const NAMES = [
  'Luchs',
  'Fischotter',
  'Eisvogel',
  'Feuersalamander',
  'Wanderfalke',
  'Biber',
  'Dachs',
  'Igel',
  'Reh',
  'Eule',
  'Fuchs',
  'Specht',
  'Kobalt',
  'Tanne',
  'Sandstein',
  'Elbe',
  'Kerze',
  'Bogen',
  'Laterne',
  'Kompass',
  'Glocke',
  'Anker',
  'Feder',
  'Muschel',
  'Moos',
  'Kiesel',
  'Ahorn',
  'Birke',
  'Linde',
  'Erle',
  'Wolke',
  'Regen',
  'Nebel',
  'Sonne',
  'Mond',
  'Stern',
  'Hase',
  'Marder',
  'Kranich',
  'Storch',
  'Lerche',
  'Amsel',
  'Meise',
  'Falter',
  'Käfer',
];

const DAY = 24 * 60 * 60 * 1000;

export const E2E_CLASSES = {
  /** Kernzielgruppe mit Einwilligung, Bastei freigegeben */
  core: { code: 'WEGTST', label: 'Klasse 4a (Test)' },
  /** Ohne Kernzielgruppe: Fortschritt ja, Ereignisse nie */
  outside: { code: 'AUSSEN', label: 'Klasse 7b (Test)' },
  /** Für Bildschirmfotos, wie die Kernzielgruppe */
  pictures: { code: 'SCHAUB', label: 'Klasse 4a' },
  /** Kernzielgruppe mit allen Orten freigegeben, für die ganze Quest */
  full: { code: 'GANZES', label: 'Klasse 5c (Test)' },
  /** Werkstatt-Modus an, für Bildschirmfotos der Rückmeldung */
  workshop: { code: 'WERKST', label: 'Klasse 6a (Werkstatt)' },
} as const;

const ALL_PLACES = ['bastei', 'freiberg', 'bautzen', 'meissen'];

/** Legt die Testklassen für End-to-End-Tests und Bildschirmfotos an. */
export async function seedE2e(db: Database) {
  const [owner] = await db
    .insert(teacher)
    .values({ provider: 'demo', subject: `e2e-${randomUUID()}` })
    .returning();
  const [space] = await db
    .insert(workspace)
    .values({ kind: 'school', ownerId: owner!.id })
    .returning();
  const now = Date.now();
  for (const [key, entry] of Object.entries(E2E_CLASSES)) {
    const [session] = await db
      .insert(classSession)
      .values({
        workspaceId: space!.id,
        teacherId: owner!.id,
        label: entry.label,
        coreTargetGroup: key !== 'outside',
        consentConfirmedAt: key !== 'outside' ? new Date(now) : null,
        classCode: entry.code,
        workshopMode: key === 'workshop',
        expiresAt: new Date(now + DAY),
      })
      .returning();
    await db.insert(group).values(
      NAMES.map((name) => ({
        classSessionId: session!.id,
        name,
        accessExpiresAt: new Date(now + DAY),
      })),
    );
    const places = key === 'full' ? ALL_PLACES : ['bastei'];
    await db.insert(questRelease).values(
      places.map((placeId) => ({
        classSessionId: session!.id,
        questId: 'was-ist-saechsisch',
        placeId,
      })),
    );
  }
}

/** Schlüssel der Galeriewand für Bildschirmfotos mit vielen Bildern */
export const PICTURE_WALL_KEY = 'bildschirmfoto-wand';

const WALL_ITEMS = [
  'bastei-fernglas',
  'bastei-kiefernzweig',
  'bastei-kletterseil',
  'bastei-sandstein',
  'bastei-steinbogen',
  'bautzen-chronik',
  'bautzen-osterei',
  'bautzen-strassenschild',
  'bautzen-turmfahne',
  'bautzen-wegweiser',
  'freiberg-bergmannshut',
  'freiberg-grubenlampe',
  'freiberg-schlaegel-eisen',
  'freiberg-schwibbogenkerze',
  'freiberg-silberstufe',
  'meissen-porzellanschale',
];

/**
 * Eigene Galeriewand mit zwölf freigegebenen Bildern, nur über ihren Schlüssel
 * erreichbar. So zeigt das Bildschirmfoto ein gewachsenes Mosaik, ohne die
 * öffentliche Wand der anderen Tests zu verändern.
 */
export async function seedPictureWall(db: Database, contentVersion: string) {
  const now = Date.now();
  const [owner] = await db
    .insert(teacher)
    .values({ provider: 'demo', subject: `e2e-wand-${randomUUID()}` })
    .returning();
  const [space] = await db
    .insert(workspace)
    .values({
      kind: 'visitor',
      ownerId: owner!.id,
      galleryKey: PICTURE_WALL_KEY,
      expiresAt: new Date(now + DAY),
    })
    .returning();
  const [session] = await db
    .insert(classSession)
    .values({
      workspaceId: space!.id,
      teacherId: owner!.id,
      label: 'Klasse 6c',
      coreTargetGroup: true,
      consentConfirmedAt: new Date(now),
      classCode: 'WANDBX',
      expiresAt: new Date(now + DAY),
    })
    .returning();
  const groups = await db
    .insert(group)
    .values(
      NAMES.slice(0, 12).map((name) => ({
        classSessionId: session!.id,
        name,
        accessExpiresAt: new Date(now + DAY),
      })),
    )
    .returning();
  for (const [index, entry] of groups.entries()) {
    const count = 4 + (index % 5);
    const itemIds = WALL_ITEMS.filter((_, position) => (position * 7 + index * 3) % 16 < count)
      .slice(0, count)
      .sort();
    const createdAt = new Date(now - (12 - index) * 6 * 60_000);
    const [row] = await db
      .insert(imageContribution)
      .values({
        groupId: entry.id,
        classSessionId: session!.id,
        questId: 'was-ist-saechsisch',
        itemIds,
        params: {
          arrangement: ARRANGEMENTS[index % ARRANGEMENTS.length]!,
          size: 2 + (index % 3),
          mood: MOODS[(index * 3) % MOODS.length]!,
          seed: 1000 + index * 97,
        },
        contentVersion,
        graphicsVersion: GRAPHICS_VERSION,
        rendererVersion: RENDERER_VERSION,
        createdAt,
      })
      .returning();
    await db.insert(releaseDecision).values({
      contributionId: row!.id,
      decision: 'released',
      teacherId: owner!.id,
      decidedAt: new Date(createdAt.getTime() + 60_000),
    });
  }
}
