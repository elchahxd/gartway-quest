import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { expect, test, type Browser, type Download, type Page } from '@playwright/test';
import { checkAccessibility } from './helpers/axe.ts';
import { placeGames } from './helpers/solve.ts';
import { teacherWithCopy } from './helpers/teacher.ts';

/**
 * Werkstatt-Modus: Rückmeldung nach jedem Minigame, Auswertung,
 * Entscheidung und Änderungsbericht. Bei ausgeschaltetem Modus entsteht
 * weder ein Eintrag in IndexedDB noch eine Anfrage.
 */

/** Mit EVIDENCE_DIR landen Druckansicht und PDF des Bewertungsbogens zusätzlich dort. */
const evidence = process.env.EVIDENCE_DIR;

function keep(file: string) {
  if (!evidence) return;
  mkdirSync(evidence, { recursive: true });
  copyFileSync(file, join(evidence, basename(file)));
}

/**
 * Liest einen Download als Text. `download.path()` gibt es nicht, wenn der Browser
 * über eine Verbindung läuft, etwa WebKit im Container (`e2e/webkit-im-container.ts`).
 */
async function downloadText(download: Download) {
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

const games = placeGames('bastei');
/** Alles, was eine Rückmeldung enthält: Aufgabe, Inhaltsstand, Antworten, Stichworte, Zufallskennung */
const FEEDBACK_KEYS = [
  'contentVersion',
  'difficulty',
  'fun',
  'id',
  'questId',
  'tags',
  'taskId',
  'understandable',
];
const estimate = games.find((game) => game.id === 'bastei-schaetzfrage')!;
const timeline = games.find((game) => game.id === 'bastei-zeitstrahl')!;

async function open(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({ baseURL, locale: 'de-DE', acceptDownloads: true });
  return context.newPage();
}

async function joinCopy(device: Page, code: string, group: string) {
  await device.goto(`/beitreten?code=${code}`);
  await device.getByRole('button', { name: 'Code prüfen' }).click();
  await device.getByRole('radio', { name: group, exact: true }).check();
  await device.getByRole('button', { name: 'Weiter' }).click();
  await device.getByRole('radio', { name: 'Biber' }).check();
  await device.getByRole('button', { name: 'Beitreten' }).click();
  await expect(device.getByRole('heading', { name: `Ihr seid Gruppe ${group}` })).toBeVisible();
}

async function playEstimate(device: Page) {
  await device.goto('/ort/bastei/bastei-schaetzfrage');
  await device.getByLabel('Eure Schätzung in Meter').fill(String(estimate.answer));
  await device.getByRole('button', { name: 'Unsere Schätzung abgeben' }).click();
  await expect(device.locator('.minigame__result')).toBeVisible();
}

async function playTimeline(device: Page) {
  await device.goto('/ort/bastei/bastei-zeitstrahl');
  await device.getByRole('button', { name: 'Reihenfolge prüfen' }).click();
  await device.getByRole('button', { name: 'Auflösung ansehen' }).click();
  await expect(device.locator('.minigame__result')).toBeVisible();
}

/** Bewertet das Spiel im Werkstatt-Feld. Mit Netz wird die gesendete Anfrage zurückgegeben. */
async function rate(
  device: Page,
  answers: [string, string, string],
  tags: string[],
  online = true,
) {
  const panel = device.getByRole('region', { name: 'Werkstatt: Wie war dieses Spiel?' });
  await expect(panel).toBeVisible();
  const send = panel.getByRole('button', { name: 'Rückmeldung senden' });
  await expect(send).toBeDisabled();
  const questions = [
    'Wie viel Spaß hat es gemacht?',
    'Wie schwer war es?',
    'War klar, was zu tun ist?',
  ];
  for (const [index, question] of questions.entries()) {
    await panel
      .getByRole('group', { name: question })
      .getByRole('radio', { name: answers[index], exact: true })
      .check();
  }
  for (const tag of tags) await panel.getByRole('checkbox', { name: tag }).check();
  await expect(panel.getByRole('textbox')).toHaveCount(0);
  const sent = online ? feedbackRequest(device) : null;
  await send.click();
  await expect(
    device.getByRole('main').getByText(/Danke, eure Rückmeldung ist gespeichert/),
  ).toBeVisible();
  return sent ? await sent : null;
}

async function feedbackRequest(device: Page) {
  const request = await device.waitForRequest(
    (entry) => entry.url().endsWith('/workshop-feedback') && entry.method() === 'POST',
  );
  return request.postDataJSON() as Record<string, unknown>;
}

/** Alle Einträge aller Speicher der App in IndexedDB als Text */
function readIndexedDb(page: Page) {
  return page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const request = indexedDB.open('gartway-quest');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const names = [...db.objectStoreNames];
          const tx = db.transaction(names);
          const all: Record<string, unknown> = {};
          for (const name of names) {
            const read = tx.objectStore(name).getAll();
            read.onsuccess = () => (all[name] = read.result);
          }
          tx.oncomplete = () => resolve(JSON.stringify(all));
        };
      }),
  );
}

test('Werkstatt-Modus an: zwei Spiele bewerten, entscheiden, Änderungsbericht herunterladen', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const teacher = await open(browser, baseURL);
  const device = await open(browser, baseURL);
  const code = await teacherWithCopy(teacher);
  await teacher.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
  await teacher.getByRole('switch', { name: 'Werkstatt-Modus' }).click();
  await teacher.getByRole('button', { name: 'Freigabe speichern' }).click();
  await expect(teacher.getByRole('main').getByText('Freigabe gespeichert.')).toBeVisible();

  await joinCopy(device, code, 'Wanderfalke');
  await playEstimate(device);
  const first = await rate(device, ['Viel', 'Passend', 'Ja'], ['Bild hilft']);
  await checkAccessibility(device);
  // Das zweite Spiel ohne Netz: die Rückmeldung wartet auf dem Gerät
  await playTimeline(device);
  await device.context().setOffline(true);
  await rate(device, ['Etwas', 'Zu schwer', 'Teils'], ['Aufgabe unklar'], false);
  await expect(
    device.getByRole('main').getByText(/geht beim nächsten Abgleich an den Server/),
  ).toBeVisible();
  const { meta } = JSON.parse(await readIndexedDb(device)) as {
    meta: Array<{ key: string; value: string }>;
  };
  const pending = meta.filter((row) => row.key.startsWith('workshop/'));
  expect(pending).toHaveLength(1);
  // Auch auf dem Gerät liegt die Rückmeldung ohne Gruppe, Rolle oder Uhrzeit
  expect(Object.keys(JSON.parse(pending[0]!.value) as object).sort()).toEqual(FEEDBACK_KEYS);
  const delivered = feedbackRequest(device);
  await device.context().setOffline(false);
  const second = await delivered;

  for (const body of [first!, second]) expect(Object.keys(body).sort()).toEqual(FEEDBACK_KEYS);
  expect(first).toMatchObject({ taskId: estimate.id, fun: 3, difficulty: 2, understandable: 3 });
  expect(second).toMatchObject({ taskId: timeline.id, tags: ['task-unclear'] });
  await expect(device.locator('.sync-flag__button')).toContainText('Abgeglichen', {
    timeout: 20_000,
  });
  // Nach dem Abgleich liegt auf dem Gerät keine Rückmeldung mehr
  expect(await readIndexedDb(device)).not.toContain('workshop/');

  await teacher.goto('/lehrkraefte/werkstatt');
  await expect(teacher.getByRole('heading', { level: 1, name: 'Werkstatt' })).toBeVisible();
  await expect(teacher.locator('.workshop-section__count')).toContainText('2 Rückmeldungen');
  const formats = teacher.locator('.workshop-formats');
  await expect(formats.getByRole('row', { name: /Schätzfrage/ })).toContainText('1 von 1');
  await expect(formats.getByRole('row', { name: /Zeitstrahl/ })).toBeVisible();
  const card = teacher.locator('.workshop-task', { hasText: timeline.title.standard });
  await expect(card).toContainText('Aufgabe unklar (1)');
  await card.getByRole('radio', { name: 'Ändern' }).check();
  await card
    .getByLabel('Was ändert sich am Spiel?')
    .fill('Die Rückmeldung nennt die Karten, die man verschiebt.');
  await card.getByLabel('Geänderter Stand').fill('9.9.0');
  await card.getByRole('button', { name: 'Entscheidung speichern' }).click();
  await expect(card.getByText('Entscheidung gespeichert.')).toBeVisible();
  await expect(teacher.getByText('Musterablauf', { exact: true })).toBeVisible();
  await checkAccessibility(teacher);

  const markdownDownload = teacher.waitForEvent('download');
  await teacher.getByRole('link', { name: 'Als Markdown herunterladen' }).click();
  const markdown = await markdownDownload;
  expect(markdown.suggestedFilename()).toBe('aenderungsbericht.md');
  const report = await downloadText(markdown);
  expect(report).toContain('# Änderungsbericht der Werkstatt');
  expect(report).toContain(
    `| Bastei, ${estimate.title.standard} | Schätzfrage | 1 Rückmeldung. Spaß: 0 wenig, 0 etwas, 1 viel. Schwierigkeit: 0 zu leicht, 1 passend, 0 zu schwer. Verständlich: 0 nein, 0 teils, 1 ja. Stichworte: Bild hilft (1). | Noch offen | – | – | Kein Nachtest vorgesehen. |`,
  );
  expect(report).toContain(
    `| Bastei, ${timeline.title.standard} | Zeitstrahl | 1 Rückmeldung. Spaß: 0 wenig, 1 etwas, 0 viel. Schwierigkeit: 0 zu leicht, 0 passend, 1 zu schwer. Verständlich: 0 nein, 1 teils, 0 ja. Stichworte: Aufgabe unklar (1). | Ändern | Die Rückmeldung nennt die Karten, die man verschiebt. | 9.9.0 | Noch nicht nachgetestet. Der Stand 9.9.0 hat noch keine Rückmeldung. |`,
  );
  expect(report).not.toContain('Wanderfalke');
  expect(report).not.toContain('Biber');

  const csvDownload = teacher.waitForEvent('download');
  await teacher.getByRole('link', { name: 'Als CSV herunterladen' }).click();
  const csv = await downloadText(await csvDownload);
  const lines = csv.trimEnd().split('\r\n');
  expect(lines[0]).toBe(
    'Spielversion,Aufgabe,Kennung der Aufgabe,Format,Befund,Entscheidung,Änderung,Geänderter Stand,Ergebnis des Nachtests',
  );
  expect(lines).toHaveLength(3);
  expect(lines[2]).toContain(`,${timeline.id},Zeitstrahl,`);
  // Felder mit Komma stehen nach RFC 4180 in Anführungszeichen
  expect(lines[2]).toContain(
    ',Ändern,"Die Rückmeldung nennt die Karten, die man verschiebt.",9.9.0,Noch nicht nachgetestet.',
  );
});

test('Werkstatt-Modus aus: keine Rückmeldung, weder in IndexedDB noch in einer Anfrage', async ({
  browser,
  baseURL,
}) => {
  const teacher = await open(browser, baseURL);
  const device = await open(browser, baseURL);
  const code = await teacherWithCopy(teacher);
  const requests: string[] = [];
  device.on('request', (request) => requests.push(`${request.url()} ${request.postData() ?? ''}`));

  await joinCopy(device, code, 'Wanderfalke');
  await playEstimate(device);
  await playTimeline(device);
  await expect(device.getByText('Werkstatt: Wie war dieses Spiel?')).toHaveCount(0);
  await expect(device.locator('.sync-flag__button')).toContainText('Abgeglichen', {
    timeout: 20_000,
  });

  const stored = await readIndexedDb(device);
  expect(stored).toContain('"workshopMode":false');
  expect(stored).not.toContain('workshop/');
  const sent = requests.join('\n');
  expect(sent).toContain('/api/v1/groups/');
  expect(sent).not.toContain('workshop-feedback');
  expect(sent).not.toMatch(/"understandable"|"fun":/);
});

test('Bewertungsbogen: Spielversion, je Aufgabe Ankreuzfragen, druckbar als PDF', async ({
  page,
  browserName,
}, testInfo) => {
  await page.addInitScript(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed += 1;
    };
  });
  await page.goto('/lehrkraefte/werkstatt');
  await page.getByRole('link', { name: 'Bewertungsbogen' }).click();
  const sheet = page.getByRole('article', { name: 'Bewertungsbogen zum Drucken' });
  const version = JSON.parse(
    readFileSync(new URL('../content/was-ist-saechsisch/quest.json', import.meta.url), 'utf8'),
  ) as { version: string };
  await expect(sheet).toContainText(`Spielversion${version.version}`);
  await expect(sheet.locator('.workshop-sheet__task')).toHaveCount(16);
  await page.getByRole('checkbox', { name: /^Freiberg/ }).uncheck();
  await expect(sheet.locator('.workshop-sheet__task')).toHaveCount(11);
  const task = sheet.locator('.workshop-sheet__task', { hasText: timeline.title.standard });
  await expect(task).toContainText('Bastei, Zeitstrahl');
  for (const text of [
    'Wie schwer war es?',
    'Zu leicht',
    'Passend',
    'Zu schwer',
    'Hilfe gebraucht',
  ]) {
    await expect(task).toContainText(text);
  }
  // Kein Feld für Namen: auf dem Bogen gibt es nichts zum Eintragen außer dem Datum
  await expect(sheet.locator('input, textarea')).toHaveCount(0);
  await expect(sheet.locator('.workshop-sheet__line')).toHaveCount(1);
  await checkAccessibility(page);
  await page.getByRole('button', { name: 'Drucken oder als PDF speichern' }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.teacher-header')).toBeHidden();
  await expect(page.locator('.teacher-banner')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Bewertungsbogen' })).toBeHidden();
  await expect(page.getByRole('group', { name: 'Orte auf dem Bogen' })).toBeHidden();
  const picture = testInfo.outputPath(`bewertungsbogen-druck-${browserName}.png`);
  await page.screenshot({ path: picture, fullPage: true });
  keep(picture);
  if (browserName === 'chromium') {
    const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true });
    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) ?? [];
    expect(pages.length).toBeGreaterThanOrEqual(2);
    const file = testInfo.outputPath('bewertungsbogen.pdf');
    writeFileSync(file, pdf);
    keep(file);
  }
});
