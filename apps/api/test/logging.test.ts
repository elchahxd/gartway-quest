import { Writable } from 'node:stream';
import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { connect, resetDatabase, sampleEvents, seedGroup } from './support/fixtures.ts';

const database = connect();
afterAll(() => database.close());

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
});
