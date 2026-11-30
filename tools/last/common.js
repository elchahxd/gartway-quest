// Gemeinsame Bausteine der Lasttests mit k6 (https://k6.io).
// Aufruf, Voraussetzungen und Ergebnisse stehen in docs/leistung.md.
//
// Eine Sitzung ist ein Gerät einer Gruppe: Es lädt Seite und Inhaltspaket, tritt mit dem
// Klassencode bei, gleicht in festem Takt Ereignisse ab und reicht einmal eine Collage ein.
// Lehrkräfte rufen die laufende Übersicht ihrer Lerngruppen ab. Jede Lerngruppe kommt von
// einer eigenen Schuladresse, gesetzt über X-Forwarded-For. Damit die API diese Angabe
// übernimmt, braucht die geprüfte Instanz PROXY_HOPS=2, und der Lastgenerator muss für
// Caddy ein vertrauenswürdiger Proxy sein (privates Netz). Sonst kämen alle Beitritte von
// einer Adresse und liefen in die Begrenzung von 20 je Minute.
//
// Umgebungsvariablen:
//   BASE_URL             Adresse der Instanz (http://localhost:8080)
//   SESSIONS             gleichzeitige Geräte (Voreinstellung je Lauf)
//   DURATION, RAMP_UP    Dauer des Laufs und des Anstiegs, etwa 45m und 5m
//   INTERVAL             Sekunden zwischen zwei Abgleichen eines Geräts (45)
//   TEACHER_INTERVAL     Sekunden zwischen zwei Abrufen der Übersicht (15)
//   GROUPS_PER_CLASS     Gruppen je Lerngruppe (8)
//   CLASSES_PER_TEACHER  Lerngruppen je Lehrkraft (5)

import crypto from 'k6/crypto';
import exec from 'k6/execution';
import http from 'k6/http';
import { check, fail, sleep } from 'k6';

export const BASE_URL = (__ENV.BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
const GROUPS_PER_CLASS = Number(__ENV.GROUPS_PER_CLASS || 8);
const CLASSES_PER_TEACHER = Number(__ENV.CLASSES_PER_TEACHER || 5);
const INTERVAL = Number(__ENV.INTERVAL || 45);
const TEACHER_INTERVAL = Number(__ENV.TEACHER_INTERVAL || 15);

/** Namen aus der Vorschlagsliste der App (GROUP_NAME_SUGGESTIONS) */
export const GROUP_NAMES = [
  'Luchs',
  'Fischotter',
  'Eisvogel',
  'Feuersalamander',
  'Wanderfalke',
  'Biber',
  'Dachs',
  'Igel',
  'Specht',
  'Uhu',
  'Laubfrosch',
  'Hirschkäfer',
];
/** Figuren der Gruppen (GROUP_FIGURES) */
export const FIGURES = [
  'luchs',
  'fischotter',
  'eisvogel',
  'feuersalamander',
  'wanderfalke',
  'biber',
];
/** Sechs bekannte Items, sortiert, für die Collage (ITEM_GRAPHICS) */
export const ITEMS = [
  'bastei-fernglas',
  'bastei-kiefernzweig',
  'bastei-kletterseil',
  'bastei-sandstein',
  'bastei-steinbogen',
  'bautzen-chronik',
];
/** Stand von Grafik und Renderer (GRAPHICS_VERSION, RENDERER_VERSION) */
export const VERSIONS = { graphics: 2, renderer: 1 };

/**
 * Wie viele Lehrkräfte und Lerngruppen eine Last mit `sessions` Geräten braucht. Ein Gerät
 * wählt seine Gruppe nach der Nummer seines virtuellen Nutzers, die über beide Szenarien
 * zählt. Deshalb gibt es so viele Gruppen wie Geräte und Lehrkräfte zusammen.
 */
export function sizing(sessions) {
  const teachers = Math.ceil(Math.ceil(sessions / GROUPS_PER_CLASS) / CLASSES_PER_TEACHER) + 1;
  const classes = Math.ceil((sessions + teachers) / GROUPS_PER_CLASS);
  if (teachers * CLASSES_PER_TEACHER < classes) fail('Zu wenige Lehrkräfte für die Lerngruppen');
  if (GROUPS_PER_CLASS > GROUP_NAMES.length) fail('GROUPS_PER_CLASS ist zu groß');
  return { teachers, classes };
}

/** Zeitlich sortierbare Kennung nach RFC 9562, Version 7 */
export function uuidv7() {
  const bytes = new Uint8Array(crypto.randomBytes(16));
  let ms = Date.now();
  for (let index = 5; index >= 0; index -= 1) {
    bytes[index] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const schoolAddress = (classIndex) =>
  `10.${Math.floor(classIndex / 250) + 1}.${classIndex % 250}.10`;
const teacherAddress = (teacherIndex) => `10.250.${teacherIndex % 250}.20`;
const jitter = (base) => base * (2 / 3 + Math.random() * (2 / 3));

/**
 * Jede Anfrage einer Lehrkraft bekommt einen leeren Cookie-Speicher und die Sitzung
 * ausdrücklich. Sonst schickte k6 bei der nächsten Anmeldung das Cookie der vorigen
 * Lehrkraft mit, und deren Kopie würde ersetzt.
 */
const noJar = () => new http.CookieJar();

/** POST mit JSON als Lehrkraft, mit Sitzung, CSRF-Merkmal und Adresse */
function postAsTeacher(account, path, body) {
  return http.post(`${BASE_URL}${path}`, JSON.stringify(body), {
    jar: noJar(),
    headers: {
      'content-type': 'application/json',
      cookie: account.cookie,
      'x-csrf-token': account.csrf,
      'x-forwarded-for': account.address,
    },
    tags: { kind: 'setup' },
  });
}

/** Inhaltspaket wie die App: erst das Verzeichnis, dann die Datei */
function loadPackage(address) {
  const params = { headers: { 'x-forwarded-for': address }, tags: { kind: 'static' } };
  const index = http.get(`${BASE_URL}/pakete/index.json`, params);
  check(index, { 'Paketverzeichnis 200': (r) => r.status === 200 });
  const entry = index.json('packages.0');
  const pkg = http.get(`${BASE_URL}/${entry.file}`, params);
  check(pkg, { 'Inhaltspaket 200': (r) => r.status === 200 });
  return pkg.json();
}

/**
 * Legt Lehrkräfte (je eine Besucherkopie), Lerngruppen mit allen Orten und Gruppen an.
 * Gibt Gruppen mit Klassencode und Schuladresse und die Sitzungen der Lehrkräfte zurück.
 */
export function prepare(sessions) {
  const { teachers, classes } = sizing(sessions);
  const pkg = loadPackage(teacherAddress(0));
  const placeIds = pkg.places.map((place) => place.id);
  const accounts = [];
  const groups = [];
  for (let teacher = 0; teacher < teachers; teacher += 1) {
    const address = teacherAddress(teacher);
    const signIn = http.post(`${BASE_URL}/api/v1/teacher/sign-in`, null, {
      jar: noJar(),
      headers: { 'x-forwarded-for': address },
      tags: { kind: 'setup' },
    });
    if (signIn.status !== 200) fail(`Anmeldung ${teacher}: ${signIn.status} ${signIn.body}`);
    const account = {
      cookie: `gq_lehrkraft=${signIn.cookies.gq_lehrkraft[0].value}`,
      csrf: signIn.json('session.csrfToken'),
      address,
      classes: [],
    };
    for (let index = teacher; index < classes; index += teachers) {
      const created = postAsTeacher(account, '/api/v1/teacher/classes', {
        label: `Lasttest ${index + 1}`,
        questId: pkg.id,
        placeIds,
        timeBudget: 'project_day',
        classroomVariant: false,
        workshopMode: false,
        coreTargetGroup: true,
        consentConfirmed: true,
      });
      if (created.status !== 201) fail(`Lerngruppe ${index}: ${created.status} ${created.body}`);
      const classId = created.json('id');
      for (let slot = 0; slot < GROUPS_PER_CLASS; slot += 1) {
        const group = postAsTeacher(account, `/api/v1/teacher/classes/${classId}/groups`, {
          name: GROUP_NAMES[slot],
        });
        if (group.status !== 201) fail(`Gruppe ${index}/${slot}: ${group.status} ${group.body}`);
      }
      account.classes.push(classId);
    }
    const workspace = http.get(`${BASE_URL}/api/v1/teacher/workspace`, {
      jar: noJar(),
      headers: { cookie: account.cookie, 'x-forwarded-for': address },
      tags: { kind: 'setup' },
    });
    for (const learningGroup of workspace.json('classes')) {
      if (!account.classes.includes(learningGroup.id)) continue;
      const index = Number(learningGroup.label.replace('Lasttest ', '')) - 1;
      for (const group of learningGroup.groups) {
        groups.push({
          id: group.id,
          classIndex: index,
          code: learningGroup.classCode,
          address: schoolAddress(index),
        });
      }
    }
    accounts.push(account);
  }
  groups.sort((a, b) => a.classIndex - b.classIndex || a.id.localeCompare(b.id));
  return { accounts, groups, quest: { id: pkg.id, version: pkg.version } };
}

/** Stationen mit ihrem ersten Minispiel aus dem Inhaltspaket */
function stationsOf(pkg) {
  const stations = [];
  for (const place of pkg.places) {
    for (const station of place.stations) {
      const games = station.minigames.map((game) => game.id);
      stations.push({ placeId: place.id, stationId: station.id, taskId: games[0] ?? station.id });
    }
  }
  return stations;
}

/** Ereignisse für eine bearbeitete Station, wie die App sie bildet */
function stationEvents(questId, target, offline) {
  const now = Date.now();
  const at = (secondsAgo) => new Date(now - secondsAgo * 1000).toISOString();
  const station = { questId, placeId: target.placeId, stationId: target.stationId };
  const task = { ...station, taskId: target.taskId };
  const events = [
    { id: uuidv7(), occurredAt: at(400), ...station, type: 'E1', phase: 'started' },
    { id: uuidv7(), occurredAt: at(300), ...task, type: 'E5', level: 'hint' },
    { id: uuidv7(), occurredAt: at(240), ...task, type: 'E6', changed: true },
    { id: uuidv7(), occurredAt: at(200), ...task, type: 'E3', attempts: 2 },
    { id: uuidv7(), occurredAt: at(200), ...task, type: 'E4', steps: ['schaetzen', 'hinweis'] },
    {
      id: uuidv7(),
      occurredAt: at(150),
      ...task,
      type: 'E7',
      inputs: { navigation: 4, protocol: 2, research: 1 },
    },
    { id: uuidv7(), occurredAt: at(150), ...task, type: 'E8', used: true },
    { id: uuidv7(), occurredAt: at(60), ...station, type: 'E9', activeSeconds: 312 },
    { id: uuidv7(), occurredAt: at(60), ...station, type: 'E2', status: 'completed' },
    { id: uuidv7(), occurredAt: at(60), ...station, type: 'E1', phase: 'completed' },
  ];
  if (offline) {
    events.push({
      id: uuidv7(),
      occurredAt: at(0),
      questId,
      type: 'E10',
      offlineFrom: at(420),
      offlineUntil: at(5),
      queuedEvents: events.length,
    });
  }
  return events;
}

/** Zustand des Geräts in diesem virtuellen Nutzer */
let device = null;

function join(data) {
  const group = data.groups[exec.vu.idInTest - 1];
  if (!group) fail(`Keine Gruppe für Nutzer ${exec.vu.idInTest}`);
  const asset = { headers: { 'x-forwarded-for': group.address }, tags: { kind: 'static' } };
  const page = http.get(`${BASE_URL}/`, asset);
  check(page, { 'Seite 200': (r) => r.status === 200 });
  for (const file of page.body.match(/\/assets\/[^"]+\.(?:js|css)/g) ?? []) {
    http.get(`${BASE_URL}${file}`, { ...asset, tags: { kind: 'static', name: 'asset' } });
  }
  const pkg = loadPackage(group.address);
  http.get(`${BASE_URL}/api/v1/classes/${group.code}`, {
    headers: { 'x-forwarded-for': group.address },
    tags: { kind: 'api', name: 'klassencode' },
  });
  const joined = http.post(
    `${BASE_URL}/api/v1/classes/${group.code}/groups/${group.id}/join`,
    JSON.stringify({ figure: FIGURES[group.id.charCodeAt(35) % FIGURES.length] }),
    {
      headers: { 'content-type': 'application/json', 'x-forwarded-for': group.address },
      tags: { kind: 'api', name: 'beitritt' },
    },
  );
  if (!check(joined, { 'Beitritt 200': (r) => r.status === 200 })) return null;
  return {
    group,
    token: joined.json('token'),
    stations: stationsOf(pkg),
    round: 0,
    submitted: false,
  };
}

/** Ein Durchlauf eines Geräts. Der erste Durchlauf tritt bei, jeder weitere gleicht ab. */
export function deviceIteration(data) {
  if (!device) {
    device = join(data);
    if (!device) {
      sleep(5);
      return;
    }
  }
  const { group, token } = device;
  const headers = {
    'content-type': 'application/json',
    authorization: `Bearer ${token}`,
    'x-forwarded-for': group.address,
  };
  const target = device.stations[device.round % device.stations.length];
  const batch = http.post(
    `${BASE_URL}/api/v1/groups/${group.id}/events`,
    JSON.stringify({ events: stationEvents(data.quest.id, target, device.round % 4 === 3) }),
    { headers, tags: { kind: 'api', name: 'ereignisse' } },
  );
  check(batch, {
    'Ereignisse 200': (r) => r.status === 200,
    'Ereignisse angenommen': (r) => r.status === 200 && r.json('accepted').length > 0,
  });
  if (device.round % 3 === 0) {
    const session = http.get(`${BASE_URL}/api/v1/groups/${group.id}/session`, {
      headers,
      tags: { kind: 'api', name: 'stand' },
    });
    check(session, { 'Stand 200': (r) => r.status === 200 });
  }
  if (!device.submitted && exec.scenario.progress >= 0.6) {
    const contribution = http.post(
      `${BASE_URL}/api/v1/groups/${group.id}/contributions`,
      JSON.stringify({
        id: uuidv7(),
        input: {
          questId: data.quest.id,
          itemIds: ITEMS,
          params: {
            arrangement: 'circle',
            size: 3,
            mood: 'kobalt',
            seed: Math.floor(Math.random() * 100_000),
          },
          versions: { content: data.quest.version, ...VERSIONS },
        },
      }),
      { headers, tags: { kind: 'api', name: 'bildbeitrag' } },
    );
    check(contribution, { 'Bildbeitrag 200': (r) => r.status === 200 });
    device.submitted = true;
  }
  device.round += 1;
  sleep(jitter(INTERVAL));
}

/** Eine Lehrkraft ruft reihum die laufende Übersicht ihrer Lerngruppen ab. */
export function teacherIteration(data) {
  const account = data.accounts[exec.vu.idInTest % data.accounts.length];
  const classId = account.classes[exec.vu.iterationInScenario % account.classes.length];
  const overview = http.get(`${BASE_URL}/api/v1/teacher/classes/${classId}/overview`, {
    jar: noJar(),
    headers: { cookie: account.cookie, 'x-forwarded-for': account.address },
    tags: { kind: 'teacher', name: 'uebersicht' },
  });
  check(overview, { 'Übersicht 200': (r) => r.status === 200 });
  sleep(jitter(TEACHER_INTERVAL));
}

/** Schwellen für beide Läufe. Ein Lauf gilt als bestanden, wenn alle halten. */
export const THRESHOLDS = {
  http_req_failed: ['rate<0.01'],
  checks: ['rate>0.99'],
  'http_req_duration{kind:api}': ['p(95)<800'],
  'http_req_duration{kind:static}': ['p(95)<800'],
  'http_req_duration{kind:teacher}': ['p(95)<1500'],
};

const toSeconds = (value) => {
  const match = /^(\d+)(s|m|h)$/.exec(value);
  if (!match) fail(`Dauer nicht lesbar: ${value}`);
  return Number(match[1]) * { s: 1, m: 60, h: 3600 }[match[2]];
};

/**
 * Optionen eines Laufs: Geräte steigen über RAMP_UP auf SESSIONS und bleiben bis DURATION,
 * Lehrkräfte rufen die ganze Zeit ihre Übersicht ab. Umgebungsvariablen überschreiben die
 * Voreinstellungen des Laufs.
 */
export function scenario(defaults) {
  const sessions = Number(__ENV.SESSIONS || defaults.sessions);
  const duration = __ENV.DURATION || defaults.duration;
  const rampUp = __ENV.RAMP_UP || defaults.rampUp;
  return {
    sessions,
    options: {
      setupTimeout: '10m',
      scenarios: {
        devices: {
          executor: 'ramping-vus',
          exec: 'devices',
          startVUs: 0,
          stages: [
            { duration: rampUp, target: sessions },
            { duration: `${toSeconds(duration) - toSeconds(rampUp)}s`, target: sessions },
          ],
          gracefulRampDown: '30s',
        },
        teachers: {
          executor: 'constant-vus',
          exec: 'teachers',
          vus: sizing(sessions).teachers,
          duration,
        },
      },
      thresholds: THRESHOLDS,
    },
  };
}
