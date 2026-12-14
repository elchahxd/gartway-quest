import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp, DEFAULT_CONTENT_DIR } from '../src/app.ts';
import { ContentCatalog } from '../src/content/catalog.ts';
import {
  classSession,
  deletionLog,
  group,
  groupEvent,
  teacher,
  workspace,
} from '../src/db/schema.ts';
import {
  applyDeletionLog,
  berlinClock,
  removeVisitorCopies,
  resetDemo,
  resetDue,
  startDemoService,
} from '../src/demo/operations.ts';
import {
  SAMPLE_GROUPS,
  eventsFor,
  sampleDayStart,
  seedSample,
  stableUuid,
} from '../src/demo/sample.ts';
import { classesOf } from '../src/services/teacher-area.ts';
import { connect, resetDatabase } from './support/fixtures.ts';

const database = connect();
const catalog = ContentCatalog.fromDirectory(DEFAULT_CONTENT_DIR);
const app = await buildApp({
  db: database.db,
  catalog,
  demoLogin: true,
  visitorCopiesPerHour: 1000,
});

afterAll(async () => {
  await app.close();
  await database.close();
});
beforeEach(() => resetDatabase(database.db));

async function signIn() {
  const response = await app.inject({ method: 'POST', url: '/api/v1/teacher/sign-in' });
  expect(response.statusCode).toBe(200);
  return response.json() as { session: { workspace: { id: string } } };
}

describe('Beispielklasse', () => {
  it('ist bei jedem Einspielen gleich, mit festen Kennungen', async () => {
    const now = new Date('2026-11-28T10:00:00Z');
    const ids = await seedSample(database.db, catalog, now);
    const space = { id: ids.workspace, kind: 'sample', expiresAt: null } as const;
    const first = await classesOf(database.db, space, undefined, now);
    await seedSample(database.db, catalog, now);
    const second = await classesOf(database.db, space, undefined, now);
    expect(second).toEqual(first);
    expect(first[0]!.groups.map((g) => g.id)).toEqual(
      SAMPLE_GROUPS.map((entry) => stableUuid(`gruppe:${entry.name}`)),
    );
    expect(first[0]!.contributions.filter((c) => c.state === 'released')).toHaveLength(3);
  });

  it('hat realistische Ereignisse, die alle dem strengen Schema genügen', () => {
    const pkg = catalog.get('was-ist-saechsisch')!;
    const day = sampleDayStart(new Date('2026-11-28T10:00:00Z'));
    const all = SAMPLE_GROUPS.flatMap((entry) => eventsFor(pkg, entry, day));
    const types = new Set(all.map((event) => event.type));
    for (const type of ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10']) {
      expect(types).toContain(type);
    }
    expect(new Set(all.map((event) => event.id)).size).toBe(all.length);
    const silent = eventsFor(
      pkg,
      SAMPLE_GROUPS.find((entry) => entry.name === 'Wanderfalke')!,
      day,
    );
    expect(silent).toEqual([]);
  });
});

describe('nächtlicher Reset', () => {
  it('entfernt Besucherkopien, spielt den Beispielstand neu ein und wendet Löschungen erneut an', async () => {
    await seedSample(database.db, catalog);
    const copy = await signIn();
    // Eine Löschung, die nach dem Stand der Beispielklasse geschah, etwa vor einer Wiederherstellung
    const lynx = stableUuid('gruppe:Luchs');
    await database.db
      .insert(deletionLog)
      .values({ entity: 'group', entityId: lynx, reason: 'teacher_request' });

    const result = await resetDemo(database.db, catalog);
    expect(result.copies).toBe(1);
    expect(result.reapplied).toBeGreaterThanOrEqual(1);
    const left = await database.db
      .select()
      .from(workspace)
      .where(eq(workspace.id, copy.session.workspace.id));
    expect(left).toEqual([]);
    // Mit der Kopie verschwinden ihre Lerngruppen samt Gruppen und die Lehrkraft der Kopie
    expect(
      await database.db
        .select()
        .from(classSession)
        .where(eq(classSession.workspaceId, copy.session.workspace.id)),
    ).toEqual([]);
    expect((await database.db.select().from(teacher)).map((row) => row.subject)).toEqual([
      'beispiel-lehrkraft',
    ]);
    expect(await database.db.select().from(group).where(eq(group.id, lynx))).toEqual([]);
    expect(await database.db.select().from(groupEvent).where(eq(groupEvent.groupId, lynx))).toEqual(
      [],
    );
    const otter = await database.db
      .select()
      .from(group)
      .where(eq(group.id, stableUuid('gruppe:Fischotter')));
    expect(otter).toHaveLength(1);
  });

  it('Löschungen erneut anwenden ist idempotent', async () => {
    await seedSample(database.db, catalog);
    await database.db
      .insert(deletionLog)
      .values({ entity: 'group', entityId: stableUuid('gruppe:Eisvogel'), reason: 'expiry' });
    expect(await applyDeletionLog(database.db)).toBe(1);
    expect(await applyDeletionLog(database.db)).toBe(0);
  });

  it('entfernt stündlich nur abgelaufene Kopien', async () => {
    await seedSample(database.db, catalog);
    await signIn();
    expect(await removeVisitorCopies(database.db, new Date(), false)).toBe(0);
    const later = new Date(Date.now() + 25 * 60 * 60 * 1000);
    expect(await removeVisitorCopies(database.db, later, false)).toBe(1);
    const log = await database.db
      .select()
      .from(deletionLog)
      .where(eq(deletionLog.reason, 'expiry'));
    expect(log.map((entry) => entry.entity).sort()).toEqual(['teacher', 'workspace']);
  });

  it('ist um 03:30 Uhr in Berlin fällig, auch über die Zeitumstellung, und nur einmal je Tag', () => {
    // Winterzeit: 03:30 MEZ = 02:30 UTC
    expect(resetDue(new Date('2026-11-29T02:30:00Z'), undefined)).toBe('2026-11-29');
    expect(resetDue(new Date('2026-11-29T02:29:00Z'), undefined)).toBeUndefined();
    expect(resetDue(new Date('2026-11-29T02:45:00Z'), '2026-11-29')).toBeUndefined();
    // Sommerzeit: 03:30 MESZ = 01:30 UTC
    expect(resetDue(new Date('2027-06-15T01:30:00Z'), '2027-06-14')).toBe('2027-06-15');
    expect(berlinClock(new Date('2027-06-15T01:30:00Z'))).toEqual({
      day: '2027-06-15',
      hour: 3,
      minute: 30,
    });
  });
});

describe('Dienst der Demo im Hintergrund', () => {
  it('meldet einen Fehler nur mit Fehlercode, ohne Meldung und Parameter', async () => {
    await seedSample(database.db, catalog);
    let selects = 0;
    // Die erste Abfrage findet die Beispielklasse, jede weitere scheitert
    const failing = new Proxy(database.db, {
      get(target, property, receiver) {
        if (property === 'select' && ++selects > 1) {
          return () => {
            throw Object.assign(new Error('Failed query: select … params: Köder qzxv'), {
              cause: { code: '57P01' },
            });
          };
        }
        return Reflect.get(target, property, receiver) as unknown;
      },
    });
    const info = vi.fn<(message: string) => void>();
    const error = vi.fn<(message: string) => void>();
    const timer = await startDemoService(failing, catalog, { info, error });
    clearInterval(timer);
    expect(error.mock.calls).toEqual([['Demo-Dienst gescheitert, Fehlercode 57P01.']]);
  });
});
