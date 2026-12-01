import { and, asc, eq } from 'drizzle-orm';
import {
  observeContext,
  observeGroup,
  observeTasks,
  type ClassOverview,
  type GroupObservations,
  type StoredEvent,
} from '@gartway-quest/shared/dashboard';
import { knownFigure } from '@gartway-quest/shared/groups';
import type { ContentCatalog } from '../content/catalog.ts';
import type { Database } from '../db/client.ts';
import { classSession, group, groupAssessment, groupEvent, questRelease } from '../db/schema.ts';

type ClassRow = typeof classSession.$inferSelect;

export async function classInWorkspace(db: Database, workspaceId: string, classId: string) {
  const [found] = await db
    .select()
    .from(classSession)
    .where(and(eq(classSession.id, classId), eq(classSession.workspaceId, workspaceId)))
    .limit(1);
  return found;
}

function toStored(row: typeof groupEvent.$inferSelect): StoredEvent {
  return {
    type: row.type,
    placeId: row.placeId,
    stationId: row.stationId,
    taskId: row.taskId,
    payload: row.payload as Record<string, unknown>,
    occurredAt: row.occurredAt.toISOString(),
  };
}

/** Laufende Übersicht (F3): Station und Stand je Gruppe aus E1, E2 und dem letzten Ereignis. */
export async function classOverview(
  db: Database,
  catalog: ContentCatalog,
  session: ClassRow,
  now = new Date(),
): Promise<ClassOverview> {
  const groups = await db
    .select()
    .from(group)
    .where(eq(group.classSessionId, session.id))
    .orderBy(asc(group.createdAt), asc(group.name));
  const events = await db
    .select({
      groupId: groupEvent.groupId,
      type: groupEvent.type,
      placeId: groupEvent.placeId,
      stationId: groupEvent.stationId,
      payload: groupEvent.payload,
      occurredAt: groupEvent.occurredAt,
    })
    .from(groupEvent)
    .where(eq(groupEvent.classSessionId, session.id))
    .orderBy(asc(groupEvent.occurredAt));
  const pkg = catalog.all()[0];
  const stations = new Map(
    (pkg?.places ?? []).flatMap((place) =>
      place.stations.map((station) => [station.id, { place, station }] as const),
    ),
  );
  return {
    classId: session.id,
    label: session.label,
    generatedAt: now.toISOString(),
    groups: groups.map((entry) => {
      const own = events.filter((event) => event.groupId === entry.id);
      const completed = new Set(
        own
          .filter(
            (event) =>
              (event.type === 'E2' &&
                (event.payload as { status?: string }).status === 'completed') ||
              (event.type === 'E1' && (event.payload as { phase?: string }).phase === 'completed'),
          )
          .map((event) => event.stationId),
      );
      const open = own
        .filter(
          (event) =>
            event.type === 'E1' &&
            (event.payload as { phase?: string }).phase === 'started' &&
            !completed.has(event.stationId),
        )
        .at(-1);
      const where = open?.stationId ? stations.get(open.stationId) : undefined;
      return {
        groupId: entry.id,
        name: entry.name,
        figure: knownFigure(entry.figure),
        joined: entry.accessTokenHash !== null,
        current:
          open && where
            ? {
                placeId: where.place.id,
                placeName: where.place.name,
                stationId: where.station.id,
                stationTitle: where.station.title.standard,
                since: open.occurredAt.toISOString(),
              }
            : null,
        completedStations: completed.size,
        totalStations: stations.size,
        lastActivityAt: own.at(-1)?.occurredAt.toISOString() ?? null,
      };
    }),
  };
}

export async function groupInWorkspace(db: Database, workspaceId: string, groupId: string) {
  const [found] = await db
    .select({ group, session: classSession })
    .from(group)
    .innerJoin(classSession, eq(classSession.id, group.classSessionId))
    .where(and(eq(group.id, groupId), eq(classSession.workspaceId, workspaceId)))
    .limit(1);
  return found;
}

/** Gruppenansicht (F4) und Kompetenzraster (F5) mit den Einordnungen der Lehrkraft */
export async function groupObservations(
  db: Database,
  catalog: ContentCatalog,
  found: NonNullable<Awaited<ReturnType<typeof groupInWorkspace>>>,
): Promise<GroupObservations> {
  const rows = await db
    .select()
    .from(groupEvent)
    .where(eq(groupEvent.groupId, found.group.id))
    .orderBy(asc(groupEvent.occurredAt));
  const events = rows.map(toStored);
  const assessments = await db
    .select({ taskId: groupAssessment.taskId, level: groupAssessment.level })
    .from(groupAssessment)
    .where(eq(groupAssessment.groupId, found.group.id));
  const levels = new Map(assessments.map((entry) => [entry.taskId, entry.level]));
  const [release] = await db
    .select({ questId: questRelease.questId })
    .from(questRelease)
    .where(eq(questRelease.classSessionId, found.session.id))
    .limit(1);
  const pkg = (release && catalog.get(release.questId)) ?? catalog.all()[0];
  return {
    group: {
      id: found.group.id,
      name: found.group.name,
      figure: knownFigure(found.group.figure),
      classId: found.session.id,
      classLabel: found.session.label,
    },
    quest: {
      id: pkg?.id ?? release?.questId ?? 'was-ist-saechsisch',
      title: pkg?.title.standard ?? '',
      version: pkg?.version ?? '0.0.0',
      sampleNotice: pkg?.sampleNotice.standard ?? '',
    },
    indicators: observeGroup(events),
    context: observeContext(events),
    tasks: pkg
      ? observeTasks(events, pkg).map((task) => ({
          ...task,
          assessment: levels.get(task.taskId) ?? null,
        }))
      : [],
  };
}

/** Speichert oder entfernt die Einordnung der Lehrkraft für eine Aufgabe. */
export async function setAssessment(
  db: Database,
  groupId: string,
  teacherId: string,
  taskId: string,
  level: (typeof groupAssessment.$inferInsert)['level'] | null,
) {
  if (level === null) {
    await db
      .delete(groupAssessment)
      .where(and(eq(groupAssessment.groupId, groupId), eq(groupAssessment.taskId, taskId)));
    return;
  }
  await db
    .insert(groupAssessment)
    .values({ groupId, taskId, level, teacherId })
    .onConflictDoUpdate({
      target: [groupAssessment.groupId, groupAssessment.taskId],
      set: { level, teacherId, updatedAt: new Date() },
    });
}
