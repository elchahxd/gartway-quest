import { and, eq, isNull } from 'drizzle-orm';
import {
  eventColumns,
  type DiscardReason,
  type EventBatchResult,
  type GroupEvent,
} from '@gartway-quest/shared/events';
import type { Database } from '../db/client.ts';
import { classSession, group, groupEvent, questRelease, workspace } from '../db/schema.ts';
import { tokenMatches } from './group-access.ts';

export type IngestOutcome =
  | { status: 'ok'; result: EventBatchResult; classSessionId: string }
  | { status: 'unauthorized' }
  | { status: 'gone' };

/**
 * Nimmt einen Stapel Ereignisse einer Gruppe an. Kernzielgruppe, Einwilligung
 * und Freigabe werden vor dem Schreiben geprüft. Geschrieben wird mit
 * `ON CONFLICT DO NOTHING`, sodass jedes Ereignis genau einmal entsteht,
 * gleich wie oft und in welcher Reihenfolge ein Stapel ankommt.
 */
export async function ingestEvents(
  db: Database,
  groupId: string,
  token: string,
  events: GroupEvent[],
  now = new Date(),
): Promise<IngestOutcome> {
  const [access] = await db
    .select({
      tokenHash: group.accessTokenHash,
      accessExpiresAt: group.accessExpiresAt,
      classSessionId: classSession.id,
      coreTargetGroup: classSession.coreTargetGroup,
      consentConfirmedAt: classSession.consentConfirmedAt,
      sessionExpiresAt: classSession.expiresAt,
      workspaceExpiresAt: workspace.expiresAt,
    })
    .from(group)
    .innerJoin(classSession, eq(classSession.id, group.classSessionId))
    .innerJoin(workspace, eq(workspace.id, classSession.workspaceId))
    .where(eq(group.id, groupId))
    .limit(1);

  if (!access) return { status: 'gone' };
  if (!tokenMatches(token, access.tokenHash)) return { status: 'unauthorized' };
  const expired = [access.accessExpiresAt, access.sessionExpiresAt, access.workspaceExpiresAt].some(
    (date) => date !== null && date.getTime() <= now.getTime(),
  );
  if (expired) return { status: 'gone' };

  const result: EventBatchResult = { accepted: [], duplicates: [], discarded: [] };
  const sessionReason: DiscardReason | null = !access.coreTargetGroup
    ? 'not_core_target_group'
    : access.consentConfirmedAt === null
      ? 'consent_missing'
      : null;
  if (sessionReason) {
    result.discarded = events.map((event) => ({ id: event.id, reason: sessionReason }));
    return { status: 'ok', result, classSessionId: access.classSessionId };
  }

  const releases = await db
    .select({ questId: questRelease.questId, placeId: questRelease.placeId })
    .from(questRelease)
    .where(
      and(eq(questRelease.classSessionId, access.classSessionId), isNull(questRelease.revokedAt)),
    );
  const releasedPlaces = new Set(releases.map((r) => `${r.questId}/${r.placeId}`));
  const releasedQuests = new Set(releases.map((r) => r.questId));

  const seen = new Set<string>();
  const rows: Array<typeof groupEvent.$inferInsert> = [];
  const order: string[] = [];
  for (const event of events) {
    const columns = eventColumns(event);
    const released = columns.placeId
      ? releasedPlaces.has(`${columns.questId}/${columns.placeId}`)
      : releasedQuests.has(columns.questId);
    if (!released) {
      result.discarded.push({ id: event.id, reason: 'no_release' });
      continue;
    }
    order.push(event.id);
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    rows.push({
      ...columns,
      occurredAt: new Date(columns.occurredAt),
      groupId,
      classSessionId: access.classSessionId,
    });
  }

  const inserted =
    rows.length === 0
      ? []
      : await db
          .insert(groupEvent)
          .values(rows)
          .onConflictDoNothing({ target: groupEvent.id })
          .returning({ id: groupEvent.id });
  const insertedIds = new Set(inserted.map((row) => row.id));
  const reported = new Set<string>();
  for (const id of order) {
    if (insertedIds.has(id) && !reported.has(id)) result.accepted.push(id);
    else result.duplicates.push(id);
    reported.add(id);
  }
  return { status: 'ok', result, classSessionId: access.classSessionId };
}
