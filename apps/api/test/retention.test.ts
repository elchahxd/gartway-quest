import { randomUUID } from 'node:crypto';
import { count, eq } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RENDERER_VERSION, type CollageInput } from '@gartway-quest/shared/collage';
import { GRAPHICS_VERSION, ITEM_GRAPHICS } from '@gartway-quest/shared/graphics';
import { workspaceOverview } from '@gartway-quest/shared/teacher';
import { buildApp, DEFAULT_CONTENT_DIR } from '../src/app.ts';
import { ContentCatalog } from '../src/content/catalog.ts';
import {
  classSession,
  deletionLog,
  group,
  groupEvent,
  imageContribution,
  questRelease,
  teacher,
  workshopFeedback,
  workspace,
} from '../src/db/schema.ts';
import { seedSample } from '../src/demo/sample.ts';
import {
  applyDeletionLog,
  exportDeletionLog,
  importDeletionLog,
} from '../src/services/deletion-log.ts';
import {
  applyRetention,
  retentionDue,
  schoolYearEndAfter,
  startRetention,
} from '../src/services/retention.ts';
import { completeClass, removeGroup } from '../src/services/teacher-area.ts';
import { QUEST, connect, resetDatabase, sampleEvents, seedGroup } from './support/fixtures.ts';

const database = connect();
const catalog = ContentCatalog.fromDirectory(DEFAULT_CONTENT_DIR);
const app = await buildApp({
  db: database.db,
  catalog,
  demoLogin: true,
  visitorCopiesPerHour: 1000,
});
const db = database.db;

afterAll(async () => {
  await app.close();
  await database.close();
});
beforeEach(() => resetDatabase(db));

const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;
const items = Object.keys(ITEM_GRAPHICS).sort().slice(0, 6);

function collage(): CollageInput {
  return {
    questId: QUEST,
    itemIds: items,
    params: { arrangement: 'circle', size: 3, mood: 'kobalt', seed: 2026 },
    versions: { content: '1.0.0', graphics: GRAPHICS_VERSION, renderer: RENDERER_VERSION },
  };
}

function post(url: string, token: string, payload: object) {
  return app.inject({
    method: 'POST',
    url,
    headers: { authorization: `Bearer ${token}` },
    payload,
  });
}

/** Gruppe mit Ereignissen, Bildbeitrag und Werkstatt-Rückmeldung */
async function seedWithData() {
  const seeded = await seedGroup(db, { workshopMode: true });
  const events = await post(`/api/v1/groups/${seeded.group.id}/events`, seeded.token, {
    events: sampleEvents(),
  });
  expect(events.statusCode).toBe(200);
  const contribution = await post(`/api/v1/groups/${seeded.group.id}/contributions`, seeded.token, {
    id: uuidv7(),
    input: collage(),
  });
  expect(contribution.statusCode).toBe(200);
  const feedback = await post(`/api/v1/groups/${seeded.group.id}/workshop-feedback`, seeded.token, {
    id: randomUUID(),
    questId: QUEST,
    taskId: 'bastei-schaetzfrage',
    contentVersion: '1.1.0',
    fun: 3,
    difficulty: 2,
    understandable: 3,
    tags: [],
  });
  expect(feedback.statusCode).toBe(201);
  return seeded;
}

async function counts() {
  const of = async (table: typeof group | typeof groupEvent | typeof imageContribution) =>
    (await db.select({ value: count() }).from(table))[0]!.value;
  return {
    groups: await of(group),
    events: await of(groupEvent),
    contributions: await of(imageContribution),
    classes: (await db.select({ value: count() }).from(classSession))[0]!.value,
  };
}

/** Setzt Anlage und Ende einer Lerngruppe, als wäre sie zu dieser Zeit entstanden. */
async function backdate(id: string, createdAt: Date, expiresAt: Date) {
  await db.update(classSession).set({ createdAt, expiresAt }).where(eq(classSession.id, id));
}

describe('Schuljahresende', () => {
  it('endet mit dem 31. Juli, gelöscht wird ab Mitternacht in Berlin', () => {
    const end = new Date('2027-07-31T22:00:00Z');
    expect(schoolYearEndAfter(new Date('2026-09-01T08:00:00Z'))).toEqual(end);
    expect(schoolYearEndAfter(new Date('2027-07-31T21:59:00Z'))).toEqual(end);
    // 00:30 Uhr am 1. August in Berlin gehört schon zum nächsten Schuljahr
    expect(schoolYearEndAfter(new Date('2027-07-31T22:30:00Z'))).toEqual(
      new Date('2028-07-31T22:00:00Z'),
    );
    // Im Winter gilt Normalzeit (UTC+1)
    expect(schoolYearEndAfter(new Date('2026-12-01T00:00:00Z'), '01-31')).toEqual(
      new Date('2027-01-31T23:00:00Z'),
    );
  });

  it('nimmt die frühere Frist: zwölf Wochen nach Abschluss oder Schuljahresende', () => {
    const createdAt = new Date('2026-09-01T08:00:00Z');
    const early = new Date('2027-03-01T12:00:00Z');
    expect(retentionDue({ createdAt, expiresAt: early })).toEqual(
      new Date(early.getTime() + 12 * WEEK),
    );
    const late = new Date('2027-06-15T12:00:00Z');
    expect(retentionDue({ createdAt, expiresAt: late })).toEqual(new Date('2027-07-31T22:00:00Z'));
  });
});

describe('Löschregel mit gestellter Uhr', () => {
  it('löscht zwölf Wochen nach Abschluss der Quest alle Gruppendaten, einmal', async () => {
    const seeded = await seedWithData();
    const completedAt = new Date('2026-11-28T10:00:00Z');
    await backdate(
      seeded.classSession.id,
      new Date('2026-09-01T08:00:00Z'),
      new Date('2027-09-01T08:00:00Z'),
    );
    expect(await completeClass(db, seeded.workspace, seeded.classSession.id, completedAt)).toBe(
      seeded.classSession.id,
    );
    const before = await counts();
    expect(before).toEqual({
      groups: 1,
      events: sampleEvents().length,
      contributions: 1,
      classes: 1,
    });

    expect(await applyRetention(db, new Date(completedAt.getTime() + 12 * WEEK - 60_000))).toBe(0);
    expect(await counts()).toEqual(before);

    expect(await applyRetention(db, new Date(completedAt.getTime() + 12 * WEEK))).toBe(1);
    expect(await counts()).toEqual({ groups: 0, events: 0, contributions: 0, classes: 0 });
    const log = await db.select().from(deletionLog);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({
      entity: 'class_session',
      entityId: seeded.classSession.id,
      reason: 'retention',
    });
    // Rückmeldungen der Werkstatt kennen keine Gruppe und bleiben beim Mandanten
    expect(await db.select().from(workshopFeedback)).toHaveLength(1);
    // Ein zweiter Lauf findet nichts mehr
    expect(await applyRetention(db, new Date(completedAt.getTime() + 13 * WEEK))).toBe(0);
    expect(await db.select().from(deletionLog)).toHaveLength(1);
  });

  it('löscht zum Schuljahresende auch laufende Lerngruppen, die Beispielklasse nie', async () => {
    const seeded = await seedWithData();
    await seedSample(db, catalog, new Date('2026-09-01T08:00:00Z'));
    const sampleClasses = await db
      .select({ id: classSession.id })
      .from(classSession)
      .innerJoin(workspace, eq(workspace.id, classSession.workspaceId))
      .where(eq(workspace.kind, 'sample'));
    for (const { id } of sampleClasses) {
      await backdate(id, new Date('2026-09-01T08:00:00Z'), new Date('2027-09-01T08:00:00Z'));
    }
    await backdate(
      seeded.classSession.id,
      new Date('2027-03-01T08:00:00Z'),
      new Date('2028-03-01T08:00:00Z'),
    );
    expect(await applyRetention(db, new Date('2027-07-31T21:59:00Z'))).toBe(0);
    expect(await applyRetention(db, new Date('2027-07-31T22:00:00Z'))).toBe(1);
    const left = await db.select({ id: classSession.id }).from(classSession);
    expect(left.map((row) => row.id).sort()).toEqual(sampleClasses.map((row) => row.id).sort());
    expect(
      await db.select().from(group).where(eq(group.classSessionId, seeded.classSession.id)),
    ).toHaveLength(0);
  });

  it('nennt der Lehrkraft das Löschdatum und schließt die Quest ab', async () => {
    await seedSample(db, catalog);
    const signIn = await app.inject({ method: 'POST', url: '/api/v1/teacher/sign-in' });
    const cookie = String(signIn.headers['set-cookie']).split(';')[0]!;
    const overview = workspaceOverview.parse(signIn.json());
    const csrf = overview.session.csrfToken!;
    const headers = { cookie, 'x-csrf-token': csrf };
    const copy = overview.classes[0]!;
    // Eine Besucherkopie verschwindet mit ihrem Ablauf nach 24 Stunden
    expect(copy.completed).toBe(false);
    expect(copy.deletesAt).toBe(overview.session.workspace.expiresAt);

    const target = copy.groups[0]!;
    const joined = await app.inject({
      method: 'POST',
      url: `/api/v1/classes/${copy.classCode}/groups/${target.id}/join`,
      payload: { figure: 'biber' },
    });
    const token = joined.json().token as string;
    const completed = await app.inject({
      method: 'POST',
      url: `/api/v1/teacher/classes/${copy.id}/complete`,
      headers,
    });
    expect(completed.statusCode).toBe(204);
    const after = workspaceOverview.parse(
      (await app.inject({ url: '/api/v1/teacher/workspace', headers: { cookie } })).json(),
    );
    expect(after.classes[0]!.completed).toBe(true);

    // Das Gerät erfährt beim nächsten Kontakt, dass sein Zugang vorbei ist
    const session = await app.inject({
      url: `/api/v1/groups/${target.id}/session`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(session.statusCode).toBe(410);
    const stored = async () =>
      (await db.select().from(groupEvent).where(eq(groupEvent.classSessionId, copy.id))).length;
    const known = await stored();
    const events = await post(`/api/v1/groups/${target.id}/events`, token, {
      events: sampleEvents(),
    });
    expect(events.statusCode).toBe(410);
    expect(await stored()).toBe(known);

    // Ändern geht nicht mehr, löschen schon
    const rename = await app.inject({
      method: 'PATCH',
      url: `/api/v1/teacher/groups/${target.id}`,
      headers,
      payload: { name: 'Biber' },
    });
    expect(rename.statusCode).toBe(409);
    expect(rename.json().error).toBe('quest_completed');
    const remove = await app.inject({
      method: 'DELETE',
      url: `/api/v1/teacher/groups/${target.id}`,
      headers,
    });
    expect(remove.statusCode).toBe(204);
    const again = await app.inject({
      method: 'POST',
      url: `/api/v1/teacher/classes/${copy.id}/complete`,
      headers,
    });
    expect(again.statusCode).toBe(204);
    const anonymous = await app.inject({
      method: 'POST',
      url: `/api/v1/teacher/classes/${copy.id}/complete`,
    });
    expect(anonymous.statusCode).toBe(401);
  });
});

describe('Zeitplan im API-Prozess', () => {
  it('läuft sofort und dann im Abstand, meldet Löschungen und Fehler, nie doppelt', async () => {
    const seeded = await seedWithData();
    // Seit 13 Wochen abgelaufen, also fällig
    await backdate(
      seeded.classSession.id,
      new Date(Date.now() - 20 * WEEK),
      new Date(Date.now() - 13 * WEEK),
    );
    const info = vi.fn<(message: string) => void>();
    const error = vi.fn<(message: string) => void>();
    const timer = startRetention(db, { info, error }, undefined, 60_000);
    try {
      await vi.waitFor(() =>
        expect(info).toHaveBeenCalledWith('Löschregel: 1 Lerngruppen gelöscht.'),
      );
      expect((await counts()).classes).toBe(0);
      expect(error).not.toHaveBeenCalled();
    } finally {
      clearInterval(timer);
    }

    // Ein Fehler der Datenbank landet mit Fehlercode im Protokoll, ohne seine Meldung
    // mit Kennungen und Parametern, der Zeitplan läuft weiter
    let calls = 0;
    const failing = {
      select: () => {
        calls += 1;
        throw Object.assign(
          new Error(`Failed query: select … params: ${seeded.classSession.id},Köder qzxv`),
          { cause: { code: '57P01' } },
        );
      },
    } as unknown as typeof db;
    const second = startRetention(failing, { info, error }, undefined, 20);
    try {
      await vi.waitFor(() => expect(calls).toBeGreaterThanOrEqual(2));
      expect(error).toHaveBeenCalledWith('Löschregel gescheitert, Fehlercode 57P01.');
      const logged = JSON.stringify(error.mock.calls);
      expect(logged).not.toContain('Köder');
      expect(logged).not.toContain(seeded.classSession.id);
    } finally {
      clearInterval(second);
    }

    // Ein langsamer Lauf wird nicht von einem zweiten überholt
    let open = 0;
    let most = 0;
    const slow = {
      select: () => {
        open += 1;
        most = Math.max(most, open);
        return {
          from: () => ({
            innerJoin: () => ({
              where: () =>
                new Promise((resolve) =>
                  setTimeout(() => {
                    open -= 1;
                    resolve([]);
                  }, 80),
                ),
            }),
          }),
        };
      },
    } as unknown as typeof db;
    const third = startRetention(slow, { info, error }, undefined, 10);
    try {
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(most).toBe(1);
    } finally {
      clearInterval(third);
    }
  });
});

describe('Gruppenzugang nach F8 und nach Ablauf', () => {
  it('ausstehende Ereignisse, Bilder und Rückmeldungen legen nach F8 nichts neu an', async () => {
    const seeded = await seedGroup(db, { workshopMode: true });
    expect(await removeGroup(db, seeded.workspace, seeded.group.id)).toBe(seeded.classSession.id);
    const base = `/api/v1/groups/${seeded.group.id}`;
    const events = await post(`${base}/events`, seeded.token, { events: sampleEvents() });
    const contribution = await post(`${base}/contributions`, seeded.token, {
      id: uuidv7(),
      input: collage(),
    });
    const feedback = await post(`${base}/workshop-feedback`, seeded.token, {
      id: randomUUID(),
      questId: QUEST,
      taskId: 'bastei-schaetzfrage',
      contentVersion: '1.1.0',
      fun: 1,
      difficulty: 1,
      understandable: 1,
      tags: [],
    });
    const session = await app.inject({
      url: `${base}/session`,
      headers: { authorization: `Bearer ${seeded.token}` },
    });
    expect([events, contribution, feedback, session].map((reply) => reply.statusCode)).toEqual([
      410, 410, 410, 410,
    ]);
    expect(await counts()).toMatchObject({ groups: 0, events: 0, contributions: 0 });
    expect(await db.select().from(workshopFeedback)).toHaveLength(0);
  });

  it('ein abgelaufener Zugang legt auch mit ausstehenden Ereignissen nichts an', async () => {
    const seeded = await seedGroup(db, { accessExpiresAt: new Date(Date.now() - 1000) });
    const events = await post(`/api/v1/groups/${seeded.group.id}/events`, seeded.token, {
      events: sampleEvents(),
    });
    expect(events.statusCode).toBe(410);
    const contribution = await post(
      `/api/v1/groups/${seeded.group.id}/contributions`,
      seeded.token,
      {
        id: uuidv7(),
        input: collage(),
      },
    );
    expect(contribution.statusCode).toBe(410);
    expect(await counts()).toMatchObject({ events: 0, contributions: 0 });
  });

  it('meldet dem Gerät das tatsächliche Ende des Zugangs', async () => {
    const seeded = await seedGroup(db);
    const end = new Date(Date.now() + 2 * DAY);
    await db
      .update(classSession)
      .set({ expiresAt: end })
      .where(eq(classSession.id, seeded.classSession.id));
    await db
      .update(group)
      .set({ accessExpiresAt: new Date(Date.now() + 30 * DAY) })
      .where(eq(group.id, seeded.group.id));
    const session = await app.inject({
      url: `/api/v1/groups/${seeded.group.id}/session`,
      headers: { authorization: `Bearer ${seeded.token}` },
    });
    expect(session.json().accessExpiresAt).toBe(end.toISOString());
  });
});

describe('Wiederherstellung aus der Sicherung', () => {
  it('wendet vor der Freischaltung alle Löschungen erneut an', async () => {
    const seeded = await seedWithData();
    // Sicherung: Stand aller Tabellen mit Gruppendaten
    const backup = {
      teacher: await db.select().from(teacher),
      workspace: await db.select().from(workspace),
      classSession: await db.select().from(classSession),
      group: await db.select().from(group),
      questRelease: await db.select().from(questRelease),
      groupEvent: await db.select().from(groupEvent),
      imageContribution: await db.select().from(imageContribution),
      deletionLog: await db.select().from(deletionLog),
    };
    expect(backup.deletionLog).toHaveLength(0);

    // Nach der Sicherung löscht die Lehrkraft die Gruppe (F8)
    await removeGroup(db, seeded.workspace, seeded.group.id);
    const exported = await exportDeletionLog(db);
    expect(exported.trim().split('\n')).toHaveLength(1);

    // Rückspielung der älteren Sicherung: die Gruppe ist wieder da
    await resetDatabase(db);
    await db.insert(teacher).values(backup.teacher);
    await db.insert(workspace).values(backup.workspace);
    await db.insert(classSession).values(backup.classSession);
    await db.insert(group).values(backup.group);
    await db.insert(questRelease).values(backup.questRelease);
    await db.insert(groupEvent).values(backup.groupEvent);
    await db.insert(imageContribution).values(backup.imageContribution);
    expect(await counts()).toMatchObject({ groups: 1, contributions: 1 });

    // Vor der Freischaltung: gesichertes Löschprotokoll einlesen und anwenden
    expect(await importDeletionLog(db, exported)).toBe(1);
    expect(await importDeletionLog(db, exported)).toBe(0);
    expect(await applyDeletionLog(db)).toBe(1);
    expect(await counts()).toEqual({ groups: 0, events: 0, contributions: 0, classes: 1 });
    expect(await applyDeletionLog(db)).toBe(0);
    const log = await db.select().from(deletionLog);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ entity: 'group', entityId: seeded.group.id });
  });

  it('weist ein verändertes Löschprotokoll ab', async () => {
    await expect(importDeletionLog(db, '{"id":"x","entity":"group"}\n')).rejects.toThrow();
  });
});
