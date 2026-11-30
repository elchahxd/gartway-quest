import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { group, questRelease } from '../src/db/schema.ts';
import { hashToken } from '../src/services/group-access.ts';
import { connect, resetDatabase, sampleEvents, seedClass } from './support/fixtures.ts';

const database = connect();
const app = await buildApp({ db: database.db });

afterAll(async () => {
  await app.close();
  await database.close();
});
beforeEach(() => resetDatabase(database.db));

function join(code: string, groupId: string, figure = 'eisvogel') {
  return app.inject({
    method: 'POST',
    url: `/api/v1/classes/${code}/groups/${groupId}/join`,
    payload: { figure },
  });
}

describe('Klassenweg der Gruppengeräte', () => {
  it('nennt zum Klassencode die Lerngruppe und ihre Gruppen, ohne Rücksicht auf Groß- und Kleinschreibung', async () => {
    const { groups } = await seedClass(database.db);
    const response = await app.inject({ method: 'GET', url: '/api/v1/classes/sand%20st' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      label: 'Klasse 6b',
      groups: groups.map((entry) => ({ id: entry.id, name: entry.name, joined: false })),
    });
  });

  it('antwortet auf unbekannte, ungültige und abgelaufene Codes ohne Hinweis auf andere Klassen', async () => {
    await seedClass(database.db, { code: 'XYZ234', expiresAt: new Date(Date.now() - 1000) });
    for (const code of ['ZZZZZZ', 'XYZ234']) {
      const response = await app.inject({ method: 'GET', url: `/api/v1/classes/${code}` });
      expect(response.statusCode).toBe(404);
      expect(response.json().error).toBe('class_not_found');
    }
    const invalid = await app.inject({ method: 'GET', url: '/api/v1/classes/O0I1' });
    expect(invalid.statusCode).toBe(400);
  });

  it('gibt beim Beitritt einmalig ein Token aus und speichert nur dessen Hash', async () => {
    const { groups } = await seedClass(database.db, { releasedPlaces: ['bastei', 'freiberg'] });
    const target = groups[0]!;
    const response = await join('SANDST', target.id);
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.session).toMatchObject({
      groupId: target.id,
      name: 'Luchs',
      figure: 'eisvogel',
      classLabel: 'Klasse 6b',
      coreTargetGroup: true,
      consentConfirmed: true,
      releases: [
        { questId: 'was-ist-saechsisch', placeId: 'bastei', classroomVariant: false },
        { questId: 'was-ist-saechsisch', placeId: 'freiberg', classroomVariant: false },
      ],
    });
    const [stored] = await database.db.select().from(group).where(eq(group.id, target.id));
    expect(stored!.accessTokenHash).toBe(hashToken(body.token));
    expect(JSON.stringify(stored)).not.toContain(body.token);

    const events = await app.inject({
      method: 'POST',
      url: `/api/v1/groups/${target.id}/events`,
      headers: { authorization: `Bearer ${body.token}` },
      payload: { events: sampleEvents() },
    });
    expect(events.json().accepted).toHaveLength(sampleEvents().length);
  });

  it('lässt je Gruppe nur ein Gerät zu, auch bei gleichzeitigen Versuchen', async () => {
    const { groups } = await seedClass(database.db);
    const target = groups[0]!;
    const results = await Promise.all([
      join('SANDST', target.id),
      join('SANDST', target.id, 'luchs'),
    ]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    const lookup = await app.inject({ method: 'GET', url: '/api/v1/classes/SANDST' });
    expect(lookup.json().groups[0].joined).toBe(true);
  });

  it('weist unbekannte Figuren und zusätzliche Felder ab', async () => {
    const { groups } = await seedClass(database.db);
    const figure = await join('SANDST', groups[0]!.id, 'drache');
    expect(figure.statusCode).toBe(400);
    const extra = await app.inject({
      method: 'POST',
      url: `/api/v1/classes/SANDST/groups/${groups[0]!.id}/join`,
      payload: { figure: 'eisvogel', name: 'Anna' },
    });
    expect(extra.statusCode).toBe(400);
  });

  it('liefert dem Gerät den aktuellen Stand der Freigaben und 410 nach dem Löschen', async () => {
    const { groups, classSession } = await seedClass(database.db);
    const target = groups[0]!;
    const { token } = (await join('SANDST', target.id)).json();
    const read = () =>
      app.inject({
        method: 'GET',
        url: `/api/v1/groups/${target.id}/session`,
        headers: { authorization: `Bearer ${token}` },
      });
    await database.db
      .update(questRelease)
      .set({ revokedAt: new Date() })
      .where(eq(questRelease.classSessionId, classSession.id));
    expect((await read()).json().releases).toEqual([]);

    const wrong = await app.inject({
      method: 'GET',
      url: `/api/v1/groups/${target.id}/session`,
      headers: { authorization: 'Bearer falsches-token-mit-genug-zeichen' },
    });
    expect(wrong.statusCode).toBe(401);

    await database.db.delete(group).where(eq(group.id, target.id));
    expect((await read()).statusCode).toBe(410);
  });
});
