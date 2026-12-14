import pg from 'pg';
import { expect, test } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { contrastRatio } from './helpers/kontrast.ts';
import { CORE_CLASS, databaseUrl, groupFor, joinGroup } from './helpers/server.ts';

/**
 * Ortsbestätigung ohne Kamera: Standort nur auf dem Gerät, Klassenzimmer-Variante
 * bei verweigerter Kamera, Demo-Funktion, Druckbogen. Keine Koordinate verlässt
 * das Gerät. Die Kamera prüfen `camera-qr.spec.ts` und `camera-leave.spec.ts`.
 */
test.describe('Standort', () => {
  const position = { latitude: 50.961234, longitude: 14.073456 };
  test.use({ geolocation: position, permissions: ['geolocation'] });

  test('der Standort bestätigt den Ort, keine Koordinate verlässt das Gerät', async ({
    page,
  }, info) => {
    const group = groupFor(info, 7);
    const sent: string[] = [];
    page
      .context()
      .on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));
    await joinGroup(page, group);
    await page.goto('/ort/bastei');
    await page.getByRole('button', { name: 'Standort prüfen' }).click();
    await expect(
      page.getByRole('main').getByText('Bestätigt mit dem Standort des Geräts.'),
    ).toBeVisible();
    await page.goto('/ort/bastei/bastei-schaetzfrage');
    await page.getByLabel('Eure Schätzung in Meter').fill('194');
    await page.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
    await expect(page.locator('.sync-flag__button')).toContainText('Abgeglichen', {
      timeout: 20_000,
    });

    const stored = await page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          const request = indexedDB.open('gartway-quest');
          request.onsuccess = () => {
            const db = request.result;
            const names = [...db.objectStoreNames];
            const tx = db.transaction(names);
            const all: Record<string, unknown> = {};
            for (const name of names) {
              const read = tx.objectStore(name).getAll();
              read.onsuccess = () => (all[name] = read.result);
            }
            tx.oncomplete = () => resolve(JSON.stringify(all) + JSON.stringify(localStorage));
          };
        }),
    );
    const client = new pg.Client({ connectionString: databaseUrl() });
    await client.connect();
    const { rows } = await client.query<{ data: string }>(
      `select coalesce(string_agg(to_jsonb(e)::text, ' '), '') as data from group_event e
         join "group" g on g.id = e.group_id join class_session c on c.id = g.class_session_id
        where g.name = $1 and c.class_code = $2`,
      [group, CORE_CLASS],
    );
    await client.end();
    expect(rows[0]!.data).toContain('"E1"');
    for (const haystack of [stored, sent.join('\n'), rows[0]!.data]) {
      expect(haystack).not.toMatch(/50\.96|14\.07|latitude|longitude|"lat"|"lon"/);
    }
  });
});

test('verweigerte Kamera bietet sofort die Klassenzimmer-Variante an, dazu „Ort simulieren“', async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('verweigert', 'NotAllowedError'));
  });
  await page.goto('/ort/bautzen');
  await page.getByRole('button', { name: 'Kamera einschalten und QR-Code lesen' }).click();
  await expect(
    page
      .getByRole('main')
      .getByText('Ohne Kamera oder Standort geht es mit der Klassenzimmer-Variante weiter.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Klassenzimmer-Variante nutzen' })).toBeFocused();
  await checkAccessibility(page);
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('main').getByText('Bestätigt in der Klassenzimmer-Variante.'),
  ).toBeVisible();

  await page.goto('/ort/meissen');
  await expect(page.getByText('Demo-Funktion')).toBeVisible();
  await page.getByRole('button', { name: 'Ort simulieren' }).click();
  await expect(
    page.getByRole('main').getByText('Bestätigt mit „Ort simulieren“ (Demo-Funktion).'),
  ).toBeVisible();
});

test('Druckbogen der QR-Codes im Lehrkräftebereich', async ({ page }) => {
  await page.goto('/lehrkraefte/qr-codes');
  const sheet = page.getByRole('img', { name: /Druckbogen mit 4 QR-Codes/ });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('svg svg')).toHaveCount(4);
  for (const name of ['Bastei', 'Freiberg', 'Bautzen', 'Albrechtsburg Meißen']) {
    await expect(sheet.locator('text').filter({ hasText: new RegExp(`^${name}$`) })).toHaveCount(1);
  }
  // Was der Bogen als Text trägt, steht auch als Text auf der Seite (WCAG 1.4.5)
  const pageText = await page.getByRole('main').evaluate((main) =>
    [...main.querySelectorAll(':not(svg *)')]
      .filter((element) => !element.closest('svg'))
      .flatMap((element) =>
        [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE),
      )
      .map((node) => node.textContent)
      .join(' ')
      .replace(/\s+/g, ' '),
  );
  const texts = await sheet.locator('text').allTextContents();
  for (const text of texts.map((entry) => entry.replace(/^Gartway Quest · /, ''))) {
    expect(pageText, text).toContain(text);
  }
  // Text in SVG misst der Textkontrast der Matrix nicht: Der Bogen hat feste Farben auf Weiß
  const fills = await sheet
    .locator('text')
    .evaluateAll((nodes) => [...new Set(nodes.map((node) => node.getAttribute('fill')!))]);
  expect(fills.length).toBeGreaterThan(0);
  for (const fill of fills) {
    const rgb = [1, 3, 5].map((at) => parseInt(fill.slice(at, at + 2), 16)) as [
      number,
      number,
      number,
    ];
    expect(contrastRatio(rgb, [255, 255, 255]), fill).toBeGreaterThanOrEqual(4.5);
  }
  await checkAccessibility(page);
});
