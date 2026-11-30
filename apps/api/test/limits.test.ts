import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { connect, resetDatabase, seedClass } from './support/fixtures.ts';

/**
 * Anfragebegrenzung. Jeder Test baut eine eigene Instanz, weil die Zähler im
 * Arbeitsspeicher der Instanz liegen.
 */
const database = connect();
afterAll(() => database.close());
beforeEach(() => resetDatabase(database.db));

const CADDY = '172.18.0.3';

describe('Anfragebegrenzung', () => {
  it('zählt den Stand je Gruppe, nicht je Adresse: eine Klasse hinter einer Adresse', async () => {
    const app = await buildApp({ db: database.db });
    try {
      const { classSession, groups } = await seedClass(database.db);
      const code = classSession.classCode;
      const tokens: string[] = [];
      for (const created of groups) {
        const joined = await app.inject({
          method: 'POST',
          url: `/api/v1/classes/${code}/groups/${created.id}/join`,
          payload: { figure: 'eisvogel' },
          remoteAddress: CADDY,
          headers: { 'x-forwarded-for': '203.0.113.10' },
        });
        expect(joined.statusCode).toBe(200);
        tokens.push((joined.json() as { token: string }).token);
      }
      const session = (index: number) =>
        app.inject({
          method: 'GET',
          url: `/api/v1/groups/${groups[index]!.id}/session`,
          remoteAddress: CADDY,
          headers: { 'x-forwarded-for': '203.0.113.10', authorization: `Bearer ${tokens[index]}` },
        });
      for (let attempt = 0; attempt < 60; attempt += 1) {
        expect((await session(0)).statusCode).toBe(200);
      }
      expect((await session(0)).statusCode).toBe(429);
      // Die zweite Gruppe derselben Klasse, gleiche Adresse, ist nicht betroffen
      expect((await session(1)).statusCode).toBe(200);
    } finally {
      await app.close();
    }
  });

  it('eine selbst gesetzte Weiterleitungsangabe umgeht die Begrenzung der Klassencodes nicht', async () => {
    const app = await buildApp({ db: database.db });
    try {
      // Caddy hängt die Adresse des Geräts an, davor steht, was das Gerät selbst sendet
      const lookup = (spoofed: string, device = '203.0.113.20') =>
        app.inject({
          method: 'GET',
          url: '/api/v1/classes/ABCDEF',
          remoteAddress: CADDY,
          headers: { 'x-forwarded-for': `${spoofed}, ${device}` },
        });
      for (let attempt = 0; attempt < 30; attempt += 1) {
        expect((await lookup(`198.51.100.${attempt}`)).statusCode).toBe(404);
      }
      expect((await lookup('198.51.100.99')).statusCode).toBe(429);
      // Ein anderes Gerät hat seinen eigenen Zähler
      expect((await lookup('198.51.100.99', '203.0.113.21')).statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });

  it('begrenzt den Beitritt je Adresse', async () => {
    const app = await buildApp({ db: database.db });
    try {
      const { classSession, groups } = await seedClass(database.db);
      const code = classSession.classCode;
      const join = () =>
        app.inject({
          method: 'POST',
          url: `/api/v1/classes/${code}/groups/${groups[0]!.id}/join`,
          payload: { figure: 'eisvogel' },
          remoteAddress: CADDY,
          headers: { 'x-forwarded-for': '203.0.113.30' },
        });
      for (let attempt = 0; attempt < 20; attempt += 1) {
        expect([200, 409]).toContain((await join()).statusCode);
      }
      expect((await join()).statusCode).toBe(429);
    } finally {
      await app.close();
    }
  });
});
