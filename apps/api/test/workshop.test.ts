import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { allMinigames } from '@gartway-quest/shared/content';
import { SAMPLE_FLOW, changeReport, workshopOverview } from '@gartway-quest/shared/workshop';
import { buildApp, DEFAULT_CONTENT_DIR } from '../src/app.ts';
import { ContentCatalog } from '../src/content/catalog.ts';
import { classSession, workshopFeedback } from '../src/db/schema.ts';
import { seedSample } from '../src/demo/sample.ts';
import { QUEST, connect, resetDatabase, seedGroup } from './support/fixtures.ts';

const database = connect();
const catalog = ContentCatalog.fromDirectory(DEFAULT_CONTENT_DIR);
const app = await buildApp({
  db: database.db,
  catalog,
  demoLogin: true,
  visitorCopiesPerHour: 1000,
});
const version = catalog.get(QUEST)!.version;

afterAll(async () => {
  await app.close();
  await database.close();
});
beforeEach(async () => {
  await resetDatabase(database.db);
  await seedSample(database.db, catalog);
});

function feedback(overrides: Record<string, unknown> = {}) {
  return {
    id: randomUUID(),
    questId: QUEST,
    taskId: 'bastei-schaetzfrage',
    contentVersion: version,
    fun: 3,
    difficulty: 2,
    understandable: 3,
    tags: ['picture-helps'],
    ...overrides,
  };
}

function send(groupId: string, token: string, payload: unknown) {
  return app.inject({
    method: 'POST',
    url: `/api/v1/groups/${groupId}/workshop-feedback`,
    headers: { authorization: `Bearer ${token}` },
    payload: payload as object,
  });
}

describe('Rückmeldung im Werkstatt-Modus', () => {
  it('wird ohne Gruppe, Rolle, Sitzung und Uhrzeit gespeichert, doppelt gesendet nur einmal', async () => {
    const seeded = await seedGroup(database.db, { workshopMode: true });
    const body = feedback();
    const first = await send(seeded.group.id, seeded.token, body);
    expect(first.statusCode, first.body).toBe(201);
    expect((await send(seeded.group.id, seeded.token, body)).json()).toEqual({ outcome: 'known' });

    const rows = await database.db.select().from(workshopFeedback);
    expect(rows).toHaveLength(1);
    const [row] = rows;
    expect(Object.keys(row!).sort()).toEqual(
      [
        'contentVersion',
        'difficulty',
        'format',
        'fun',
        'id',
        'questId',
        'recordedOn',
        'tags',
        'taskId',
        'understandable',
        'workspaceId',
      ].sort(),
    );
    expect(row).toMatchObject({
      workspaceId: seeded.workspace.id,
      taskId: 'bastei-schaetzfrage',
      format: 'estimate',
      fun: 3,
      difficulty: 2,
      understandable: 3,
      tags: ['picture-helps'],
    });
    expect(row!.recordedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const stored = JSON.stringify(row);
    for (const secret of [
      seeded.group.id,
      seeded.classSession.id,
      seeded.token,
      seeded.group.name,
      seeded.teacher.id,
    ]) {
      expect(stored).not.toContain(secret);
    }
  });

  it('bei ausgeschaltetem Werkstatt-Modus abgelehnt, nichts gespeichert', async () => {
    const seeded = await seedGroup(database.db);
    const response = await send(seeded.group.id, seeded.token, feedback());
    expect(response.statusCode).toBe(403);
    expect(response.json().error).toBe('workshop_off');
    expect(await database.db.select().from(workshopFeedback)).toHaveLength(0);
  });

  it('kennt keinen Freitext, nur Antworten von 1 bis 3 und Stichworte der festen Liste', async () => {
    const seeded = await seedGroup(database.db, { workshopMode: true });
    const rejected = [
      feedback({ note: 'War lustig' }),
      feedback({ tags: ['eigenes Stichwort'] }),
      feedback({ tags: ['too-long', 'too-long'] }),
      feedback({ fun: 4 }),
      feedback({ understandable: 0 }),
      feedback({ id: uuidv7() }),
      { ...feedback(), groupId: seeded.group.id },
    ];
    for (const payload of rejected) {
      expect((await send(seeded.group.id, seeded.token, payload)).statusCode).toBe(400);
    }
    expect(
      (await send(seeded.group.id, seeded.token, feedback({ taskId: 'mond' }))).statusCode,
    ).toBe(422);
    const elsewhere = await send(
      seeded.group.id,
      seeded.token,
      feedback({ taskId: 'freiberg-schaetzfrage' }),
    );
    expect(elsewhere.statusCode).toBe(403);
    expect((await send(seeded.group.id, 'x'.repeat(43), feedback())).statusCode).toBe(401);
    expect(await database.db.select().from(workshopFeedback)).toHaveLength(0);
  });
});

describe('Werkstatt-Auswertung und Änderungsbericht', () => {
  async function workshopCopy() {
    const signIn = await app.inject({ method: 'POST', url: '/api/v1/teacher/sign-in' });
    const cookie = String(signIn.headers['set-cookie']).split(';')[0]!;
    const csrf = signIn.json().session.csrfToken as string;
    const copy = signIn.json().classes[0] as {
      id: string;
      classCode: string;
      groups: Array<{ id: string; name: string }>;
    };
    await database.db
      .update(classSession)
      .set({ workshopMode: true })
      .where(eq(classSession.id, copy.id));
    const target = copy.groups[4]!;
    const join = await app.inject({
      method: 'POST',
      url: `/api/v1/classes/${copy.classCode}/groups/${target.id}/join`,
      payload: { figure: 'biber' },
    });
    expect(join.statusCode, join.body).toBe(200);
    return { cookie, csrf, groupId: target.id, token: join.json().token as string };
  }

  it('zählt je Aufgabe und Inhaltsstand, Entscheidung und Nachtest stehen im Bericht', async () => {
    const copy = await workshopCopy();
    const answers = [
      { taskId: 'bastei-schaetzfrage', fun: 3, difficulty: 2, understandable: 3, tags: [] },
      {
        taskId: 'bastei-schaetzfrage',
        fun: 2,
        difficulty: 2,
        understandable: 3,
        tags: ['picture-helps'],
      },
      {
        taskId: 'bastei-zeitstrahl',
        contentVersion: '1.0.0',
        fun: 2,
        difficulty: 3,
        understandable: 1,
        tags: ['task-unclear', 'controls-awkward'],
      },
      {
        taskId: 'bastei-zeitstrahl',
        contentVersion: '1.0.0',
        fun: 2,
        difficulty: 2,
        understandable: 2,
        tags: ['task-unclear'],
      },
      {
        taskId: 'bastei-zeitstrahl',
        contentVersion: '1.1.0',
        fun: 3,
        difficulty: 2,
        understandable: 3,
        tags: [],
      },
    ];
    for (const answer of answers) {
      const response = await send(copy.groupId, copy.token, feedback(answer));
      expect(response.statusCode, response.body).toBe(201);
    }

    const headers = { cookie: copy.cookie };
    const view = workshopOverview.parse(
      (await app.inject({ url: '/api/v1/teacher/workshop', headers })).json(),
    );
    expect(view.tasks.map((task) => [task.taskId, task.contentVersion, task.count])).toEqual([
      ['bastei-schaetzfrage', version, 2],
      ['bastei-zeitstrahl', '1.0.0', 2],
      ['bastei-zeitstrahl', '1.1.0', 1],
    ]);
    const before = view.tasks[1]!;
    expect(before).toMatchObject({
      format: 'timeline',
      title: 'Vom Meeresgrund zum Nationalpark',
      fun: [0, 2, 0],
      difficulty: [0, 1, 1],
      understandable: [1, 1, 0],
      tags: [
        { tag: 'task-unclear', count: 2 },
        { tag: 'controls-awkward', count: 1 },
      ],
    });

    const decide = await app.inject({
      method: 'PUT',
      url: '/api/v1/teacher/workshop/decisions',
      headers: { ...headers, 'x-csrf-token': copy.csrf },
      payload: {
        taskId: 'bastei-zeitstrahl',
        decision: 'change',
        change: '„Teile“ heißen jetzt „Karten“, „Tauscht“ wird zu „Verschiebt“.',
        changedVersion: '1.1.0',
      },
    });
    expect(decide.statusCode, decide.body).toBe(204);

    const markdown = await app.inject({ url: '/api/v1/teacher/workshop/report.md', headers });
    expect(markdown.headers['content-type']).toBe('text/markdown; charset=utf-8');
    expect(markdown.headers['content-disposition']).toContain('aenderungsbericht.md');
    const lines = markdown.body.split('\n');
    expect(lines[0]).toBe('# Änderungsbericht der Werkstatt');
    const row = lines.find((line) => line.includes('Vom Meeresgrund zum Nationalpark'))!;
    const cells = row.split(' | ');
    expect(cells[0]).toBe('| 1.0.0');
    expect(cells[2]).toBe('Zeitstrahl');
    expect(cells[3]).toBe(
      '2 Rückmeldungen. Spaß: 0 wenig, 2 etwas, 0 viel. Schwierigkeit: 0 zu leicht, 1 passend, 1 zu schwer. Verständlich: 1 nein, 1 teils, 0 ja. Stichworte: Aufgabe unklar (2), Bedienung hakt (1).',
    );
    expect(cells[4]).toBe('Ändern');
    expect(cells[6]).toBe('1.1.0');
    expect(cells[7]).toContain('1 Rückmeldung.');
    expect(cells[7]).toContain('Klar, was zu tun ist: vorher 0 von 2, nachher 1 von 1.');
    const estimate = lines.find((line) => line.includes('Wie tief ist es bis zur Elbe?'))!;
    expect(estimate).toContain('Noch offen');
    expect(estimate).toContain('Kein Nachtest vorgesehen.');

    const csv = await app.inject({ url: '/api/v1/teacher/workshop/report.csv', headers });
    expect(csv.headers['content-type']).toBe('text/csv; charset=utf-8');
    const records = csv.body.split('\r\n').filter(Boolean);
    expect(records[0]).toBe(
      'Spielversion,Aufgabe,Kennung der Aufgabe,Format,Befund,Entscheidung,Änderung,Geänderter Stand,Ergebnis des Nachtests',
    );
    expect(records).toHaveLength(3);
    expect(records[2]).toMatch(
      /^1\.0\.0,"Bastei, Vom Meeresgrund zum Nationalpark",bastei-zeitstrahl,Zeitstrahl,"2 Rückmeldungen\./,
    );
    expect(records[2]).toContain(',Ändern,');
    expect(JSON.stringify([markdown.body, csv.body])).not.toMatch(/Wanderfalke|Luchs|Biber/);
  });

  it('Entscheidungen nur mit Anmeldung, die Beispielklasse liest einen leeren Bericht', async () => {
    const anonymous = await app.inject({
      method: 'PUT',
      url: '/api/v1/teacher/workshop/decisions',
      payload: { taskId: 'bastei-zeitstrahl', decision: 'keep' },
    });
    expect(anonymous.statusCode).toBe(401);
    const report = await app.inject({ url: '/api/v1/teacher/workshop/report.md' });
    expect(report.statusCode).toBe(200);
    expect(report.body).toContain('Noch keine Rückmeldung aus dem Werkstatt-Modus.');
    const copy = await workshopCopy();
    const unknown = await app.inject({
      method: 'PUT',
      url: '/api/v1/teacher/workshop/decisions',
      headers: { cookie: copy.cookie, 'x-csrf-token': copy.csrf },
      payload: { taskId: 'mond', decision: 'keep' },
    });
    expect(unknown.statusCode).toBe(422);
  });
});

describe('Musterablauf im Versionsvergleich', () => {
  it('der zweite Stand ist der Text im Inhaltspaket, der erste ein anderer', () => {
    const found = allMinigames(catalog.get(QUEST)!).find(
      (entry) => entry.game.id === SAMPLE_FLOW.decision.taskId,
    )!;
    const feedbackTexts = found.game.feedback as { retry?: { standard: string } };
    expect(SAMPLE_FLOW.after.version).toBe(version);
    expect(feedbackTexts.retry?.standard).toBe(SAMPLE_FLOW.after.text);
    expect(SAMPLE_FLOW.before.text).not.toBe(SAMPLE_FLOW.after.text);
    expect(found.game.title.standard).toBe(SAMPLE_FLOW.before.summary.title);
  });

  it('ergibt im Bericht eine Zeile mit Befund, Änderung und Nachtest', () => {
    const [row] = changeReport(
      [SAMPLE_FLOW.before.summary, SAMPLE_FLOW.after.summary],
      [SAMPLE_FLOW.decision],
    );
    expect(row).toMatchObject({ version: '1.0.0', decision: 'Ändern', changedVersion: '1.1.1' });
    expect(row!.retest).toContain('Klar, was zu tun ist: vorher 2 von 8, nachher 6 von 7.');
  });
});
