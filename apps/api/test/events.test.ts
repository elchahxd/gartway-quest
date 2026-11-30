import { count, eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { classSession, group, groupEvent, questRelease } from '../src/db/schema.ts';
import { connect, resetDatabase, sampleEvents, seedGroup } from './support/fixtures.ts';

const database = connect();
const app = await buildApp({ db: database.db });

afterAll(async () => {
  await app.close();
  await database.close();
});
beforeEach(() => resetDatabase(database.db));

function send(groupId: string, token: string | null, events: unknown[]) {
  return app.inject({
    method: 'POST',
    url: `/api/v1/groups/${groupId}/events`,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload: { events },
  });
}

async function storedEvents() {
  const [row] = await database.db.select({ n: count() }).from(groupEvent);
  return row!.n;
}

describe('POST /api/v1/groups/{id}/events', () => {
  it('legt jedes Ereignis genau einmal an, auch fünfmal und in vertauschter Reihenfolge gesendet', async () => {
    const { group: joined, token } = await seedGroup(database.db);
    const events = sampleEvents();
    const ids = events.map((event) => event.id);

    const first = await send(joined.id, token, events);
    expect(first.statusCode).toBe(200);
    expect(first.json()).toEqual({ accepted: ids, duplicates: [], discarded: [] });

    for (let round = 0; round < 4; round++) {
      const again = await send(joined.id, token, events);
      expect(again.json()).toEqual({ accepted: [], duplicates: ids, discarded: [] });
    }
    const reversed = [...events].reverse();
    const shuffled = await send(joined.id, token, reversed);
    expect(shuffled.json()).toEqual({
      accepted: [],
      duplicates: reversed.map((event) => event.id),
      discarded: [],
    });

    expect(await storedEvents()).toBe(events.length);
    const rows = await database.db
      .select()
      .from(groupEvent)
      .where(eq(groupEvent.groupId, joined.id));
    expect(new Set(rows.map((row) => row.id))).toEqual(new Set(ids));
  });

  it('nimmt einen Stapel mit teils neuen, teils bekannten Ereignissen richtig auf', async () => {
    const { group: joined, token } = await seedGroup(database.db);
    const events = sampleEvents();
    await send(joined.id, token, events.slice(0, 5));
    const mixed = await send(joined.id, token, [...events.slice(3), events[3]]);
    expect(mixed.json()).toEqual({
      accepted: events.slice(5).map((event) => event.id),
      duplicates: [events[3]!.id, events[4]!.id, events[3]!.id],
      discarded: [],
    });
    expect(await storedEvents()).toBe(events.length);
  });

  it.each([
    ['name', { name: 'Luchs' }],
    ['lat', { lat: 50.96 }],
    ['vote', { vote: 'b' }],
  ])(
    'weist ein Ereignis mit zusätzlichem Feld %s ab und speichert nichts',
    async (field, extra) => {
      const { group: joined, token } = await seedGroup(database.db);
      const events = sampleEvents();
      events[6] = { ...events[6]!, ...extra } as (typeof events)[number];
      const response = await send(joined.id, token, events);
      expect(response.statusCode).toBe(400);
      expect(response.json().error).toBe('invalid_request');
      expect(JSON.stringify(response.json())).toContain(field);
      expect(await storedEvents()).toBe(0);
    },
  );

  it('verwirft Ereignisse außerhalb der Kernzielgruppe vor dem Schreiben', async () => {
    const { group: joined, token } = await seedGroup(database.db, { coreTargetGroup: false });
    const events = sampleEvents();
    const response = await send(joined.id, token, events);
    expect(response.statusCode).toBe(200);
    expect(response.json().accepted).toEqual([]);
    expect(response.json().discarded).toEqual(
      events.map((event) => ({ id: event.id, reason: 'not_core_target_group' })),
    );
    expect(await storedEvents()).toBe(0);
  });

  it('verwirft Ereignisse ohne bestätigte Einwilligung', async () => {
    const { group: joined, token } = await seedGroup(database.db, { consent: false });
    const response = await send(joined.id, token, sampleEvents());
    expect(new Set(response.json().discarded.map((d: { reason: string }) => d.reason))).toEqual(
      new Set(['consent_missing']),
    );
    expect(await storedEvents()).toBe(0);
  });

  it('verwirft Ereignisse an Orten ohne Freigabe und nach Widerruf der Freigabe', async () => {
    const seeded = await seedGroup(database.db, { releasedPlaces: ['bastei'] });
    const freiberg = sampleEvents('freiberg').slice(0, 3);
    const response = await send(seeded.group.id, seeded.token, freiberg);
    expect(response.json().discarded).toEqual(
      freiberg.map((event) => ({ id: event.id, reason: 'no_release' })),
    );

    await database.db
      .update(questRelease)
      .set({ revokedAt: new Date() })
      .where(eq(questRelease.classSessionId, seeded.classSession.id));
    const bastei = sampleEvents('bastei');
    const afterRevoke = await send(seeded.group.id, seeded.token, bastei);
    expect(afterRevoke.json().accepted).toEqual([]);
    expect(afterRevoke.json().discarded).toHaveLength(bastei.length);
    expect(await storedEvents()).toBe(0);
  });

  it('legt mit abgelaufenem Gruppenzugang nichts mehr an', async () => {
    const { group: joined, token } = await seedGroup(database.db, {
      accessExpiresAt: new Date(Date.now() - 1000),
    });
    const response = await send(joined.id, token, sampleEvents());
    expect(response.statusCode).toBe(410);
    expect(await storedEvents()).toBe(0);
  });

  it('legt nach Ablauf der Lerngruppe nichts mehr an', async () => {
    const seeded = await seedGroup(database.db);
    await database.db
      .update(classSession)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(classSession.id, seeded.classSession.id));
    const response = await send(seeded.group.id, seeded.token, sampleEvents());
    expect(response.statusCode).toBe(410);
    expect(await storedEvents()).toBe(0);
  });

  it('legt für eine gelöschte Gruppe auch mit ausstehenden Ereignissen nichts an', async () => {
    const { group: joined, token } = await seedGroup(database.db);
    await database.db.delete(group).where(eq(group.id, joined.id));
    const response = await send(joined.id, token, sampleEvents());
    expect(response.statusCode).toBe(410);
    expect(await storedEvents()).toBe(0);
  });

  it('verlangt das passende Zugangs-Token', async () => {
    const first = await seedGroup(database.db);
    const second = await seedGroup(database.db);
    expect((await send(first.group.id, null, sampleEvents())).statusCode).toBe(401);
    expect((await send(first.group.id, second.token, sampleEvents())).statusCode).toBe(401);
    expect(await storedEvents()).toBe(0);
  });

  it('meldet die Ergebnisse als Zähler unter /metrics', async () => {
    const fresh = await buildApp({ db: database.db });
    const { group: joined, token } = await seedGroup(database.db);
    const events = sampleEvents();
    for (let round = 0; round < 2; round++) {
      await fresh.inject({
        method: 'POST',
        url: `/api/v1/groups/${joined.id}/events`,
        headers: { authorization: `Bearer ${token}` },
        payload: { events },
      });
    }
    const metrics = await fresh.inject({ method: 'GET', url: '/metrics' });
    await fresh.close();
    expect(metrics.headers['content-type']).toContain('text/plain');
    expect(metrics.body).toContain(
      `gartway_group_events_total{result="accepted"} ${events.length}`,
    );
    expect(metrics.body).toContain(
      `gartway_group_events_total{result="duplicate"} ${events.length}`,
    );
    expect(metrics.body).toContain(
      'gartway_http_requests_total{method="POST",route="/api/v1/groups/:id/events",status="200"}',
    );
    expect(metrics.body).not.toContain(joined.id);
  });
});
