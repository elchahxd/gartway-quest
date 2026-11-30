import { randomInt } from 'node:crypto';
import { and, asc, count, eq, gt, inArray, isNull, ne, sql } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { CLASS_CODE_ALPHABET, CLASS_CODE_LENGTH, knownFigure } from '@gartway-quest/shared/groups';
import {
  isSuggestedGroupName,
  type ClassSettings,
  type Decision,
  type GroupNameRequest,
  type TeacherClass,
} from '@gartway-quest/shared/teacher';
import type { Database } from '../db/client.ts';
import {
  classSession,
  deletionLog,
  group,
  groupEvent,
  imageContribution,
  questRelease,
  releaseDecision,
  teacher,
  workspace,
} from '../db/schema.ts';
import type { VerifiedIdentity } from '../identity/provider.ts';
import { inputOf, latestDecisions } from './contributions.ts';
import { DEFAULT_SCHOOL_YEAR_END, retentionDue } from './retention.ts';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Executor = Database | Tx;
type WorkspaceRow = typeof workspace.$inferSelect;

export const VISITOR_COPY_HOURS = 24;
const HOUR = 60 * 60 * 1000;

export function createClassCode(): string {
  let code = '';
  for (let index = 0; index < CLASS_CODE_LENGTH; index += 1) {
    code += CLASS_CODE_ALPHABET[randomInt(CLASS_CODE_ALPHABET.length)];
  }
  return code;
}

/** Freier Klassencode. Bei der seltenen Doppelung wird neu gewürfelt. */
export async function freeClassCode(db: Executor): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const code = createClassCode();
    const [taken] = await db
      .select({ id: classSession.id })
      .from(classSession)
      .where(eq(classSession.classCode, code))
      .limit(1);
    if (!taken) return code;
  }
  throw new Error('Kein freier Klassencode gefunden.');
}

export async function sampleWorkspace(db: Executor): Promise<WorkspaceRow | undefined> {
  const [found] = await db
    .select()
    .from(workspace)
    .where(eq(workspace.kind, 'sample'))
    .orderBy(asc(workspace.createdAt))
    .limit(1);
  return found;
}

export async function activeVisitorCopies(db: Database, now = new Date()): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(workspace)
    .where(and(eq(workspace.kind, 'visitor'), gt(workspace.expiresAt, now)));
  return row?.value ?? 0;
}

/**
 * Legt für eine Besucherin eine isolierte Kopie der Beispielklasse an: eigener
 * Mandant, eigene Lehrkraft mit Pseudonym, neuer Klassencode, Gruppen ohne
 * angemeldetes Gerät. Ereignisse und Bildbeiträge werden mit neuen Kennungen
 * übernommen, damit Dashboard und Galeriewand der Kopie nicht leer sind.
 */
export async function createVisitorCopy(
  db: Database,
  identity: VerifiedIdentity,
  now = new Date(),
): Promise<{ workspace: WorkspaceRow; teacherId: string } | { error: 'sample_missing' }> {
  return db.transaction(async (tx) => {
    const sample = await sampleWorkspace(tx);
    if (!sample) return { error: 'sample_missing' } as const;
    const expiresAt = new Date(now.getTime() + VISITOR_COPY_HOURS * HOUR);
    const [owner] = await tx
      .insert(teacher)
      .values({ provider: identity.provider, subject: identity.subject })
      .returning();
    const [copy] = await tx
      .insert(workspace)
      .values({ kind: 'visitor', ownerId: owner!.id, expiresAt })
      .returning();

    const sessions = await tx
      .select()
      .from(classSession)
      .where(eq(classSession.workspaceId, sample.id))
      .orderBy(asc(classSession.createdAt));
    const groupIds = new Map<string, string>();
    const sessionIds = new Map<string, string>();
    for (const session of sessions) {
      const [created] = await tx
        .insert(classSession)
        .values({
          workspaceId: copy!.id,
          teacherId: owner!.id,
          label: session.label,
          coreTargetGroup: session.coreTargetGroup,
          consentConfirmedAt: session.consentConfirmedAt ? now : null,
          classCode: await freeClassCode(tx),
          workshopMode: session.workshopMode,
          timeBudget: session.timeBudget,
          createdAt: session.createdAt,
          expiresAt,
        })
        .returning();
      sessionIds.set(session.id, created!.id);
      const groups = await tx
        .select()
        .from(group)
        .where(eq(group.classSessionId, session.id))
        .orderBy(asc(group.createdAt), asc(group.name));
      for (const entry of groups) {
        const [copied] = await tx
          .insert(group)
          .values({
            classSessionId: created!.id,
            name: entry.name,
            freeName: entry.freeName,
            figure: entry.figure,
            accessExpiresAt: expiresAt,
            createdAt: entry.createdAt,
          })
          .returning({ id: group.id });
        groupIds.set(entry.id, copied!.id);
      }
      const releases = await tx
        .select()
        .from(questRelease)
        .where(and(eq(questRelease.classSessionId, session.id), isNull(questRelease.revokedAt)));
      if (releases.length > 0) {
        await tx.insert(questRelease).values(
          releases.map((release) => ({
            classSessionId: created!.id,
            questId: release.questId,
            placeId: release.placeId,
            classroomVariant: release.classroomVariant,
          })),
        );
      }
    }

    const sampleSessionIds = [...sessionIds.keys()];
    if (sampleSessionIds.length > 0) {
      const events = await tx
        .select()
        .from(groupEvent)
        .where(inArray(groupEvent.classSessionId, sampleSessionIds));
      const rows = events.map((event) => ({
        id: uuidv7({ msecs: event.occurredAt.getTime() }),
        groupId: groupIds.get(event.groupId)!,
        classSessionId: sessionIds.get(event.classSessionId)!,
        type: event.type,
        questId: event.questId,
        placeId: event.placeId,
        stationId: event.stationId,
        taskId: event.taskId,
        payload: event.payload,
        occurredAt: event.occurredAt,
        receivedAt: event.receivedAt,
      }));
      for (let start = 0; start < rows.length; start += 500) {
        await tx.insert(groupEvent).values(rows.slice(start, start + 500));
      }

      const contributions = await tx
        .select()
        .from(imageContribution)
        .where(inArray(imageContribution.classSessionId, sampleSessionIds));
      const states = await latestDecisions(
        tx,
        contributions.map((row) => row.id),
      );
      for (const row of contributions) {
        const [copied] = await tx
          .insert(imageContribution)
          .values({
            id: uuidv7({ msecs: row.createdAt.getTime() }),
            groupId: groupIds.get(row.groupId)!,
            classSessionId: sessionIds.get(row.classSessionId)!,
            questId: row.questId,
            itemIds: row.itemIds,
            params: row.params,
            contentVersion: row.contentVersion,
            graphicsVersion: row.graphicsVersion,
            rendererVersion: row.rendererVersion,
            createdAt: row.createdAt,
          })
          .returning({ id: imageContribution.id });
        const state = states.get(row.id);
        if (state) {
          await tx.insert(releaseDecision).values({
            contributionId: copied!.id,
            decision: state.decision,
            teacherId: owner!.id,
            decidedAt: state.decidedAt,
          });
        }
      }
    }
    return { workspace: copy!, teacherId: owner!.id };
  });
}

/** Entfernt einen Mandanten samt Lerngruppen, Gruppen, Ereignissen und Beiträgen. */
export async function deleteWorkspace(
  db: Database,
  workspaceId: string,
  reason: 'teacher_request' | 'expiry' | 'demo_reset',
) {
  await db.transaction(async (tx) => {
    const [removed] = await tx
      .delete(workspace)
      .where(eq(workspace.id, workspaceId))
      .returning({ id: workspace.id, ownerId: workspace.ownerId });
    if (!removed) return;
    await tx.insert(deletionLog).values({ entity: 'workspace', entityId: removed.id, reason });
    if (removed.ownerId) {
      const [others] = await tx
        .select({ value: count() })
        .from(workspace)
        .where(eq(workspace.ownerId, removed.ownerId));
      if ((others?.value ?? 0) === 0) {
        await tx.delete(teacher).where(eq(teacher.id, removed.ownerId));
        await tx
          .insert(deletionLog)
          .values({ entity: 'teacher', entityId: removed.ownerId, reason });
      }
    }
  });
}

/**
 * Wann die Daten einer Lerngruppe spätestens gelöscht werden: nach der
 * Löschregel oder mit dem Ablauf des Mandanten. Die Beispielklasse wird nicht
 * nach Regel gelöscht, sondern jede Nacht neu eingespielt.
 */
export function deletionDate(
  session: { createdAt: Date; expiresAt: Date },
  space: Pick<WorkspaceRow, 'kind' | 'expiresAt'>,
  schoolYearEnd: string,
): Date | null {
  if (space.kind === 'sample') return null;
  const due = retentionDue(session, schoolYearEnd);
  return space.expiresAt && space.expiresAt.getTime() < due.getTime() ? space.expiresAt : due;
}

/** Alles, was die Lehrkräfteansicht über einen Mandanten zeigt. */
export async function classesOf(
  db: Database,
  space: Pick<WorkspaceRow, 'id' | 'kind' | 'expiresAt'>,
  schoolYearEnd = DEFAULT_SCHOOL_YEAR_END,
  now = new Date(),
): Promise<TeacherClass[]> {
  const sessions = await db
    .select()
    .from(classSession)
    .where(eq(classSession.workspaceId, space.id))
    .orderBy(asc(classSession.createdAt), asc(classSession.label));
  if (sessions.length === 0) return [];
  const ids = sessions.map((session) => session.id);
  const [groups, releases, contributions] = await Promise.all([
    db
      .select()
      .from(group)
      .where(inArray(group.classSessionId, ids))
      .orderBy(asc(group.createdAt), asc(group.name)),
    db
      .select()
      .from(questRelease)
      .where(and(inArray(questRelease.classSessionId, ids), isNull(questRelease.revokedAt)))
      .orderBy(asc(questRelease.releasedAt), asc(questRelease.placeId)),
    db
      .select()
      .from(imageContribution)
      .where(inArray(imageContribution.classSessionId, ids))
      .orderBy(asc(imageContribution.createdAt), asc(imageContribution.id)),
  ]);
  const states = await latestDecisions(
    db,
    contributions.map((row) => row.id),
  );
  return sessions.map((session) => {
    const own = releases.filter((release) => release.classSessionId === session.id);
    return {
      id: session.id,
      label: session.label,
      classCode: session.classCode,
      coreTargetGroup: session.coreTargetGroup,
      consentConfirmed: session.consentConfirmedAt !== null,
      workshopMode: session.workshopMode,
      timeBudget: session.timeBudget,
      classroomVariant: own.some((release) => release.classroomVariant),
      questId: own[0]?.questId ?? 'was-ist-saechsisch',
      placeIds: own.map((release) => release.placeId),
      expiresAt: session.expiresAt.toISOString(),
      completed: session.expiresAt.getTime() <= now.getTime(),
      deletesAt: deletionDate(session, space, schoolYearEnd)?.toISOString() ?? null,
      groups: groups
        .filter((entry) => entry.classSessionId === session.id)
        .map((entry) => ({
          id: entry.id,
          name: entry.name,
          freeName: entry.freeName,
          figure: knownFigure(entry.figure),
          joined: entry.accessTokenHash !== null,
        })),
      contributions: contributions
        .filter((row) => row.classSessionId === session.id)
        .map((row) => {
          const state = states.get(row.id);
          return {
            id: row.id,
            groupId: row.groupId,
            createdAt: row.createdAt.toISOString(),
            state: state?.decision ?? 'pending',
            decidedAt: state?.decidedAt.toISOString() ?? null,
            input: inputOf(row),
          };
        }),
    };
  });
}

async function classInWorkspace(db: Executor, workspaceId: string, classId: string) {
  const [found] = await db
    .select()
    .from(classSession)
    .where(and(eq(classSession.id, classId), eq(classSession.workspaceId, workspaceId)))
    .limit(1);
  return found;
}

async function groupInWorkspace(db: Executor, workspaceId: string, groupId: string) {
  const [found] = await db
    .select({ group, session: classSession })
    .from(group)
    .innerJoin(classSession, eq(classSession.id, group.classSessionId))
    .where(and(eq(group.id, groupId), eq(classSession.workspaceId, workspaceId)))
    .limit(1);
  return found;
}

/** Laufzeit einer neuen Lerngruppe: bis zum Ablauf des Mandanten, sonst ein Schuljahr. */
function classExpiry(space: WorkspaceRow, now: Date): Date {
  return space.expiresAt ?? new Date(now.getTime() + 365 * 24 * HOUR);
}

async function applyReleases(
  tx: Tx,
  classId: string,
  settings: Pick<ClassSettings, 'questId' | 'placeIds' | 'classroomVariant'>,
  now: Date,
) {
  const existing = await tx
    .select()
    .from(questRelease)
    .where(eq(questRelease.classSessionId, classId));
  for (const placeId of settings.placeIds) {
    const found = existing.find(
      (release) => release.questId === settings.questId && release.placeId === placeId,
    );
    if (found) {
      await tx
        .update(questRelease)
        .set({
          revokedAt: null,
          classroomVariant: settings.classroomVariant,
          releasedAt: found.revokedAt ? now : found.releasedAt,
        })
        .where(eq(questRelease.id, found.id));
    } else {
      await tx.insert(questRelease).values({
        classSessionId: classId,
        questId: settings.questId,
        placeId,
        classroomVariant: settings.classroomVariant,
        releasedAt: now,
      });
    }
  }
  const removed = existing.filter(
    (release) =>
      release.revokedAt === null &&
      !(release.questId === settings.questId && settings.placeIds.includes(release.placeId)),
  );
  if (removed.length > 0) {
    await tx
      .update(questRelease)
      .set({ revokedAt: now })
      .where(
        inArray(
          questRelease.id,
          removed.map((release) => release.id),
        ),
      );
  }
}

export async function createClass(
  db: Database,
  space: WorkspaceRow,
  teacherId: string,
  settings: ClassSettings,
  now = new Date(),
): Promise<string> {
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(classSession)
      .values({
        workspaceId: space.id,
        teacherId,
        label: settings.label,
        coreTargetGroup: settings.coreTargetGroup,
        consentConfirmedAt: settings.consentConfirmed ? now : null,
        classCode: await freeClassCode(tx),
        workshopMode: settings.workshopMode,
        timeBudget: settings.timeBudget,
        expiresAt: classExpiry(space, now),
      })
      .returning({ id: classSession.id });
    await applyReleases(tx, created!.id, settings, now);
    return created!.id;
  });
}

export async function updateClass(
  db: Database,
  space: WorkspaceRow,
  classId: string,
  settings: ClassSettings,
  now = new Date(),
): Promise<'ok' | 'not_found' | 'completed'> {
  return db.transaction(async (tx) => {
    const found = await classInWorkspace(tx, space.id, classId);
    if (!found) return 'not_found';
    if (isCompleted(found, now)) return 'completed';
    await tx
      .update(classSession)
      .set({
        label: settings.label,
        coreTargetGroup: settings.coreTargetGroup,
        consentConfirmedAt: settings.consentConfirmed ? (found.consentConfirmedAt ?? now) : null,
        workshopMode: settings.workshopMode,
        timeBudget: settings.timeBudget,
      })
      .where(eq(classSession.id, classId));
    await applyReleases(tx, classId, settings, now);
    return 'ok';
  });
}

export type GroupOutcome =
  | { status: 'ok'; id: string }
  | { status: 'not_found' }
  | { status: 'completed' }
  | { status: 'free_name_unconfirmed' }
  | { status: 'duplicate' };

/** Quest abgeschlossen: Die Lerngruppe ist abgelaufen, Geräte senden nichts mehr. */
const isCompleted = (session: { expiresAt: Date }, now: Date) =>
  session.expiresAt.getTime() <= now.getTime();

async function nameTaken(db: Executor, classId: string, name: string, exceptId?: string) {
  const [found] = await db
    .select({ id: group.id })
    .from(group)
    .where(
      and(
        eq(group.classSessionId, classId),
        sql`lower(${group.name}) = lower(${name})`,
        exceptId ? ne(group.id, exceptId) : undefined,
      ),
    )
    .limit(1);
  return Boolean(found);
}

/** Gruppe vorab anlegen (F1). Ein frei gewählter Name braucht die bestätigte Warnung. */
export async function addGroup(
  db: Database,
  space: WorkspaceRow,
  classId: string,
  request: GroupNameRequest,
): Promise<GroupOutcome> {
  const session = await classInWorkspace(db, space.id, classId);
  if (!session) return { status: 'not_found' };
  if (isCompleted(session, new Date())) return { status: 'completed' };
  const free = !isSuggestedGroupName(request.name);
  if (free && !request.freeNameConfirmed) return { status: 'free_name_unconfirmed' };
  if (await nameTaken(db, classId, request.name)) return { status: 'duplicate' };
  const [created] = await db
    .insert(group)
    .values({
      classSessionId: classId,
      name: request.name,
      freeName: free,
      accessExpiresAt: session.expiresAt,
    })
    .returning({ id: group.id });
  return { status: 'ok', id: created!.id };
}

export async function renameGroup(
  db: Database,
  space: WorkspaceRow,
  groupId: string,
  request: GroupNameRequest,
): Promise<GroupOutcome> {
  const found = await groupInWorkspace(db, space.id, groupId);
  if (!found) return { status: 'not_found' };
  if (isCompleted(found.session, new Date())) return { status: 'completed' };
  const free = !isSuggestedGroupName(request.name);
  if (free && !request.freeNameConfirmed) return { status: 'free_name_unconfirmed' };
  if (await nameTaken(db, found.session.id, request.name, groupId)) return { status: 'duplicate' };
  await db.update(group).set({ name: request.name, freeName: free }).where(eq(group.id, groupId));
  return { status: 'ok', id: groupId };
}

/** Löscht eine Gruppe mit allen Ereignissen und Beiträgen und vermerkt das. */
/**
 * Löscht eine Gruppe sofort mit allen Ereignissen, Einordnungen und
 * Bildbeiträgen (über Fremdschlüssel mit `on delete cascade`) und vermerkt die
 * Löschung in `deletion_log`. Gibt die Kennung der Lerngruppe zurück, damit
 * offene Übersichten neu laden, oder `null`, wenn es die Gruppe im eigenen
 * Mandanten nicht gibt.
 */
export async function removeGroup(
  db: Database,
  space: WorkspaceRow,
  groupId: string,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const found = await groupInWorkspace(tx, space.id, groupId);
    if (!found) return null;
    await tx.delete(group).where(eq(group.id, groupId));
    await tx
      .insert(deletionLog)
      .values({ entity: 'group', entityId: groupId, reason: 'teacher_request' });
    return found.session.id;
  });
}

/** Gibt eine Gruppe für ein neues Gerät frei. Das alte Gerät verliert den Zugang. */
export async function releaseGroupDevice(
  db: Database,
  space: WorkspaceRow,
  groupId: string,
): Promise<'ok' | 'not_found' | 'completed'> {
  const found = await groupInWorkspace(db, space.id, groupId);
  if (!found) return 'not_found';
  if (isCompleted(found.session, new Date())) return 'completed';
  await db
    .update(group)
    .set({ accessTokenHash: null, joinedAt: null })
    .where(eq(group.id, groupId));
  return 'ok';
}

/**
 * Quest abschließen: Die Lerngruppe endet sofort, Geräte können nichts mehr
 * senden und entfernen ihre Daten beim nächsten Kontakt. Beobachtungen,
 * Bericht und Bildbeiträge bleiben bis zur Löschregel, zwölf Wochen später
 * oder zum früheren Schuljahresende. Idempotent. `null`, wenn es die
 * Lerngruppe im Mandanten nicht gibt.
 */
export async function completeClass(
  db: Database,
  space: WorkspaceRow,
  classId: string,
  now = new Date(),
): Promise<string | null> {
  const found = await classInWorkspace(db, space.id, classId);
  if (!found) return null;
  if (!isCompleted(found, now)) {
    await db.update(classSession).set({ expiresAt: now }).where(eq(classSession.id, classId));
  }
  return found.id;
}

const ALLOWED_FROM: Record<Decision, ReadonlyArray<string>> = {
  released: ['pending', 'rejected', 'revoked'],
  rejected: ['pending'],
  revoked: ['released'],
};

/**
 * Freigabe, Ablehnung oder Widerruf, einzeln oder gesammelt. Wirkt nur auf
 * Beiträge des eigenen Mandanten, und nur, wo der Übergang sinnvoll ist.
 */
export async function decideContributions(
  db: Database,
  space: WorkspaceRow,
  teacherId: string,
  ids: string[],
  decision: Decision,
  now = new Date(),
) {
  return db.transaction(async (tx) => {
    const owned = await tx
      .select({ id: imageContribution.id })
      .from(imageContribution)
      .innerJoin(classSession, eq(classSession.id, imageContribution.classSessionId))
      .where(and(inArray(imageContribution.id, ids), eq(classSession.workspaceId, space.id)));
    const states = await latestDecisions(
      tx,
      owned.map((row) => row.id),
    );
    const changed: string[] = [];
    for (const { id } of owned) {
      const current = states.get(id)?.decision ?? 'pending';
      if (ALLOWED_FROM[decision].includes(current)) changed.push(id);
    }
    if (changed.length > 0) {
      await tx
        .insert(releaseDecision)
        .values(changed.map((id) => ({ contributionId: id, decision, teacherId, decidedAt: now })));
    }
    return { changed, unchanged: ids.filter((id) => !changed.includes(id)) };
  });
}
