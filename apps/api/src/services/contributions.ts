import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import {
  MAX_CONTRIBUTIONS_PER_GROUP,
  RENDERER_VERSION,
  collageInput,
  collageParams,
  type CollageInput,
  type ContributionState,
  type GroupContribution,
} from '@gartway-quest/shared/collage';
import { graphicsFor } from '@gartway-quest/shared/graphics';
import type { Database } from '../db/client.ts';
import { imageContribution, questRelease, releaseDecision } from '../db/schema.ts';
import { authorizeGroup } from './groups.ts';

type ContributionRow = typeof imageContribution.$inferSelect;

/** Baut aus einer gespeicherten Zeile die Eingabe des Renderers. */
export function inputOf(row: ContributionRow): CollageInput {
  return collageInput.parse({
    questId: row.questId,
    itemIds: row.itemIds,
    params: collageParams.parse(row.params),
    versions: {
      content: row.contentVersion,
      graphics: row.graphicsVersion,
      renderer: row.rendererVersion,
    },
  });
}

/** Prüft, ob Renderer und Grafikstand die Eingabe kennen. */
export function renderable(input: CollageInput): boolean {
  if (input.versions.renderer !== RENDERER_VERSION) return false;
  const graphics = graphicsFor(input.versions.graphics);
  return Boolean(graphics) && input.itemIds.every((id) => Boolean(graphics![id]));
}

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

export interface LatestDecision {
  decision: 'released' | 'rejected' | 'revoked';
  decidedAt: Date;
}

/** Jüngste Entscheidung je Beitrag mit Zeitpunkt. Ohne Eintrag wartet der Beitrag. */
export async function latestDecisions(
  db: Database | Tx,
  ids: string[],
): Promise<Map<string, LatestDecision>> {
  const latest = new Map<string, LatestDecision>();
  if (ids.length === 0) return latest;
  const rows = await db
    .selectDistinctOn([releaseDecision.contributionId], {
      contributionId: releaseDecision.contributionId,
      decision: releaseDecision.decision,
      decidedAt: releaseDecision.decidedAt,
    })
    .from(releaseDecision)
    .where(inArray(releaseDecision.contributionId, ids))
    .orderBy(
      releaseDecision.contributionId,
      desc(releaseDecision.decidedAt),
      desc(releaseDecision.id),
    );
  for (const row of rows) {
    latest.set(row.contributionId, { decision: row.decision, decidedAt: row.decidedAt });
  }
  return latest;
}

/** Jüngste Entscheidung je Beitrag. Ohne Entscheidung wartet der Beitrag. */
export async function statesOf(
  db: Database,
  ids: string[],
): Promise<Map<string, ContributionState>> {
  const latest = await latestDecisions(db, ids);
  return new Map([...latest].map(([id, entry]) => [id, entry.decision]));
}

export type SubmitOutcome =
  | { status: 'created'; id: string; classSessionId: string }
  | { status: 'known'; id: string }
  | { status: 'unauthorized' }
  | { status: 'gone' }
  | { status: 'not_released' }
  | { status: 'unknown_items' }
  | { status: 'limit' }
  | { status: 'conflict' };

/**
 * Speichert einen Bildbeitrag als Parameter und Versionen. Es gibt keine
 * Bilddatei und keinen Upload. Derselbe Beitrag ein zweites Mal gesendet
 * ändert nichts. Die Quest muss für die Lerngruppe freigegeben sein.
 */
export async function submitContribution(
  db: Database,
  groupId: string,
  token: string,
  id: string,
  input: CollageInput,
  now = new Date(),
): Promise<SubmitOutcome> {
  const authorized = await authorizeGroup(db, groupId, token, now);
  if (authorized.status !== 'ok') return authorized;
  if (!renderable(input)) return { status: 'unknown_items' };

  const [existing] = await db
    .select()
    .from(imageContribution)
    .where(eq(imageContribution.id, id))
    .limit(1);
  if (existing) {
    return existing.groupId === groupId ? { status: 'known', id } : { status: 'conflict' };
  }

  const [released] = await db
    .select({ id: questRelease.id })
    .from(questRelease)
    .where(
      and(
        eq(questRelease.classSessionId, authorized.session.id),
        eq(questRelease.questId, input.questId),
        isNull(questRelease.revokedAt),
      ),
    )
    .limit(1);
  if (!released) return { status: 'not_released' };

  return db.transaction(async (tx) => {
    // Sperre auf der Gruppe, damit zwei gleichzeitige Beiträge die Grenze nicht überschreiten
    await tx.execute(sql`select id from "group" where id = ${groupId} for update`);
    const [{ count } = { count: 0 }] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(imageContribution)
      .where(eq(imageContribution.groupId, groupId));
    if (count >= MAX_CONTRIBUTIONS_PER_GROUP) return { status: 'limit' } as const;
    const inserted = await tx
      .insert(imageContribution)
      .values({
        id,
        groupId,
        classSessionId: authorized.session.id,
        questId: input.questId,
        itemIds: input.itemIds,
        params: input.params,
        contentVersion: input.versions.content,
        graphicsVersion: input.versions.graphics,
        rendererVersion: input.versions.renderer,
        createdAt: now,
      })
      .onConflictDoNothing({ target: imageContribution.id })
      .returning({ id: imageContribution.id });
    return inserted.length > 0
      ? ({ status: 'created', id, classSessionId: authorized.session.id } as const)
      : ({ status: 'known', id } as const);
  });
}

export type ListOutcome =
  | { status: 'ok'; contributions: GroupContribution[] }
  | { status: 'unauthorized' }
  | { status: 'gone' };

/** Die eigenen Bildbeiträge einer Gruppe mit ihrem Stand. */
export async function contributionsOfGroup(
  db: Database,
  groupId: string,
  token: string,
  now = new Date(),
): Promise<ListOutcome> {
  const authorized = await authorizeGroup(db, groupId, token, now);
  if (authorized.status !== 'ok') return authorized;
  const rows = await db
    .select()
    .from(imageContribution)
    .where(eq(imageContribution.groupId, groupId))
    .orderBy(imageContribution.createdAt, imageContribution.id);
  const states = await statesOf(
    db,
    rows.map((row) => row.id),
  );
  return {
    status: 'ok',
    contributions: rows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      state: states.get(row.id) ?? 'pending',
      input: inputOf(row),
    })),
  };
}
