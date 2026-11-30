import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

/**
 * Caddy schreibt keine Zugriffsprotokolle. Bei einem Fehler ab Status 500 hängt
 * Caddy die Anfrage an den Eintrag. Adresse, Port, Pfad und Kopfzeilen des
 * Geräts fallen dabei weg (deploy/Caddyfile). Der Test hält die API kurz an,
 * damit Caddy mit 502 antwortet, und startet sie danach wieder.
 */
const compose = (...args: string[]) =>
  execFileSync('docker', ['compose', ...args], { encoding: 'utf8', stdio: 'pipe' });

test('Caddy protokolliert bei Fehlern weder Adresse noch Pfad noch Kopfzeilen', async ({
  request,
}) => {
  const marker = `Probe-${Date.now()}`;
  const id = '0b7c6c3e-1111-4222-8333-944455556666';
  compose('stop', 'api');
  try {
    const failed = await request.get(`/api/v1/groups/${id}/events?schluessel=${marker}`, {
      headers: { 'user-agent': marker, 'x-forwarded-for': '203.0.113.9' },
    });
    expect(failed.status()).toBe(502);
  } finally {
    compose('start', 'api');
  }
  await expect
    .poll(async () => (await request.get('/health/ready')).status(), { timeout: 60_000 })
    .toBe(200);

  const logs = compose('logs', '--no-color', 'web');
  const entry = logs.split('\n').find((line) => line.includes('"status":502'));
  expect(entry, 'Caddy hat den Fehler nicht protokolliert').toBeDefined();
  for (const forbidden of [marker, id, 'remote_ip', 'client_ip', 'remote_port', '203.0.113.9']) {
    expect(logs).not.toContain(forbidden);
  }
  // Was bleibt, reicht zur Fehlersuche: Methode, Status und Ursache
  expect(entry).toContain('"method":"GET"');
});
