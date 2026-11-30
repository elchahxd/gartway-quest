import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { expect, test } from '@playwright/test';
import { placeGames, solveGame } from '../../helpers/solve.ts';

/**
 * Übergabepaket in eine leere Instanz. Der erste Teil der Prüfung hat
 * das Paket aus der Demo erzeugt (koeder.spec.ts). Hier läuft eine frische
 * Instanz ohne Demo-Dienst. Nach dem Import ist eine Station spielbar und der
 * Beitrag kommt Byte für Byte so über Caddy, wie er im Paket steht.
 */

function sql(query: string): string {
  return execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'db',
      'psql',
      '-U',
      'gartway_quest',
      '-d',
      'gartway_quest',
      '-At',
      '-c',
      query,
    ],
    { encoding: 'utf8' },
  ).trim();
}

test('Import in eine leere Instanz: Station spielbar, Beitrag bytegleich', async ({ page }) => {
  const file = process.env.HANDOVER_FILE;
  expect(file, 'HANDOVER_FILE fehlt, das Paket entsteht im ersten Teil der Prüfung').toBeTruthy();
  const handover = readFileSync(file!);
  const files = unzipSync(new Uint8Array(handover));
  const manifest = JSON.parse(strFromU8(files['manifest.json']!)) as {
    beitraege: Array<{ id: string; png: string; json: string }>;
    inhalte: Array<{ quest: string; version: string }>;
  };
  expect(manifest.beitraege.length).toBeGreaterThan(0);

  // Die Instanz ist leer
  expect(sql('select count(*) from workspace')).toBe('0');
  expect(sql('select count(*) from image_contribution')).toBe('0');

  const result = spawnSync(
    'docker',
    ['compose', 'exec', '-T', 'api', 'node', 'apps/api/dist/cli.js', 'import:uebergabe', '-'],
    { input: handover, encoding: 'utf8' },
  );
  expect(result.status, result.stderr).toBe(0);
  const [content] = manifest.inhalte;
  expect(result.stderr).toContain(
    `Inhalt ${content!.quest} ${content!.version}: gleich wie in dieser Instanz.`,
  );
  expect(result.stderr).toContain(
    `Bildbeiträge: ${manifest.beitraege.length} eingespielt, 0 schon vorhanden`,
  );
  expect(result.stderr).toContain('Einstellungen: keine Abweichung zum Paket.');

  // Zähler bleiben intern, Caddy liefert dafür nicht die Oberfläche aus
  expect((await page.request.get('/metrics')).status()).toBe(404);

  // Jeder Beitrag kommt über Caddy bytegleich
  for (const entry of manifest.beitraege) {
    const png = await page.request.get(`/api/v1/contributions/${entry.id}.png`);
    expect(png.status()).toBe(200);
    expect(Buffer.from(await png.body()).equals(Buffer.from(files[entry.png]!))).toBe(true);
    const json = await page.request.get(`/api/v1/contributions/${entry.id}.json`);
    expect(await json.json()).toEqual(JSON.parse(strFromU8(files[entry.json]!)));
  }
  await page.goto('/galerie');
  await expect(
    page.getByRole('list', {
      name: new RegExp(`^Freigegebene Bilder, ${manifest.beitraege.length} Bild`),
    }),
  ).toBeVisible();

  // Eine Station ist spielbar
  const estimate = placeGames('bastei').find((game) => game.format === 'estimate')!;
  await page.goto(`/ort/bastei/${estimate.id}`);
  await solveGame(page, estimate);
});
