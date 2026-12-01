import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { v7 as uuidv7 } from 'uuid';
import { RENDERER_VERSION } from '@gartway-quest/shared/collage';
import { COMPETENCE_LEVELS } from '@gartway-quest/shared/content';
import { GRAPHICS_VERSION, ITEM_GRAPHICS } from '@gartway-quest/shared/graphics';
import {
  JUDGING_WORDS,
  NO_OBSERVATION,
  classOverview,
  formulationDraft,
  groupObservations,
  observeContext,
  observeGroup,
  observeTasks,
} from '@gartway-quest/shared/dashboard';
import { buildApp, DEFAULT_CONTENT_DIR } from '../src/app.ts';
import { ContentCatalog } from '../src/content/catalog.ts';
import {
  deletionLog,
  group,
  groupAssessment,
  groupEvent,
  imageContribution,
} from '../src/db/schema.ts';
import {
  SAMPLE_GROUPS,
  eventsFor,
  sampleDayStart,
  seedSample,
  stableUuid,
} from '../src/demo/sample.ts';
import { eventColumns } from '@gartway-quest/shared/events';
import { connect, resetDatabase } from './support/fixtures.ts';

const database = connect();
const catalog = ContentCatalog.fromDirectory(DEFAULT_CONTENT_DIR);
const app = await buildApp({
  db: database.db,
  catalog,
  demoLogin: true,
  visitorCopiesPerHour: 1000,
});
const pkg = catalog.get('was-ist-saechsisch')!;

afterAll(async () => {
  await app.close();
  await database.close();
});
beforeEach(async () => {
  await resetDatabase(database.db);
  await seedSample(database.db, catalog);
});

/** Ereignisse einer Beispielgruppe, wie sie in der Datenbank stehen */
function stored(name: string) {
  const entry = SAMPLE_GROUPS.find((group) => group.name === name)!;
  return eventsFor(pkg, entry, sampleDayStart(new Date('2026-11-28T10:00:00Z'))).map((event) => {
    const columns = eventColumns(event);
    return {
      type: columns.type,
      placeId: columns.placeId,
      stationId: columns.stationId,
      taskId: columns.taskId,
      payload: columns.payload,
      occurredAt: columns.occurredAt,
    };
  });
}

function sentencesOf(name: string) {
  const indicators = observeGroup(stored(name));
  const context = observeContext(stored(name));
  const tasks = observeTasks(stored(name), pkg);
  return {
    indicators,
    context,
    texts: [
      ...indicators.flatMap((indicator) => indicator.statements),
      ...context,
      ...tasks.map((task) => task.observation),
    ],
  };
}

/** Sätze eines Bereichs nach Kennung */
function areaOf(name: string, id: 'teamwork' | 'problem_solving' | 'participation') {
  return sentencesOf(name).indicators.find((indicator) => indicator.id === id)!.statements;
}

const CASES = {
  aktiv: 'Fischotter',
  zoegerlich: 'Eisvogel',
  ohneBeobachtung: 'Wanderfalke',
};

describe('Sätze im Dashboard', () => {
  it.each(Object.entries(CASES))(
    '%s: keine Wertung, keine Noten, keine Prozente, keine Rangfolge',
    (_case, name) => {
      for (const statement of sentencesOf(name).texts) {
        const words = statement.text.toLocaleLowerCase('de').split(/[^\p{L}]+/u);
        for (const word of JUDGING_WORDS) expect(words, `„${statement.text}“`).not.toContain(word);
        expect(statement.text).not.toMatch(/%|\bPlatz \d|\bNote \d|\d+ ?\/ ?\d+ Punkte/);
        if (statement.text !== NO_OBSERVATION)
          expect(statement.eventTypes.length).toBeGreaterThan(0);
      }
    },
  );

  it('aktive Gruppe: Teamleistung aus E1 und E2, Beteiligung aus E7 und E8', () => {
    expect(areaOf(CASES.aktiv, 'teamwork')).toEqual([
      { text: 'Die Gruppe hat 6 Stationen begonnen und 6 abgeschlossen.', eventTypes: ['E1', 'E2'] },
    ]);
    expect(areaOf(CASES.aktiv, 'participation')).toEqual([
      {
        text: 'Eingaben kamen von allen drei Positionen am Gerät: Navigation 38, Protokoll 38, Recherche 36.',
        eventTypes: ['E7'],
      },
      {
        text: 'Die Gruppe hat bei 4 Aufgaben gemeinsam entschieden, etwa nach einer Abstimmung.',
        eventTypes: ['E8'],
      },
    ]);
    const solving = areaOf(CASES.aktiv, 'problem_solving');
    expect(solving.find((statement) => statement.eventTypes.includes('E3'))!.text).toBe(
      'Die Gruppe hat 11 Aufgaben abgeschlossen, davon 8 im ersten Versuch und 3 nach mehreren Versuchen.',
    );
    expect(
      [...new Set(solving.flatMap((statement) => statement.eventTypes))].every((type) =>
        ['E3', 'E4', 'E5', 'E6'].includes(type),
      ),
    ).toBe(true);
  });

  it('aktive Gruppe: Bearbeitungszeit und Offline-Phase nur als Hinweis zum Kontext', () => {
    const { indicators, context } = sentencesOf(CASES.aktiv);
    const inAreas = indicators.flatMap((indicator) =>
      indicator.statements.flatMap((statement) => statement.eventTypes),
    );
    expect(inAreas).not.toContain('E9');
    expect(inAreas).not.toContain('E10');
    expect(context.map((statement) => statement.eventTypes)).toEqual([['E9'], ['E10']]);
    expect(context[1]!.text).toBe('Das Gerät war 1-mal offline und hat danach abgeglichen.');
  });

  it('zögerliche Gruppe: Hilfen und Wechsel des Vorgehens werden genannt, nicht bewertet', () => {
    const all = areaOf(CASES.zoegerlich, 'problem_solving');
    expect(all).toContainEqual({
      text: 'Die Gruppe hat 7 Hilfen geöffnet: 3 Hinweise, 3 starke Hinweise, 1 Lösungsweg.',
      eventTypes: ['E5'],
    });
    expect(all.find((statement) => statement.eventTypes.includes('E6'))!.text).toBe(
      'Nach 5 Fehlversuchen hat die Gruppe 2-mal ihr Vorgehen gewechselt.',
    );
  });

  it('ohne Beobachtung: jeder Indikator sagt das ausdrücklich, kein Hinweis zum Kontext', () => {
    const { indicators, context, texts } = sentencesOf(CASES.ohneBeobachtung);
    expect(indicators.map((indicator) => indicator.statements)).toEqual([
      [{ text: NO_OBSERVATION, eventTypes: [] }],
      [{ text: NO_OBSERVATION, eventTypes: [] }],
      [{ text: NO_OBSERVATION, eventTypes: [] }],
    ]);
    expect(context).toEqual([]);
    expect(texts.every((statement) => statement.text === NO_OBSERVATION)).toBe(true);
  });
});

describe('Schnittstelle des Dashboards', () => {
  const sampleClass = stableUuid('klasse-6b');

  it('laufende Übersicht zeigt Station und Stand je Gruppe', async () => {
    const response = await app.inject({ url: `/api/v1/teacher/classes/${sampleClass}/overview` });
    expect(response.statusCode).toBe(200);
    const view = classOverview.parse(response.json());
    const byName = Object.fromEntries(view.groups.map((group) => [group.name, group]));
    expect(byName.Eisvogel!.current).toMatchObject({
      placeName: 'Bastei',
      stationId: 'bastei-brueckenweg',
    });
    expect(byName.Luchs).toMatchObject({ current: null, completedStations: 4 });
    expect(byName.Fischotter!.completedStations).toBe(6);
    expect(byName.Wanderfalke).toMatchObject({
      current: null,
      completedStations: 0,
      lastActivityAt: null,
    });
    expect(view.groups.every((group) => group.totalStations === 8)).toBe(true);
    expect(JSON.stringify(view)).not.toMatch(/lat|lon|koordinat/i);
  });

  it('Gruppenansicht und Raster der Beispielklasse ohne Anmeldung, Einordnung nur mit Anmeldung', async () => {
    const otter = stableUuid('gruppe:Fischotter');
    const view = groupObservations.parse(
      (await app.inject({ url: `/api/v1/teacher/groups/${otter}/observations` })).json(),
    );
    expect(view.indicators.map((indicator) => indicator.title)).toEqual([
      'Teamleistung',
      'Problemlösung',
      'Beteiligung',
    ]);
    const typesIn = (index: number) =>
      [...new Set(view.indicators[index]!.statements.flatMap((entry) => entry.eventTypes))].sort();
    expect(typesIn(0)).toEqual(['E1', 'E2']);
    expect(typesIn(2)).toEqual(['E7', 'E8']);
    expect(view.context.flatMap((entry) => entry.eventTypes)).toEqual(['E9', 'E10']);
    expect(view.tasks).toHaveLength(16);
    expect(view.tasks.every((task) => task.assessment === null)).toBe(true);
    const denied = await app.inject({
      method: 'PUT',
      url: `/api/v1/teacher/groups/${otter}/assessments`,
      payload: { taskId: 'bastei-schaetzfrage', level: 'knowledge' },
    });
    expect(denied.statusCode).toBe(401);
  });

  it('die Lehrkraft ordnet in ihrer Kopie ein, die Beobachtung bleibt unverändert', async () => {
    const signIn = await app.inject({ method: 'POST', url: '/api/v1/teacher/sign-in' });
    const cookie = String(signIn.headers['set-cookie']).split(';')[0]!;
    const csrf = signIn.json().session.csrfToken as string;
    const copyGroup = signIn.json().classes[0].groups[1].id as string;
    const url = `/api/v1/teacher/groups/${copyGroup}/observations`;
    const before = groupObservations.parse((await app.inject({ url, headers: { cookie } })).json());
    const put = await app.inject({
      method: 'PUT',
      url: `/api/v1/teacher/groups/${copyGroup}/assessments`,
      headers: { cookie, 'x-csrf-token': csrf },
      payload: { taskId: 'bastei-schaetzfrage', level: 'application' },
    });
    expect(put.statusCode).toBe(204);
    const after = groupObservations.parse((await app.inject({ url, headers: { cookie } })).json());
    const task = after.tasks.find((entry) => entry.taskId === 'bastei-schaetzfrage')!;
    expect(task.assessment).toBe('application');
    expect(task.observation).toEqual(
      before.tasks.find((entry) => entry.taskId === 'bastei-schaetzfrage')!.observation,
    );
    await app.inject({
      method: 'PUT',
      url: `/api/v1/teacher/groups/${copyGroup}/assessments`,
      headers: { cookie, 'x-csrf-token': csrf },
      payload: { taskId: 'bastei-schaetzfrage', level: null },
    });
    const cleared = groupObservations.parse(
      (await app.inject({ url, headers: { cookie } })).json(),
    );
    expect(
      cleared.tasks.find((entry) => entry.taskId === 'bastei-schaetzfrage')!.assessment,
    ).toBeNull();
  });

  it('der Kanal meldet neue Ereignisse ohne Inhalt', async () => {
    const server = await buildApp({
      db: database.db,
      catalog,
      demoLogin: true,
      visitorCopiesPerHour: 1000,
    });
    await server.listen({ port: 0, host: '127.0.0.1' });
    const address = server.server.address() as { port: number };
    const base = `http://127.0.0.1:${address.port}/api/v1`;
    const signIn = await fetch(`${base}/teacher/sign-in`, { method: 'POST' });
    const cookie = signIn.headers.get('set-cookie')!.split(';')[0]!;
    const copy = (await signIn.json()) as {
      classes: Array<{ id: string; classCode: string; groups: Array<{ id: string }> }>;
    };
    const target = copy.classes[0]!;
    const controller = new AbortController();
    const stream = await fetch(`${base}/teacher/classes/${target.id}/stream`, {
      headers: { cookie },
      signal: controller.signal,
    });
    expect(stream.headers.get('content-type')).toContain('text/event-stream');
    const reader = stream.body!.getReader();
    const decoder = new TextDecoder();
    let received = '';
    const until = async (needle: string) => {
      while (!received.includes(needle)) {
        const { value, done } = await reader.read();
        if (done) break;
        received += decoder.decode(value);
      }
    };
    await until('event: ready');
    const join = await fetch(
      `${base}/classes/${target.classCode}/groups/${target.groups[4]!.id}/join`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ figure: 'biber' }),
      },
    );
    const { token } = (await join.json()) as { token: string };
    received = '';
    await until('event: changed');
    expect(received).toContain('data: {}');
    received = '';
    await fetch(`${base}/groups/${target.groups[4]!.id}/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({
        events: [
          {
            id: uuidv7(),
            occurredAt: new Date().toISOString(),
            questId: 'was-ist-saechsisch',
            placeId: 'bautzen',
            stationId: 'bautzen-reichenturm',
            type: 'E1',
            phase: 'started',
          },
        ],
      }),
    });
    await until('event: changed');
    expect(received).not.toContain('bautzen');

    // Ein eingereichtes Bild meldet der Kanal ebenso, damit die Lehrkraft es ohne Neuladen sieht
    received = '';
    const submitted = await fetch(`${base}/groups/${target.groups[4]!.id}/contributions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({
        id: uuidv7(),
        input: {
          questId: 'was-ist-saechsisch',
          itemIds: Object.keys(ITEM_GRAPHICS).sort().slice(0, 4),
          params: { arrangement: 'circle', size: 3, mood: 'kobalt', seed: 2026 },
          versions: { content: '1.0.0', graphics: GRAPHICS_VERSION, renderer: RENDERER_VERSION },
        },
      }),
    });
    expect(submitted.status).toBe(200);
    await until('event: changed');
    expect(received).toContain('data: {}');
    controller.abort();
    await server.close();
  });
});

describe('Formulierungsentwürfe (F7)', () => {
  /** Alle Entwürfe einer Gruppe, je Aufgabe für jede Stufe, die die Lehrkraft wählen kann */
  function draftsOf(name: string) {
    return observeTasks(stored(name), pkg).flatMap((task) =>
      COMPETENCE_LEVELS.map((level) => ({ task, level, text: formulationDraft(task, level)! })),
    );
  }

  it.each(Object.entries(CASES))(
    '%s: ohne Einordnung kein Entwurf, mit Einordnung ein Satz ohne Wertung',
    (_case, name) => {
      for (const task of observeTasks(stored(name), pkg))
        expect(formulationDraft(task, null)).toBeNull();
      for (const { text } of draftsOf(name)) {
        const words = text.toLocaleLowerCase('de').split(/[^\p{L}]+/u);
        for (const word of JUDGING_WORDS) expect(words, `„${text}“`).not.toContain(word);
        expect(text).not.toMatch(/%|\bPlatz \d|\bNote \d|\d+ ?\/ ?\d+ Punkte|\d/);
        expect(text).toMatch(/^Beim Lernziel „[^“]+[^.]“ hat die Gruppe /);
      }
    },
  );

  it('der Satz folgt der gewählten Stufe im Verhältnis zur Stufe des Lernziels', () => {
    const task = observeTasks(stored(CASES.aktiv), pkg).find(
      (entry) => entry.taskId === 'bastei-schaetzfrage',
    )!;
    expect(task.goalLevel).toBe('application');
    expect(formulationDraft(task, 'application')).toBe(
      'Beim Lernziel „Höhen in der Landschaft mit bekannten Größen vergleichen und abschätzen“ hat die Gruppe ihr Wissen in der Aufgabe angewandt und auf eine neue Lage übertragen. Das entspricht der Stufe „Anwenden“, die das Lernziel vorsieht.',
    );
    expect(formulationDraft(task, 'judgement')).toContain(
      'Damit reicht ihre Arbeit auf der Stufe „Beurteilen und sich positionieren“ über die Stufe „Anwenden“ hinaus',
    );
    expect(formulationDraft(task, 'knowledge')).toContain(
      'Das Lernziel sieht die Stufe „Anwenden“ vor, daran kann die Gruppe als Nächstes weiterarbeiten.',
    );
  });

  it('der Entwurf hängt nur an der Stufe, nicht an den Beobachtungen der Gruppe', () => {
    const ofGroup = (name: string) =>
      draftsOf(name).map(({ task, level, text }) => `${task.taskId}:${level}:${text}`);
    expect(ofGroup(CASES.zoegerlich)).toEqual(ofGroup(CASES.aktiv));
    expect(ofGroup(CASES.ohneBeobachtung)).toEqual(ofGroup(CASES.aktiv));
  });

  it('der Gruppenbericht bekommt Quest und Version mit', async () => {
    const otter = stableUuid('gruppe:Fischotter');
    const view = groupObservations.parse(
      (await app.inject({ url: `/api/v1/teacher/groups/${otter}/observations` })).json(),
    );
    expect(view.quest).toEqual({
      id: 'was-ist-saechsisch',
      title: 'Was ist sächsisch?',
      version: pkg.version,
      sampleNotice: pkg.sampleNotice.standard,
    });
  });
});

describe('Löschen einer Gruppe (F8)', () => {
  it('entfernt Ereignisse, Einordnungen und Bildbeiträge sofort, protokolliert und meldet den Kanal', async () => {
    const server = await buildApp({
      db: database.db,
      catalog,
      demoLogin: true,
      visitorCopiesPerHour: 1000,
    });
    await server.listen({ port: 0, host: '127.0.0.1' });
    const address = server.server.address() as { port: number };
    const base = `http://127.0.0.1:${address.port}/api/v1`;
    const signIn = await fetch(`${base}/teacher/sign-in`, { method: 'POST' });
    const cookie = signIn.headers.get('set-cookie')!.split(';')[0]!;
    const copy = (await signIn.json()) as {
      session: { csrfToken: string };
      classes: Array<{
        id: string;
        groups: Array<{ id: string; name: string }>;
        contributions: Array<{ id: string; groupId: string; state: string }>;
      }>;
    };
    const target = copy.classes[0]!;
    const released = target.contributions.find((entry) => entry.state === 'released')!;
    const groupId = released.groupId;
    const headers = { cookie, 'x-csrf-token': copy.session.csrfToken };
    const assess = await fetch(`${base}/teacher/groups/${groupId}/assessments`, {
      method: 'PUT',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ taskId: 'bastei-schaetzfrage', level: 'knowledge' }),
    });
    expect(assess.status).toBe(204);
    const count = async () => ({
      events: (await database.db.select().from(groupEvent).where(eq(groupEvent.groupId, groupId)))
        .length,
      assessments: (
        await database.db.select().from(groupAssessment).where(eq(groupAssessment.groupId, groupId))
      ).length,
      contributions: (
        await database.db
          .select()
          .from(imageContribution)
          .where(eq(imageContribution.groupId, groupId))
      ).length,
    });
    const before = await count();
    expect(before.events).toBeGreaterThan(0);
    expect(before.assessments).toBe(1);
    expect(before.contributions).toBeGreaterThan(0);
    expect((await fetch(`${base}/contributions/${released.id}.png`)).status).toBe(200);

    const controller = new AbortController();
    const stream = await fetch(`${base}/teacher/classes/${target.id}/stream`, {
      headers: { cookie },
      signal: controller.signal,
    });
    const reader = stream.body!.getReader();
    const decoder = new TextDecoder();
    let received = '';
    const until = async (needle: string) => {
      while (!received.includes(needle)) {
        const { value, done } = await reader.read();
        if (done) break;
        received += decoder.decode(value);
      }
    };
    await until('event: ready');
    received = '';

    const removed = await fetch(`${base}/teacher/groups/${groupId}`, {
      method: 'DELETE',
      headers,
    });
    expect(removed.status).toBe(204);
    await until('event: changed');
    controller.abort();

    expect(await count()).toEqual({ events: 0, assessments: 0, contributions: 0 });
    const log = await database.db
      .select()
      .from(deletionLog)
      .where(eq(deletionLog.entityId, groupId));
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ entity: 'group', reason: 'teacher_request' });
    expect((await fetch(`${base}/contributions/${released.id}.png`)).status).toBe(404);
    const observations = await fetch(`${base}/teacher/groups/${groupId}/observations`, {
      headers: { cookie },
    });
    expect(observations.status).toBe(404);
    const again = await fetch(`${base}/teacher/groups/${groupId}`, { method: 'DELETE', headers });
    expect(again.status).toBe(404);
    await server.close();
  });

  it('ohne Anmeldung, ohne CSRF-Merkmal und in der Beispielklasse wird nichts gelöscht', async () => {
    const otter = stableUuid('gruppe:Fischotter');
    const anonymous = await app.inject({
      method: 'DELETE',
      url: `/api/v1/teacher/groups/${otter}`,
    });
    expect(anonymous.statusCode).toBe(401);
    const signIn = await app.inject({ method: 'POST', url: '/api/v1/teacher/sign-in' });
    const cookie = String(signIn.headers['set-cookie']).split(';')[0]!;
    const own = signIn.json().classes[0].groups[0].id as string;
    const withoutToken = await app.inject({
      method: 'DELETE',
      url: `/api/v1/teacher/groups/${own}`,
      headers: { cookie },
    });
    expect(withoutToken.statusCode).toBe(403);
    const sample = await app.inject({
      method: 'DELETE',
      url: `/api/v1/teacher/groups/${otter}`,
      headers: { cookie, 'x-csrf-token': signIn.json().session.csrfToken },
    });
    expect(sample.statusCode).toBe(404);
    const stillThere = await database.db.select().from(group).where(eq(group.id, otter));
    expect(stillThere).toHaveLength(1);
  });
});
