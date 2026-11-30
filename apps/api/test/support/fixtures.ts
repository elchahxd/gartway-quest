import { sql } from 'drizzle-orm';
import { inject } from 'vitest';
import { v7 as uuidv7 } from 'uuid';
import { createDatabase, type Database } from '../../src/db/client.ts';
import { classSession, group, questRelease, teacher, workspace } from '../../src/db/schema.ts';
import { createAccessToken, hashToken } from '../../src/services/group-access.ts';

export const QUEST = 'was-ist-saechsisch';

export function connect() {
  return createDatabase(inject('databaseUrl'));
}

export async function resetDatabase(db: Database) {
  await db.execute(sql`
    truncate table group_event, release_decision, image_contribution, quest_release,
      workshop_feedback, workshop_decision, teacher_session, "group", class_session, workspace, teacher,
      deletion_log restart identity cascade
  `);
}

const HOUR = 60 * 60 * 1000;

export interface SeedOptions {
  coreTargetGroup?: boolean;
  consent?: boolean;
  releasedPlaces?: string[];
  accessExpiresAt?: Date;
  workshopMode?: boolean;
}

/** Legt Lehrkraft, Mandant, Lerngruppe, eine beigetretene Gruppe und Freigaben an. */
export async function seedGroup(db: Database, options: SeedOptions = {}) {
  const now = Date.now();
  const [owner] = await db
    .insert(teacher)
    .values({ provider: 'demo', subject: `pseudonym-${uuidv7()}` })
    .returning();
  const [space] = await db
    .insert(workspace)
    .values({ kind: 'school', ownerId: owner!.id })
    .returning();
  const [session] = await db
    .insert(classSession)
    .values({
      workspaceId: space!.id,
      teacherId: owner!.id,
      label: 'Klasse 6b',
      coreTargetGroup: options.coreTargetGroup ?? true,
      consentConfirmedAt: (options.consent ?? true) ? new Date(now) : null,
      workshopMode: options.workshopMode ?? false,
      classCode: uuidv7().slice(-6).toUpperCase(),
      expiresAt: new Date(now + 24 * HOUR),
    })
    .returning();
  const token = createAccessToken();
  const [joined] = await db
    .insert(group)
    .values({
      classSessionId: session!.id,
      name: 'Luchs',
      accessTokenHash: hashToken(token),
      joinedAt: new Date(now),
      accessExpiresAt: options.accessExpiresAt ?? new Date(now + 24 * HOUR),
    })
    .returning();
  for (const placeId of options.releasedPlaces ?? ['bastei']) {
    await db.insert(questRelease).values({ classSessionId: session!.id, questId: QUEST, placeId });
  }
  return { teacher: owner!, workspace: space!, classSession: session!, group: joined!, token };
}

/** Ein gültiger Stapel mit einem Ereignis je Art an der Bastei. */
export function sampleEvents(placeId = 'bastei') {
  const at = (minute: number) => new Date(Date.UTC(2026, 10, 27, 9, minute)).toISOString();
  const station = { questId: QUEST, placeId, stationId: `${placeId}-aussicht` };
  const task = { ...station, taskId: `${placeId}-schaetzfrage` };
  return [
    { id: uuidv7(), occurredAt: at(0), ...station, type: 'E1', phase: 'started' },
    { id: uuidv7(), occurredAt: at(2), ...task, type: 'E5', level: 'hint' },
    { id: uuidv7(), occurredAt: at(3), ...task, type: 'E6', changed: true },
    { id: uuidv7(), occurredAt: at(4), ...task, type: 'E3', attempts: 2 },
    { id: uuidv7(), occurredAt: at(4), ...task, type: 'E4', steps: ['schaetzen', 'hinweis'] },
    {
      id: uuidv7(),
      occurredAt: at(5),
      ...task,
      type: 'E7',
      inputs: { navigation: 4, protocol: 2, research: 1 },
    },
    { id: uuidv7(), occurredAt: at(5), ...task, type: 'E8', used: true },
    { id: uuidv7(), occurredAt: at(6), ...station, type: 'E9', activeSeconds: 312 },
    { id: uuidv7(), occurredAt: at(6), ...station, type: 'E2', status: 'completed' },
    { id: uuidv7(), occurredAt: at(6), ...station, type: 'E1', phase: 'completed' },
    {
      id: uuidv7(),
      occurredAt: at(9),
      questId: QUEST,
      type: 'E10',
      offlineFrom: at(1),
      offlineUntil: at(8),
      queuedEvents: 10,
    },
  ];
}

/** Legt eine Lerngruppe mit Klassencode und noch nicht beigetretenen Gruppen an. */
export async function seedClass(
  db: Database,
  options: SeedOptions & { code?: string; groups?: string[]; expiresAt?: Date } = {},
) {
  const now = Date.now();
  const [owner] = await db
    .insert(teacher)
    .values({ provider: 'demo', subject: `pseudonym-${uuidv7()}` })
    .returning();
  const [space] = await db
    .insert(workspace)
    .values({ kind: 'school', ownerId: owner!.id })
    .returning();
  const [session] = await db
    .insert(classSession)
    .values({
      workspaceId: space!.id,
      teacherId: owner!.id,
      label: 'Klasse 6b',
      coreTargetGroup: options.coreTargetGroup ?? true,
      consentConfirmedAt: (options.consent ?? true) ? new Date(now) : null,
      classCode: options.code ?? 'SANDST',
      expiresAt: options.expiresAt ?? new Date(now + 24 * HOUR),
    })
    .returning();
  const groups = [];
  for (const name of options.groups ?? ['Luchs', 'Fischotter']) {
    const [created] = await db
      .insert(group)
      .values({ classSessionId: session!.id, name, accessExpiresAt: new Date(now + 24 * HOUR) })
      .returning();
    groups.push(created!);
  }
  for (const placeId of options.releasedPlaces ?? ['bastei']) {
    await db.insert(questRelease).values({ classSessionId: session!.id, questId: QUEST, placeId });
  }
  return { classSession: session!, groups };
}
