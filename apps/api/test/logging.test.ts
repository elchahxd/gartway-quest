import { Writable } from 'node:stream';
import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, inject, it, vi } from 'vitest';
import { workspaceOverview } from '@gartway-quest/shared/teacher';
import { buildApp, DEFAULT_CONTENT_DIR } from '../src/app.ts';
import { ContentCatalog } from '../src/content/catalog.ts';
import { createDatabase } from '../src/db/client.ts';
import { seedSample } from '../src/demo/sample.ts';
import { loggerOptions } from '../src/logging.ts';
import { connect, resetDatabase, sampleEvents, seedGroup } from './support/fixtures.ts';

const database = connect();
afterAll(() => database.close());

function collect() {
  const lines: string[] = [];
  const sink = new Writable({
    write(chunk, _encoding, done) {
      lines.push(String(chunk));
      done();
    },
  });
  return { lines, sink };
}

describe('Protokolle', () => {
  it('enthalten weder Token noch Gruppenname, Kennungen in der Adresse oder Nutzdaten', async () => {
    await resetDatabase(database.db);
    const lines: string[] = [];
    const sink = new Writable({
      write(chunk, _encoding, done) {
        lines.push(String(chunk));
        done();
      },
    });
    const app = await buildApp({ db: database.db, logLevel: 'trace', logDestination: sink });
    const seeded = await seedGroup(database.db);
    const events = sampleEvents();
    await app.inject({
      method: 'POST',
      url: `/api/v1/groups/${seeded.group.id}/events`,
      headers: { authorization: `Bearer ${seeded.token}`, cookie: 'gq_session=geheim' },
      payload: { events },
    });
    await app.inject({
      method: 'POST',
      url: `/api/v1/groups/${seeded.group.id}/events`,
      headers: { authorization: `Bearer ${seeded.token}` },
      payload: { events: [{ ...events[0], name: 'Köderwert-Luchs' }] },
    });
    await app.close();

    const log = lines.join('');
    expect(log).toContain('/api/v1/groups/:id/events');
    for (const secret of [
      seeded.token,
      seeded.group.id,
      seeded.group.name,
      seeded.teacher.subject,
      'geheim',
      'Köderwert-Luchs',
      events[0]!.id,
    ]) {
      expect(log).not.toContain(secret);
    }
  });

  it('nennen bei Fehlern ab 500 nur Code, Route und eine feste Meldung, nie Köder oder Kennungen', async () => {
    await resetDatabase(database.db);
    const catalog = ContentCatalog.fromDirectory(DEFAULT_CONTENT_DIR);
    await seedSample(database.db, catalog);
    const { lines, sink } = collect();
    const app = await buildApp({
      db: database.db,
      catalog,
      demoLogin: true,
      logLevel: 'info',
      logDestination: sink,
    });
    const signIn = await app.inject({
      method: 'POST',
      url: '/api/v1/teacher/sign-in',
      remoteAddress: '10.0.0.7',
    });
    expect(signIn.statusCode).toBe(200);
    const cookie = /gq_lehrkraft=[^;]+/.exec(String(signIn.headers['set-cookie']))![0];
    const overview = workspaceOverview.parse(signIn.json());
    const headers = { cookie, 'x-csrf-token': overview.session.csrfToken! };
    const learningGroup = overview.classes[0]!;
    const target = learningGroup.groups[0]!;
    const bait = 'Köder qzxvkjwy';

    // Jedes Schreiben in "group" scheitert, wie bei voller Platte, Sperre oder Abbruch
    await database.db.execute(
      sql.raw(
        `create function gq_schreiben_scheitert() returns trigger language plpgsql as $$ begin raise exception 'Schreiben abgelehnt'; end $$`,
      ),
    );
    await database.db.execute(
      sql.raw(
        'create trigger gq_schreiben_scheitert before insert or update on "group" for each row execute function gq_schreiben_scheitert()',
      ),
    );
    try {
      const created = await app.inject({
        method: 'POST',
        url: `/api/v1/teacher/classes/${learningGroup.id}/groups`,
        headers,
        payload: { name: bait, freeNameConfirmed: true },
      });
      const renamed = await app.inject({
        method: 'PATCH',
        url: `/api/v1/teacher/groups/${target.id}`,
        headers,
        payload: { name: `${bait} neu`, freeNameConfirmed: true },
      });
      expect(created.statusCode).toBe(500);
      expect(renamed.statusCode).toBe(500);
      expect(created.body + renamed.body).not.toContain(bait);
    } finally {
      await database.db.execute(
        sql.raw('drop trigger if exists gq_schreiben_scheitert on "group"'),
      );
      await database.db.execute(sql.raw('drop function if exists gq_schreiben_scheitert()'));
      await app.close();
    }

    const entries = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
    const failures = entries.filter((entry) => entry.msg === 'Anfrage gescheitert');
    expect(failures.map((entry) => entry.route)).toEqual([
      '/api/v1/teacher/classes/:id/groups',
      '/api/v1/teacher/groups/:id',
    ]);
    for (const entry of failures) {
      expect(entry.err).toEqual({ type: expect.any(String), code: 'P0001' });
    }
    const log = lines.join('');
    for (const secret of [
      bait,
      'qzxvkjwy',
      learningGroup.id,
      learningGroup.classCode,
      target.id,
      'Failed query',
      'params',
      'Schreiben abgelehnt',
    ]) {
      expect(log).not.toContain(secret);
    }
  });

  it('verwerfen Meldung und Ursache eines Datenbankfehlers', () => {
    const cause = Object.assign(
      new Error('duplicate key value violates unique constraint, Key (name)=(Köder qzxv)'),
      { code: '23505', detail: 'Key (name)=(Köder qzxv) already exists.' },
    );
    const error = Object.assign(
      new Error('Failed query: insert into "group" ("name") values ($1)\nparams: Köder qzxv'),
      { name: 'DrizzleQueryError', cause, params: ['Köder qzxv'] },
    );
    const serialized = loggerOptions('info').serializers!.err!(error) as Record<string, unknown>;
    expect(serialized).toEqual({ type: 'DrizzleQueryError', code: '23505' });
    expect(JSON.stringify(serialized)).not.toContain('Köder');
  });

  it('melden eine abgebrochene Datenbankverbindung nur mit Code, der Pool arbeitet weiter', async () => {
    const reports: Array<{ fields: object; message: string }> = [];
    const probe = createDatabase(inject('databaseUrl'), {
      error: (fields, message) => reports.push({ fields, message }),
    });
    try {
      const { rows } = await probe.pool.query<{ pid: number }>('select pg_backend_pid() as pid');
      await database.pool.query('select pg_terminate_backend($1)', [rows[0]!.pid]);
      await vi.waitFor(() => expect(reports).toHaveLength(1));
      expect(reports[0]).toEqual({
        fields: { code: '57P01' },
        message: 'Datenbankverbindung unterbrochen',
      });
      const again = await probe.pool.query<{ eins: number }>('select 1 as eins');
      expect(again.rows[0]).toEqual({ eins: 1 });
    } finally {
      await probe.close();
    }
  });
});
