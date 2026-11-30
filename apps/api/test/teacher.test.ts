import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { unzipSync } from 'fflate';
import { workspaceOverview, type WorkspaceOverview } from '@gartway-quest/shared/teacher';
import { buildApp } from '../src/app.ts';
import { ContentCatalog } from '../src/content/catalog.ts';
import { deletionLog, teacher, teacherSession, workspace } from '../src/db/schema.ts';
import { DemoIdentityProvider } from '../src/identity/demo.ts';
import { IdentityUnavailableError } from '../src/identity/provider.ts';
import { SAMPLE_CLASS_CODE, SAMPLE_GALLERY_KEY, seedSample } from '../src/demo/sample.ts';
import { createTeacherSession } from '../src/services/teacher-session.ts';
import { DEFAULT_CONTENT_DIR } from '../src/app.ts';
import { QUEST, connect, resetDatabase } from './support/fixtures.ts';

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
beforeEach(async () => {
  await resetDatabase(database.db);
  await seedSample(database.db, catalog);
});

interface Visitor {
  cookie: string;
  csrf: string;
  overview: WorkspaceOverview;
  setCookie: string;
}

async function signIn(target = app, address = '10.0.0.1'): Promise<Visitor> {
  const response = await target.inject({
    method: 'POST',
    url: '/api/v1/teacher/sign-in',
    remoteAddress: address,
  });
  expect(response.statusCode, response.body).toBe(200);
  const setCookie = String(response.headers['set-cookie']);
  const token = /gq_lehrkraft=([^;]+)/.exec(setCookie)![1]!;
  const overview = workspaceOverview.parse(response.json());
  return {
    cookie: `gq_lehrkraft=${token}`,
    csrf: overview.session.csrfToken!,
    overview,
    setCookie,
  };
}

function as(
  visitor: Visitor | undefined,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  payload?: object,
  csrf = visitor?.csrf,
) {
  const headers: Record<string, string> = {};
  if (visitor) headers.cookie = visitor.cookie;
  if (csrf) headers['x-csrf-token'] = csrf;
  return app.inject({ method, url, headers, payload });
}

async function overviewOf(visitor?: Visitor) {
  const response = await as(visitor, 'GET', '/api/v1/teacher/workspace');
  expect(response.statusCode).toBe(200);
  return workspaceOverview.parse(response.json());
}

describe('öffentliche Beispielklasse', () => {
  it('zeigt ohne Anmeldung die schreibgeschützte Beispielklasse', async () => {
    const view = await overviewOf();
    expect(view.session).toMatchObject({ signedIn: false, role: 'viewer', csrfToken: null });
    expect(view.session.workspace).toMatchObject({ kind: 'sample', readOnly: true });
    expect(view.session.provider).toMatchObject({ id: 'demo', verification: 'demo' });
    const [sample] = view.classes;
    expect(sample!.label).toBe('Klasse 6b (Beispiel)');
    expect(sample!.groups.map((g) => g.name)).toEqual([
      'Luchs',
      'Fischotter',
      'Eisvogel',
      'Feuersalamander',
      'Wanderfalke',
    ]);
    expect(sample!.contributions.filter((c) => c.state === 'released')).toHaveLength(3);
  });

  it('lässt sich nicht beitreten', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/classes/${SAMPLE_CLASS_CODE}`,
    });
    expect(response.statusCode).toBe(404);
  });

  it('ohne Anmeldung ändert niemand etwas', async () => {
    const [sample] = (await overviewOf()).classes;
    const response = await as(
      undefined,
      'PATCH',
      `/api/v1/teacher/groups/${sample!.groups[0]!.id}`,
      {
        name: 'Uhu',
      },
    );
    expect(response.statusCode).toBe(401);
  });
});

describe('Anmeldung und Sitzung', () => {
  it('setzt das Sitzungs-Cookie mit HttpOnly und SameSite=Lax, über HTTPS mit Secure', async () => {
    // Caddy meldet HTTPS in X-Forwarded-Proto, die API glaubt dem direkten Gegenüber
    const secure = await app.inject({
      method: 'POST',
      url: '/api/v1/teacher/sign-in',
      headers: { 'x-forwarded-proto': 'https' },
    });
    const cookie = String(secure.headers['set-cookie']);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/; Secure/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Path=\/api/);
    expect(cookie).toMatch(/Expires=/);
  });

  it('setzt über reines HTTP kein Secure, damit Safari das Cookie auf localhost speichert', async () => {
    const visitor = await signIn();
    expect(visitor.setCookie).toMatch(/HttpOnly/);
    expect(visitor.setCookie).not.toMatch(/Secure/);
  });

  it('glaubt X-Forwarded-Proto nur einem vertrauten Proxy', async () => {
    const direct = await buildApp({ db: database.db, catalog, demoLogin: true, proxyHops: 0 });
    const spoofed = await direct.inject({
      method: 'POST',
      url: '/api/v1/teacher/sign-in',
      headers: { 'x-forwarded-proto': 'https' },
    });
    expect(spoofed.statusCode).toBe(200);
    expect(String(spoofed.headers['set-cookie'])).not.toMatch(/Secure/);
    await direct.close();
  });

  it('legt eine eigene Kopie mit neuem Klassencode an und speichert nur ein Pseudonym', async () => {
    const visitor = await signIn();
    const { session, classes } = visitor.overview;
    expect(session).toMatchObject({ signedIn: true, role: 'teacher' });
    expect(session.workspace).toMatchObject({ kind: 'visitor', readOnly: false });
    const hours = (Date.parse(session.workspace.expiresAt!) - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(23.9);
    expect(hours).toBeLessThanOrEqual(24);
    expect(classes[0]!.classCode).not.toBe(SAMPLE_CLASS_CODE);
    expect(classes[0]!.groups.every((g) => !g.joined)).toBe(true);
    expect(classes[0]!.contributions.filter((c) => c.state === 'released')).toHaveLength(3);
    const [owner] = await database.db
      .select()
      .from(teacher)
      .innerJoin(workspace, eq(workspace.ownerId, teacher.id))
      .where(eq(workspace.id, session.workspace.id));
    expect(owner!.teacher.provider).toBe('demo');
    expect(owner!.teacher.subject).toMatch(/^demo-[0-9a-f-]{36}$/);
    const joinable = await app.inject({
      method: 'GET',
      url: `/api/v1/classes/${classes[0]!.classCode}`,
    });
    expect(joinable.statusCode).toBe(200);
  });

  it('verlangt bei ändernden Anfragen das CSRF-Merkmal', async () => {
    const visitor = await signIn();
    const classId = visitor.overview.classes[0]!.id;
    const url = `/api/v1/teacher/classes/${classId}/groups`;
    const missing = await as(visitor, 'POST', url, { name: 'Uhu' }, '');
    expect(missing.statusCode).toBe(403);
    expect(missing.json().error).toBe('csrf');
    const wrong = await as(visitor, 'POST', url, { name: 'Uhu' }, 'x'.repeat(43));
    expect(wrong.statusCode).toBe(403);
    const right = await as(visitor, 'POST', url, { name: 'Uhu' });
    expect(right.statusCode).toBe(201);
  });

  it('das CSRF-Merkmal einer Kopie gilt nicht für eine andere Sitzung', async () => {
    const first = await signIn();
    const second = await signIn();
    const url = `/api/v1/teacher/classes/${second.overview.classes[0]!.id}/groups`;
    const response = await as(second, 'POST', url, { name: 'Uhu' }, first.csrf);
    expect(response.statusCode).toBe(403);
  });

  it('Abmelden löscht die Besucherkopie sofort und vermerkt das', async () => {
    const visitor = await signIn();
    const response = await as(visitor, 'POST', '/api/v1/teacher/sign-out');
    expect(response.statusCode).toBe(204);
    expect(String(response.headers['set-cookie'])).toMatch(/gq_lehrkraft=;/);
    const rows = await database.db
      .select()
      .from(workspace)
      .where(eq(workspace.id, visitor.overview.session.workspace.id));
    expect(rows).toHaveLength(0);
    const log = await database.db.select().from(deletionLog);
    expect(log.map((entry) => entry.entity).sort()).toEqual(['teacher', 'workspace']);
    expect((await overviewOf(visitor)).session.signedIn).toBe(false);
  });

  it('meldet einen nicht erreichbaren Anbieter verständlich, bestehende Sitzungen laufen weiter', async () => {
    const visitor = await signIn();
    class Unreachable extends DemoIdentityProvider {
      override async signIn(): Promise<never> {
        throw new IdentityUnavailableError('Anbieter antwortet nicht');
      }
    }
    const offline = await buildApp({
      db: database.db,
      catalog,
      demoLogin: true,
      identity: new Unreachable(),
    });
    const response = await offline.inject({ method: 'POST', url: '/api/v1/teacher/sign-in' });
    expect(response.statusCode).toBe(503);
    expect(response.json().error).toBe('identity_unavailable');
    const still = await offline.inject({
      method: 'GET',
      url: '/api/v1/teacher/workspace',
      headers: { cookie: visitor.cookie },
    });
    expect(still.json().session.signedIn).toBe(true);
    await offline.close();
  });

  it('lehnt die Demo-Anmeldung ohne DEMO_LOGIN ab, auch wenn die Beispielklasse in der Datenbank steht', async () => {
    const school = await buildApp({ db: database.db, catalog, visitorCopiesPerHour: 1000 });
    const before = await database.db.select({ id: workspace.id }).from(workspace);
    // Die Beispielklasse steht in der Datenbank und ist öffentlich lesbar
    const overview = await school.inject({ method: 'GET', url: '/api/v1/teacher/workspace' });
    expect(overview.json().session.workspace.kind).toBe('sample');
    const response = await school.inject({ method: 'POST', url: '/api/v1/teacher/sign-in' });
    expect(response.statusCode).toBe(403);
    expect(response.json().error).toBe('demo_login_off');
    expect(response.headers['set-cookie']).toBeUndefined();
    // Es entsteht keine Kopie und keine Lehrkraft
    expect(await database.db.select({ id: workspace.id }).from(workspace)).toEqual(before);
    await school.close();
  });

  it('meldet mit DEMO_LOGIN an und legt eine eigene Kopie an', async () => {
    const visitor = await signIn();
    expect(visitor.overview.session.signedIn).toBe(true);
    expect(visitor.overview.session.workspace.kind).toBe('visitor');
  });

  it('begrenzt neue Kopien je Adresse', async () => {
    const limited = await buildApp({
      db: database.db,
      catalog,
      demoLogin: true,
      visitorCopiesPerHour: 2,
    });
    await signIn(limited, '10.0.0.7');
    await signIn(limited, '10.0.0.7');
    const third = await limited.inject({
      method: 'POST',
      url: '/api/v1/teacher/sign-in',
      remoteAddress: '10.0.0.7',
    });
    expect(third.statusCode).toBe(429);
    await signIn(limited, '10.0.0.8');
    await limited.close();
  });

  it('eine Sitzung auf der Beispielklasse darf nichts ändern', async () => {
    const sample = (await overviewOf()).session.workspace;
    const [owner] = await database.db
      .select({ ownerId: workspace.ownerId })
      .from(workspace)
      .where(eq(workspace.id, sample.id));
    const { token, csrfToken } = await createTeacherSession(
      database.db,
      owner!.ownerId!,
      sample.id,
      new Date(Date.now() + 3_600_000),
    );
    const forged = { cookie: `gq_lehrkraft=${token}`, csrf: csrfToken } as Visitor;
    const [sampleClass] = (await overviewOf()).classes;
    const response = await as(
      forged,
      'PATCH',
      `/api/v1/teacher/groups/${sampleClass!.groups[0]!.id}`,
      {
        name: 'Uhu',
      },
    );
    expect(response.statusCode).toBe(403);
    expect(response.json().error).toBe('read_only');
    await database.db.delete(teacherSession);
  });
});

describe('Gruppenverwaltung (F1)', () => {
  it('verlangt vor dem Speichern eines freien Namens die Bestätigung des Hinweises', async () => {
    const visitor = await signIn();
    const url = `/api/v1/teacher/classes/${visitor.overview.classes[0]!.id}/groups`;
    const unconfirmed = await as(visitor, 'POST', url, { name: 'Sternschnuppe' });
    expect(unconfirmed.statusCode).toBe(422);
    expect(unconfirmed.json().error).toBe('free_name_unconfirmed');
    const confirmed = await as(visitor, 'POST', url, {
      name: 'Sternschnuppe',
      freeNameConfirmed: true,
    });
    expect(confirmed.statusCode).toBe(201);
    const suggested = await as(visitor, 'POST', url, { name: 'uhu' });
    expect(suggested.statusCode).toBe(201);
    const groups = (await overviewOf(visitor)).classes[0]!.groups;
    expect(groups.find((g) => g.name === 'Sternschnuppe')?.freeName).toBe(true);
    expect(groups.find((g) => g.name === 'uhu')?.freeName).toBe(false);
  });

  it('weist doppelte Namen, Freitext mit Sonderzeichen und unbekannte Felder ab', async () => {
    const visitor = await signIn();
    const url = `/api/v1/teacher/classes/${visitor.overview.classes[0]!.id}/groups`;
    expect((await as(visitor, 'POST', url, { name: 'luchs' })).statusCode).toBe(409);
    expect((await as(visitor, 'POST', url, { name: '<b>Uhu</b>' })).statusCode).toBe(400);
    expect((await as(visitor, 'POST', url, { name: 'Uhu', child: 'Max' })).statusCode).toBe(400);
  });

  it('benennt um und löscht mit Eintrag im Löschprotokoll', async () => {
    const visitor = await signIn();
    const target = visitor.overview.classes[0]!.groups[0]!;
    const renamed = await as(visitor, 'PATCH', `/api/v1/teacher/groups/${target.id}`, {
      name: 'Uhu',
    });
    expect(renamed.statusCode).toBe(200);
    const removed = await as(visitor, 'DELETE', `/api/v1/teacher/groups/${target.id}`);
    expect(removed.statusCode).toBe(204);
    const groups = (await overviewOf(visitor)).classes[0]!.groups;
    expect(groups.some((g) => g.id === target.id)).toBe(false);
    const log = await database.db
      .select()
      .from(deletionLog)
      .where(eq(deletionLog.entityId, target.id));
    expect(log[0]).toMatchObject({ entity: 'group', reason: 'teacher_request' });
  });
});

describe('Questfreigabe (F2)', () => {
  const settings = {
    label: 'Klasse 5a',
    questId: QUEST,
    placeIds: ['bastei', 'meissen'],
    timeBudget: 'lesson',
    classroomVariant: true,
    workshopMode: true,
    coreTargetGroup: true,
    consentConfirmed: true,
  };

  it('legt eine Lerngruppe mit Klassencode an und ändert die freigegebenen Orte', async () => {
    const visitor = await signIn();
    const created = await as(visitor, 'POST', '/api/v1/teacher/classes', settings);
    expect(created.statusCode).toBe(201);
    let entry = (await overviewOf(visitor)).classes.find((c) => c.label === 'Klasse 5a')!;
    expect(entry.classCode).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(entry).toMatchObject({
      timeBudget: 'lesson',
      classroomVariant: true,
      workshopMode: true,
      coreTargetGroup: true,
      consentConfirmed: true,
      placeIds: ['bastei', 'meissen'],
    });
    const updated = await as(visitor, 'PUT', `/api/v1/teacher/classes/${entry.id}`, {
      ...settings,
      placeIds: ['freiberg'],
      consentConfirmed: false,
    });
    expect(updated.statusCode).toBe(204);
    entry = (await overviewOf(visitor)).classes.find((c) => c.id === entry.id)!;
    expect(entry.placeIds).toEqual(['freiberg']);
    expect(entry.consentConfirmed).toBe(false);
  });

  it('weist unbekannte Orte ab', async () => {
    const visitor = await signIn();
    const response = await as(visitor, 'POST', '/api/v1/teacher/classes', {
      ...settings,
      placeIds: ['dresden'],
    });
    expect(response.statusCode).toBe(422);
  });
});

describe('Isolation der Besucherkopien', () => {
  it('Änderungen in Kopie A sieht weder Kopie B noch die Beispielklasse', async () => {
    const before = await overviewOf();
    const a = await signIn();
    const b = await signIn();
    const classA = a.overview.classes[0]!;
    const groupB = b.overview.classes[0]!.groups[0]!;

    await as(a, 'PATCH', `/api/v1/teacher/groups/${classA.groups[0]!.id}`, { name: 'Uhu' });
    await as(a, 'POST', `/api/v1/teacher/contributions/decisions`, {
      ids: classA.contributions.map((c) => c.id),
      decision: 'revoked',
    });

    const foreign = await as(a, 'PATCH', `/api/v1/teacher/groups/${groupB.id}`, { name: 'Specht' });
    expect(foreign.statusCode).toBe(404);
    const foreignDecision = await as(a, 'POST', '/api/v1/teacher/contributions/decisions', {
      ids: b.overview.classes[0]!.contributions.map((c) => c.id),
      decision: 'revoked',
    });
    expect(foreignDecision.json().changed).toEqual([]);

    const viewB = await overviewOf(b);
    expect(viewB.classes[0]!.groups[0]!.name).toBe('Luchs');
    expect(viewB.classes[0]!.contributions.every((c) => c.state === 'released')).toBe(true);
    const after = await overviewOf();
    expect(after.classes).toEqual(before.classes);
  });
});

describe('Schnittstelle für Bildbeiträge', () => {
  it('antwortet ohne Freigabe und nach Widerruf mit 404, überall', async () => {
    const visitor = await signIn();
    const contribution = visitor.overview.classes[0]!.contributions[0]!;
    const key = visitor.overview.session.workspace.galleryKey;
    const files = ['png', 'webp', 'json'].map(
      (ext) => `/api/v1/contributions/${contribution.id}.${ext}`,
    );

    for (const url of files) expect((await app.inject({ url })).statusCode).toBe(200);
    const listed = await app.inject({ url: `/api/v1/contributions?wand=${key}` });
    expect(listed.json().contributions.map((c: { id: string }) => c.id)).toContain(contribution.id);

    const revoke = await as(visitor, 'POST', '/api/v1/teacher/contributions/decisions', {
      ids: [contribution.id],
      decision: 'revoked',
    });
    expect(revoke.json()).toEqual({ changed: [contribution.id], unchanged: [] });

    for (const url of files) {
      const response = await app.inject({ url });
      expect(response.statusCode).toBe(404);
      expect(response.headers['cache-control']).toBe('no-store');
    }
    const relisted = await app.inject({ url: `/api/v1/contributions?wand=${key}` });
    expect(relisted.json().contributions.map((c: { id: string }) => c.id)).not.toContain(
      contribution.id,
    );
    const zip = await app.inject({ url: `/api/v1/contributions/export.zip?wand=${key}` });
    const archive = unzipSync(new Uint8Array(zip.rawPayload));
    const names = Object.keys(archive);
    expect(names.some((name) => name.startsWith(contribution.id))).toBe(false);
    const note = new TextDecoder().decode(archive['LIZENZ.txt']);
    expect(note).toContain('(CC BY-SA 4.0), https://creativecommons.org/licenses/by-sa/4.0/');
    expect(note).toContain('Namensnennung: Gartway Quest, Chahid El Aaouadi, Gartway');

    const again = await as(visitor, 'POST', '/api/v1/teacher/contributions/decisions', {
      ids: [contribution.id],
      decision: 'released',
    });
    expect(again.json().changed).toEqual([contribution.id]);
    expect((await app.inject({ url: files[0]! })).statusCode).toBe(200);
  });

  it('ein wartender Beitrag ist nicht abrufbar, eine Ablehnung bleibt unsichtbar', async () => {
    const visitor = await signIn();
    const [first] = visitor.overview.classes[0]!.contributions;
    await as(visitor, 'POST', '/api/v1/teacher/contributions/decisions', {
      ids: [first!.id],
      decision: 'revoked',
    });
    const reject = await as(visitor, 'POST', '/api/v1/teacher/contributions/decisions', {
      ids: [first!.id],
      decision: 'rejected',
    });
    expect(reject.json().unchanged).toEqual([first!.id]);
    expect((await app.inject({ url: `/api/v1/contributions/${first!.id}.png` })).statusCode).toBe(
      404,
    );
  });

  it('die öffentliche Liste zeigt die Beispielklasse, Besucherkopien nur über ihren Schlüssel', async () => {
    const visitor = await signIn();
    const publicList = (await app.inject({ url: '/api/v1/contributions' })).json();
    expect(publicList.contributions).toHaveLength(3);
    const own = visitor.overview.classes[0]!.contributions.map((c) => c.id);
    expect(publicList.contributions.some((c: { id: string }) => own.includes(c.id))).toBe(false);
    const sampleWall = (
      await app.inject({ url: `/api/v1/contributions?wand=${SAMPLE_GALLERY_KEY}` })
    ).json();
    expect(sampleWall.contributions).toHaveLength(3);
  });

  it('Metadaten und Liste nennen keine Gruppe', async () => {
    const list = (await app.inject({ url: '/api/v1/contributions' })).json();
    const meta = await app.inject({ url: list.contributions[0].links.json });
    const text = meta.body + JSON.stringify(list);
    for (const name of ['Luchs', 'Fischotter', 'Eisvogel', 'Feuersalamander', 'Wanderfalke']) {
      expect(text).not.toContain(name);
    }
    expect(meta.json().generation).toBe('item-collage');
    expect(meta.headers['cache-control']).toBe('no-cache');
  });
});
