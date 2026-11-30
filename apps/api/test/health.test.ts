import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { createDatabase } from '../src/db/client.ts';
import { connect } from './support/fixtures.ts';

const database = connect();
afterAll(() => database.close());

describe('Gesundheit', () => {
  it('meldet sich lebendig', async () => {
    const app = await buildApp({ db: database.db });
    const response = await app.inject({ method: 'GET', url: '/health/live' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
    await app.close();
  });

  it('ist bereit, wenn die Datenbank antwortet', async () => {
    const app = await buildApp({ db: database.db });
    const response = await app.inject({ method: 'GET', url: '/health/ready' });
    expect(response.statusCode).toBe(200);
    await app.close();
  });

  it('meldet 503, wenn die Datenbank nicht erreichbar ist', async () => {
    const unreachable = createDatabase('postgres://nobody:none@127.0.0.1:1/none');
    const app = await buildApp({ db: unreachable.db });
    const response = await app.inject({ method: 'GET', url: '/health/ready' });
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ status: 'unavailable' });
    await app.close();
    await unreachable.close();
  });
});
