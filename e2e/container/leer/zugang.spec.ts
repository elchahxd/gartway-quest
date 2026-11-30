import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

/**
 * Zugang zur Instanz ohne Profil: Die Demo-Anmeldung bleibt aus, auch wenn
 * jemand die Beispielklasse in die Datenbank schreibt. Die Datei läuft nach
 * uebergabe.spec.ts (Reihenfolge der Dateinamen), weil sie die Beispielklasse
 * einspielt und der Import eine leere Instanz erwartet.
 */
test('ohne Profil keine Demo-Anmeldung, auch mit Beispielklasse in der Datenbank', async ({
  request,
}) => {
  const before = await request.post('/api/v1/teacher/sign-in');
  expect(before.status()).toBe(403);
  expect((await before.json()).error).toBe('demo_login_off');

  // Die Beispielklasse mit einem Aufruf einspielen, der sich selbst als Demo ausgibt.
  // Das gilt nur für diesen einen Prozess, die laufende API bleibt ohne DEMO_LOGIN.
  execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      '-e',
      'DEMO_LOGIN=true',
      'api',
      'node',
      'apps/api/dist/cli.js',
      'seed:demo',
    ],
    { encoding: 'utf8' },
  );
  const sample = await request.get('/api/v1/teacher/workspace');
  expect((await sample.json()).session.workspace.kind).toBe('sample');

  const after = await request.post('/api/v1/teacher/sign-in');
  expect(after.status()).toBe(403);
  expect((await after.json()).error).toBe('demo_login_off');
  expect(after.headers()['set-cookie']).toBeUndefined();
});

test('ohne DEMO_LOGIN verweigert die Kommandozeile Demo-Daten', () => {
  const result = (() => {
    try {
      execFileSync(
        'docker',
        ['compose', 'exec', '-T', 'api', 'node', 'apps/api/dist/cli.js', 'demo:reset'],
        { encoding: 'utf8', stdio: 'pipe' },
      );
      return { failed: false, stderr: '' };
    } catch (error) {
      return { failed: true, stderr: String((error as { stderr?: string }).stderr ?? '') };
    }
  })();
  expect(result.failed).toBe(true);
  expect(result.stderr).toContain('läuft nur auf einer Demo-Instanz');
});
