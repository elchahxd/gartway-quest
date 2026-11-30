import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { SECURITY_HEADERS } from '../../apps/web/security-headers.ts';

/**
 * Was Caddy und die Abbilder ausliefern: Kopfzeilen für jede Art von Antwort und die
 * Lizenztexte in Oberfläche und API.
 */

const PATHS = [
  '/',
  '/ausprobieren/bastei',
  '/manifest.webmanifest',
  '/lizenzen/EUPL-1.2.txt',
  '/health/live',
  '/api/v1/contributions',
  '/api/v1/classes/ABCDEF',
  '/metrics',
];

test('Caddy setzt die Kopfzeilen für Seiten, Dateien, API und Fehler, ohne Kennung des Servers', async ({
  request,
}) => {
  for (const path of PATHS) {
    const response = await request.get(path);
    const headers = response.headers();
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(headers[name.toLowerCase()], `${name} bei ${path}`).toBe(value);
    }
    expect(headers.server, `Server bei ${path}`).toBeUndefined();
  }
});

test('Oberfläche und API liefern die Lizenztexte mit', async ({ request }) => {
  for (const path of [
    '/lizenzen/EUPL-1.2.txt',
    '/lizenzen/CC-BY-SA-4.0.txt',
    '/lizenzen/dritte.md',
    '/lizenzen/weitere.md',
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect((await response.text()).length, path).toBeGreaterThan(1000);
  }
  expect(await (await request.get('/lizenzen/dritte.md')).text()).toContain('react');
  expect(await (await request.get('/lizenzen/weitere.md')).text()).toContain(
    'SIL OPEN FONT LICENSE',
  );

  const inApi = (path: string) =>
    execFileSync('docker', ['compose', 'exec', '-T', 'api', 'cat', path], { encoding: 'utf8' });
  expect(inApi('LICENSES/EUPL-1.2.txt')).toContain('EUROPEAN UNION PUBLIC LICENCE v. 1.2');
  const notices = inApi('lizenzen/dritte.md');
  expect(notices).toContain('## fastify ');
  // drizzle-orm bringt keine Lizenzdatei mit, der Wortlaut kommt aus einem anderen Paket
  const drizzle = notices.slice(notices.indexOf('## drizzle-orm '));
  expect(drizzle).toContain('Das Paket bringt keine Lizenzdatei mit.');
  expect(drizzle).toContain('Version 2.0, January 2004');
  expect(notices).not.toContain('## @gartway-quest/');
});

test('Caddy liefert die vorkomprimierten Fassungen aus, Brotli vor gzip', async ({ request }) => {
  const html = await (await request.get('/')).text();
  const script = /\/assets\/[^"]+\.js/.exec(html)?.[0];
  expect(script).toBeDefined();
  const plain = await (
    await request.get(script!, { headers: { 'accept-encoding': 'identity' } })
  ).body();
  for (const [accepted, expected] of [
    ['br, gzip', 'br'],
    ['gzip', 'gzip'],
  ] as const) {
    const response = await request.get(script!, { headers: { 'accept-encoding': accepted } });
    expect(response.headers()['content-encoding'], accepted).toBe(expected);
    // Der Client entpackt selbst, der Inhalt bleibt Byte für Byte gleich
    expect(Buffer.compare(await response.body(), plain), accepted).toBe(0);
  }
  expect(html).toContain('rel="preload" href="/pakete/index.json"');
});
