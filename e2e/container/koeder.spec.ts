import { execFileSync } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { expect, test, type APIResponse, type Page } from '@playwright/test';
import { prepareFinalState } from '../helpers/final-state.ts';
import { placeGames, solveGame } from '../helpers/solve.ts';

/**
 * Köder-Test gegen den laufenden Container. Ein eindeutiger Köderwert
 * wird frei gewählter Gruppenname, das zufällige Pseudonym der Lehrkraft der
 * zweite. Die Gruppe spielt die Bastei, gibt Werkstatt-Rückmeldungen und
 * reicht ein Bild ein, die Lehrkraft gibt es frei. Danach darf keiner der
 * Werte in Protokollen, Fehlerausgaben, der Bildbeitrags-Schnittstelle,
 * Metadaten, Exporten, dem Übergabepaket oder im Datenbankabzug ohne `group`
 * und `teacher` stehen.
 */

/** Buchstaben, die in Kennungen, Hashes und Base64-Text kaum gehäuft vorkommen */
const LETTERS = 'kqxzwvjy';
const token = Array.from({ length: 14 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
const GROUP_BAIT = `Köder ${token}`;

function compose(args: string[]): string {
  return execFileSync('docker', ['compose', ...args], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
}

/** Wie compose, aber mit Binärausgabe, etwa für ein ZIP */
function composeBytes(args: string[]): Buffer {
  return execFileSync('docker', ['compose', ...args], {
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
}

function sql(query: string): string {
  return compose([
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
  ]).trim();
}

/** Fundstellen eines Köders in einem Text oder Binärinhalt */
function hits(haystack: string | Buffer, needles: string[]): string[] {
  const text = typeof haystack === 'string' ? haystack : haystack.toString('latin1');
  const bytes = typeof haystack === 'string' ? Buffer.from(haystack) : haystack;
  return needles.filter(
    (needle) =>
      text.includes(needle) ||
      bytes.includes(Buffer.from(needle, 'utf8')) ||
      text.toLowerCase().includes(needle.toLowerCase()),
  );
}

async function body(response: APIResponse) {
  return { status: response.status(), bytes: await response.body() };
}

async function rateIfAsked(device: Page) {
  const panel = device.getByRole('region', { name: 'Werkstatt: Wie war dieses Spiel?' });
  await expect(panel).toBeVisible();
  for (const [question, answer] of [
    ['Wie viel Spaß hat es gemacht?', 'Viel'],
    ['Wie schwer war es?', 'Passend'],
    ['War klar, was zu tun ist?', 'Ja'],
  ] as const) {
    await panel
      .getByRole('group', { name: question })
      .getByRole('radio', { name: answer, exact: true })
      .check();
  }
  await panel.getByRole('checkbox', { name: 'Gern noch mal' }).check();
  await panel.getByRole('button', { name: 'Rückmeldung senden' }).click();
  await expect(
    device.getByRole('main').getByText(/Danke, eure Rückmeldung ist gespeichert/),
  ).toBeVisible();
}

test('Köder-Test: Gruppenname und Pseudonym tauchen nirgends außerhalb ihrer Tabellen auf', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(240_000);
  const teacher = await (await browser.newContext({ baseURL, locale: 'de-DE' })).newPage();
  const device = await (
    await browser.newContext({ baseURL, locale: 'de-DE', viewport: { width: 1180, height: 820 } })
  ).newPage();

  // Lehrkraft: eigene Kopie, Lerngruppe mit Werkstatt-Modus, Gruppe mit dem Köder als freiem Namen
  await teacher.goto('/lehrkraefte');
  await teacher.getByRole('button', { name: 'Selbst ausprobieren' }).click();
  await expect(teacher.getByRole('heading', { name: 'Eure eigene Kopie' })).toBeVisible();
  await teacher.getByRole('link', { name: 'Lerngruppen', exact: true }).click();
  await teacher.getByRole('link', { name: 'Neue Lerngruppe' }).click();
  await teacher.getByLabel('Bezeichnung der Lerngruppe').fill('Klasse 4b');
  await teacher.getByRole('checkbox', { name: /Bastei/ }).check();
  await teacher.getByRole('switch', { name: 'Werkstatt-Modus' }).click();
  await teacher
    .getByRole('checkbox', { name: /Die Einwilligungen der Erziehungsberechtigten liegen vor/ })
    .check();
  await teacher.getByRole('button', { name: 'Lerngruppe anlegen' }).click();
  await expect(teacher.getByRole('heading', { level: 1, name: 'Klasse 4b' })).toBeVisible();
  await teacher.getByLabel('Oder ein eigener Name').fill(GROUP_BAIT);
  await teacher.getByRole('button', { name: 'Anlegen', exact: true }).click();
  await teacher.getByRole('button', { name: 'Name ist neutral, speichern' }).click();
  await expect(teacher.getByRole('rowheader', { name: new RegExp(token) })).toBeVisible();
  await teacher.getByRole('link', { name: 'Freigabe und Beitreten' }).click();
  const code = (await teacher.locator('.teacher-join__code').textContent())!.trim();
  const pseudonym = sql(
    `select t.subject from teacher t join workspace w on w.owner_id = t.id join class_session c on c.workspace_id = w.id where c.class_code = '${code}'`,
  );
  expect(pseudonym).toMatch(/^demo-[0-9a-f-]{36}$/);
  const needles = [GROUP_BAIT, token, pseudonym, pseudonym.slice('demo-'.length)];

  // Gruppe: beitreten, alle Spiele der Bastei, zwei Rückmeldungen im Werkstatt-Modus
  await device.goto(`/beitreten?code=${code}`);
  await device.getByRole('button', { name: 'Code prüfen' }).click();
  await device.getByRole('radio', { name: GROUP_BAIT, exact: true }).check();
  await device.getByRole('button', { name: 'Weiter' }).click();
  await device.getByRole('radio', { name: 'Biber' }).check();
  await device.getByRole('button', { name: 'Beitreten' }).click();
  await expect(
    device.getByRole('heading', { name: `Ihr seid Gruppe ${GROUP_BAIT}` }),
  ).toBeVisible();
  for (const [index, game] of placeGames('bastei').entries()) {
    await device.goto(`/ort/bastei/${game.id}`);
    await solveGame(device, game);
    if (index < 2) await rateIfAsked(device);
  }
  await expect(device.locator('.sync-flag__button')).toContainText('Abgeglichen', {
    timeout: 30_000,
  });

  // Bild aus dem vorbereiteten Finalstand, die Lehrkraft gibt es frei
  await device.goto('/studio');
  await prepareFinalState(device);
  await device.getByRole('button', { name: 'Bild einreichen' }).click();
  await device
    .getByRole('dialog', { name: 'Bild einreichen?' })
    .getByRole('button', { name: 'Jetzt einreichen' })
    .click();
  await expect(device.getByRole('main').getByText('Euer Bild ist eingereicht.')).toBeVisible();
  await teacher.reload();
  await teacher.getByRole('link', { name: 'Bildbeiträge' }).click();
  await teacher
    .getByRole('button', { name: `Freigeben Bild der Gruppe ${GROUP_BAIT}`, exact: true })
    .click();
  await expect(teacher.getByText('Freigegeben', { exact: true })).toBeVisible();

  // Gegenprobe: Der Köder ist dort angekommen, wo er hingehört
  expect(sql(`select count(*) from "group" where name = '${GROUP_BAIT}'`)).toBe('1');
  expect(sql(`select count(*) from teacher where subject = '${pseudonym}'`)).toBe('1');
  const groupId = sql(`select id from "group" where name = '${GROUP_BAIT}'`);
  const events = Number(sql(`select count(*) from group_event where group_id = '${groupId}'`));
  expect(events).toBeGreaterThan(5);
  expect(Number(sql('select count(*) from workshop_feedback'))).toBeGreaterThanOrEqual(2);

  // Gegenprobe der Suche selbst: In den eigenen Tabellen findet sie beide Köder.
  expect(hits(sql('select name from "group"'), needles)).toContain(GROUP_BAIT);
  expect(hits(sql('select subject from teacher'), needles)).toContain(pseudonym);

  const found: Record<string, string[]> = {};
  const search = (where: string, haystack: string | Buffer) => {
    const list = hits(haystack, needles);
    if (list.length > 0) found[where] = list;
  };
  /** ZIP-Einträge sind meist komprimiert, deshalb wird jeder Eintrag einzeln durchsucht */
  const searchZip = (where: string, zip: Buffer) => {
    search(where, zip);
    for (const [path, bytes] of Object.entries(unzipSync(new Uint8Array(zip)))) {
      search(`${where} ${path}`, Buffer.from(bytes));
    }
  };

  // Bildbeitrags-Schnittstelle, Metadaten und Exporte
  const overview = (await (await teacher.request.get('/api/v1/teacher/workspace')).json()) as {
    session: { workspace: { galleryKey: string } };
    classes: Array<{ label: string; contributions: Array<{ id: string; state: string }> }>;
  };
  const wall = overview.session.workspace.galleryKey;
  const contribution = overview.classes.find((entry) => entry.label === 'Klasse 4b')!
    .contributions[0]!;
  expect(contribution.state).toBe('released');
  const publicApi = {
    liste: `/api/v1/contributions?wand=${wall}`,
    metadaten: `/api/v1/contributions/${contribution.id}.json`,
    png: `/api/v1/contributions/${contribution.id}.png`,
    webp: `/api/v1/contributions/${contribution.id}.webp`,
    zip: `/api/v1/contributions/export.zip?wand=${wall}`,
  };
  for (const [name, path] of Object.entries(publicApi)) {
    const response = await body(await device.request.get(path));
    expect(response.status, name).toBe(200);
    if (name === 'zip') searchZip(`Schnittstelle ${name}`, response.bytes);
    else search(`Schnittstelle ${name}`, response.bytes);
  }
  for (const extension of ['md', 'csv']) {
    const response = await body(
      await teacher.request.get(`/api/v1/teacher/workshop/report.${extension}`),
    );
    expect(response.status).toBe(200);
    search(`Änderungsbericht ${extension}`, response.bytes);
  }

  // Fehlerausgaben, auch wenn der Köder in der Anfrage steht
  const csrf = (
    (await (await teacher.request.get('/api/v1/teacher/workspace')).json()) as {
      session: { csrfToken: string };
    }
  ).session.csrfToken;
  const classId = sql(`select id from class_session where class_code = '${code}'`);
  const headers = { 'x-csrf-token': csrf };
  const errors = {
    doppelt: await teacher.request.post(`/api/v1/teacher/classes/${classId}/groups`, {
      headers,
      data: { name: GROUP_BAIT, freeNameConfirmed: true },
    }),
    ungueltig: await teacher.request.patch(`/api/v1/teacher/groups/${groupId}`, {
      headers,
      data: { name: `${GROUP_BAIT}<>`, freeNameConfirmed: true },
    }),
    unbekannteKlasse: await device.request.get(
      `/api/v1/classes/${token.slice(0, 6).toUpperCase()}`,
    ),
    falscheEreignisse: await device.request.post(`/api/v1/groups/${groupId}/events`, {
      headers: { authorization: `Bearer ${token}` },
      data: { events: [{ id: token, type: 'E1', group: GROUP_BAIT }] },
    }),
    falscherBeitrag: await device.request.get(`/api/v1/contributions/${token}.png`),
  };
  for (const [name, response] of Object.entries(errors)) {
    expect(response.status(), name).toBeGreaterThanOrEqual(400);
    search(`Fehlerausgabe ${name}`, await response.body());
  }

  // Scheitert ein Schreiben in der Datenbank, antwortet die API mit 500. Ins
  // Protokoll kommen nur Fehlercode, Routenmuster und eine feste Meldung.
  sql(
    `create function koeder_schreiben_scheitert() returns trigger language plpgsql as $$ begin raise exception 'Schreiben abgelehnt'; end $$`,
  );
  sql(
    'create trigger koeder_schreiben_scheitert before insert or update on "group" for each row execute function koeder_schreiben_scheitert()',
  );
  try {
    const failed = {
      anlegen: await teacher.request.post(`/api/v1/teacher/classes/${classId}/groups`, {
        headers,
        data: { name: `${GROUP_BAIT} neu`, freeNameConfirmed: true },
      }),
      umbenennen: await teacher.request.patch(`/api/v1/teacher/groups/${groupId}`, {
        headers,
        data: { name: `${GROUP_BAIT} neu`, freeNameConfirmed: true },
      }),
    };
    for (const [name, response] of Object.entries(failed)) {
      expect(response.status(), name).toBe(500);
      search(`Fehlerausgabe 500 ${name}`, await response.body());
    }
  } finally {
    sql('drop trigger if exists koeder_schreiben_scheitert on "group"');
    sql('drop function if exists koeder_schreiben_scheitert()');
  }

  // Beendet die Datenbank die Verbindungen von API und Demo-Dienst, etwa bei
  // einem Neustart, laufen beide weiter und bauen neue Verbindungen auf.
  const restarts = () =>
    ['api', 'demo'].map((service) =>
      execFileSync(
        'docker',
        ['inspect', '-f', '{{.RestartCount}}', compose(['ps', '-q', service]).trim()],
        { encoding: 'utf8' },
      ).trim(),
    );
  const restartsBefore = restarts();
  const terminated = sql(
    `select count(pg_terminate_backend(pid)) from pg_stat_activity where usename = 'gartway_quest' and pid <> pg_backend_pid()`,
  );
  expect(Number(terminated)).toBeGreaterThan(0);
  await expect
    .poll(async () => (await device.request.get('/health/ready')).status(), { timeout: 30_000 })
    .toBe(200);
  expect((await teacher.request.get('/api/v1/teacher/workspace')).status()).toBe(200);
  expect(restarts()).toEqual(restartsBefore);

  // Übergabepaket. Besucherkopien gehören nicht hinein, deshalb wird diese Kopie dafür zur Schule.
  sql(`update workspace set kind = 'school' where gallery_key = '${wall}'`);
  const handover = composeBytes([
    'exec',
    '-T',
    'api',
    'node',
    'apps/api/dist/cli.js',
    'export:uebergabe',
    '-',
  ]);
  const packaged = unzipSync(new Uint8Array(handover));
  const manifest = JSON.parse(strFromU8(packaged['manifest.json']!)) as {
    beitraege: Array<{ id: string }>;
  };
  expect(manifest.beitraege.map((entry) => entry.id)).toContain(contribution.id);
  searchZip('Übergabepaket', handover);
  // Für den Import in eine leere Instanz im zweiten Teil der Prüfung
  if (process.env.HANDOVER_FILE) writeFileSync(process.env.HANDOVER_FILE, handover);

  // Protokolle aller Container. API und Demo-Dienst nennen weder Klassencode
  // noch Kennungen und schreiben nur JSON-Zeilen.
  for (const service of ['api', 'web', 'db', 'demo']) {
    const log = compose(['logs', '--no-color', '--no-log-prefix', service]);
    search(`Protokoll ${service}`, log);
    if (service === 'api' || service === 'demo') {
      const ids = [code, classId, groupId].filter((value) => log.includes(value));
      if (ids.length > 0) found[`Kennungen im Protokoll ${service}`] = ids;
    }
    if (service === 'api' || service === 'demo') {
      const plain = log.split('\n').filter((line) => {
        if (line.trim() === '') return false;
        try {
          JSON.parse(line);
          return false;
        } catch {
          return true;
        }
      });
      if (plain.length > 0) found[`Zeilen ohne JSON im Protokoll ${service}`] = plain.slice(0, 5);
    }
  }

  // Datenbankabzug ohne die Tabellen group und teacher
  const dump = compose([
    'exec',
    '-T',
    'db',
    'pg_dump',
    '-U',
    'gartway_quest',
    '-d',
    'gartway_quest',
    '--exclude-table=public.group',
    '--exclude-table=public.teacher',
  ]);
  expect(dump).toContain('COPY public.group_event');
  expect(dump).toContain('COPY public.workshop_feedback');
  expect(dump).not.toMatch(/COPY public\."?group"? /);
  expect(dump).not.toMatch(/COPY public\.teacher /);
  search('Datenbankabzug', dump);

  expect(found).toEqual({});
});
