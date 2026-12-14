import { expect, test, type Page } from '@playwright/test';
import { queuedOnDevice, sql } from '../helpers/container.ts';
import { prepareFinalState } from '../helpers/final-state.ts';

/**
 * Durchstich gegen den laufenden Container (COMPOSE_PROFILES=demo docker compose up -d):
 * Lehrkraft gibt in ihrer Kopie die Bastei frei, eine Gruppe tritt bei, spielt
 * die Schätzfrage offline, startet neu, gleicht ab, der Sandstein liegt in der
 * Kiste, die Gruppe reicht eine Collage aus dem vorbereiteten Finalstand ein,
 * die Lehrkraft gibt frei, das PNG kommt über die offene Schnittstelle.
 */

const flag = (page: Page) => page.locator('.sync-flag__button');

test('Durchstich: Freigabe, Beitritt, offline spielen, Neustart, Abgleich, Collage, Freigabe, PNG', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(180_000);
  const teacher = await (await browser.newContext({ baseURL, locale: 'de-DE' })).newPage();
  const deviceContext = await browser.newContext({
    baseURL,
    locale: 'de-DE',
    viewport: { width: 1180, height: 820 },
  });
  let device = await deviceContext.newPage();

  // Lehrkraft: eigene Kopie, neue Lerngruppe, nur die Bastei freigegeben, eine Gruppe angelegt
  await teacher.goto('/lehrkraefte');
  await teacher.getByRole('button', { name: 'Selbst ausprobieren' }).click();
  await expect(teacher.getByRole('heading', { name: 'Eure eigene Kopie' })).toBeVisible();
  await teacher.getByRole('link', { name: 'Lerngruppen', exact: true }).click();
  await teacher.getByRole('link', { name: 'Neue Lerngruppe' }).click();
  await teacher.getByLabel('Bezeichnung der Lerngruppe').fill('Klasse 4a');
  await teacher.getByRole('checkbox', { name: /Bastei/ }).check();
  await teacher
    .getByRole('checkbox', { name: /Die Einwilligungen der Erziehungsberechtigten liegen vor/ })
    .check();
  await teacher.getByRole('button', { name: 'Lerngruppe anlegen' }).click();
  await expect(teacher.getByRole('heading', { level: 1, name: 'Klasse 4a' })).toBeVisible();
  await teacher.getByRole('button', { name: 'Uhu anlegen' }).click();
  await expect(teacher.getByRole('rowheader', { name: /Uhu/ })).toBeVisible();
  await teacher.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
  const code = (await teacher.locator('.teacher-join__code').textContent())!.trim();
  expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);

  // Gruppe: beitreten und die Bastei für unterwegs laden
  await device.goto(`/beitreten?code=${code}`);
  await device.getByRole('button', { name: 'Code prüfen' }).click();
  await device.getByRole('radio', { name: 'Uhu', exact: true }).check();
  await device.getByRole('button', { name: 'Weiter' }).click();
  await device.getByRole('radio', { name: 'Eisvogel' }).check();
  await device.getByRole('button', { name: 'Beitreten' }).click();
  await expect(device.getByRole('heading', { name: 'Ihr seid Gruppe Uhu' })).toBeVisible();
  await device.getByRole('link', { name: 'Bastei öffnen' }).click();
  await device.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  const travel = device.getByRole('button', { name: 'Für unterwegs laden' });
  await travel.or(device.getByText('Bereit für unterwegs')).first().waitFor();
  if (await travel.isVisible()) await travel.click();
  await expect(device.getByRole('main').getByText('Bereit für unterwegs')).toBeVisible({
    timeout: 30_000,
  });

  // Offline spielen
  await deviceContext.setOffline(true);
  await device.getByRole('link', { name: 'Spielen: Wie tief ist es bis zur Elbe?' }).click();
  await device.getByLabel('Eure Schätzung in Meter').fill('194');
  await device.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
  await expect(device.getByRole('heading', { name: 'Genau getroffen' })).toBeVisible();
  const queued = await queuedOnDevice(device);
  expect(queued).toBeGreaterThan(0);

  // Neustart ohne Netz
  await device.close();
  device = await deviceContext.newPage();
  await device.goto('/ort/bastei');
  await expect(device.getByRole('heading', { level: 1, name: 'Bastei' })).toBeVisible();
  await expect(device.locator('.game-row--done')).toContainText('Sandstein liegt in der Kiste');
  await expect(flag(device)).toContainText(`Offline, ${queued} warten`);

  // Abgleich: jedes Ereignis genau einmal, dazu ein E10 für die Offline-Phase
  await deviceContext.setOffline(false);
  await expect(flag(device)).toContainText('Abgeglichen', { timeout: 30_000 });
  expect(await queuedOnDevice(device)).toBe(0);
  const groupFilter = `g.name = 'Uhu' and c.class_code = '${code}'`;
  const counted = sql(
    `select count(*), count(distinct e.id), count(*) filter (where e.type = 'E10') from group_event e join "group" g on g.id = e.group_id join class_session c on c.id = g.class_session_id where ${groupFilter}`,
  );
  expect(counted).toBe(`${queued + 1}|${queued + 1}|1`);

  // Collage aus dem vorbereiteten Finalstand
  await device.goto('/studio');
  await prepareFinalState(device);
  await expect(
    device.getByRole('heading', { level: 1, name: 'Euer Bild, Gruppe Uhu' }),
  ).toBeVisible();
  await device.getByRole('button', { name: 'Bild einreichen' }).click();
  await device
    .getByRole('dialog', { name: 'Bild einreichen?' })
    .getByRole('button', { name: 'Jetzt einreichen' })
    .click();
  await expect(device.getByRole('main').getByText('Euer Bild ist eingereicht.')).toBeVisible();

  // Lehrkraft gibt frei
  await teacher.reload();
  await teacher.getByRole('link', { name: 'Bildbeiträge' }).click();
  await teacher.getByRole('button', { name: 'Freigeben Bild der Gruppe Uhu', exact: true }).click();
  await expect(teacher.getByText('Freigegeben', { exact: true })).toBeVisible();

  // Abruf über die offene Schnittstelle
  const workspace = (await (await teacher.request.get('/api/v1/teacher/workspace')).json()) as {
    classes: Array<{ label: string; contributions: Array<{ id: string; state: string }> }>;
  };
  const contribution = workspace.classes.find((entry) => entry.label === 'Klasse 4a')!
    .contributions[0]!;
  expect(contribution.state).toBe('released');
  const png = await device.request.get(`/api/v1/contributions/${contribution.id}.png`);
  expect(png.status()).toBe(200);
  expect(png.headers()['content-type']).toBe('image/png');
  const bytes = await png.body();
  expect(bytes.readUInt32BE(16)).toBe(2048);
  expect(bytes.readUInt32BE(20)).toBe(2048);
  // Zwischenspeicher dürfen das Bild halten, müssen aber vor jeder Nutzung nachfragen
  expect(png.headers()['cache-control']).toBe('no-cache');
  const etag = png.headers()['etag']!;
  expect(etag).toMatch(/^"png-/);
  const meta = await (
    await device.request.get(`/api/v1/contributions/${contribution.id}.json`)
  ).json();
  expect(meta.generation).toBe('item-collage');
  expect(meta.items).toContain('bastei-sandstein');
  expect(JSON.stringify(meta)).not.toContain('Uhu');

  // Widerruf nimmt das Bild sofort heraus
  await teacher
    .getByRole('button', { name: 'Widerrufen Bild der Gruppe Uhu', exact: true })
    .click();
  await expect(teacher.getByText('Widerrufen', { exact: true })).toBeVisible();
  const gone = await device.request.get(`/api/v1/contributions/${contribution.id}.png`);
  expect(gone.status()).toBe(404);
  expect(gone.headers()['cache-control']).toBe('no-store');
  // Ein Zwischenspeicher, der mit seinem ETag nachfragt, bekommt kein 304, sondern 404
  const revalidated = await device.request.get(`/api/v1/contributions/${contribution.id}.png`, {
    headers: { 'if-none-match': etag },
  });
  expect(revalidated.status()).toBe(404);
  const listed = (await (await device.request.get('/api/v1/contributions')).json()) as {
    contributions: Array<{ id: string }>;
  };
  expect(listed.contributions.map((entry) => entry.id)).not.toContain(contribution.id);
});
