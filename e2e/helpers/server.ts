import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import type { Page, TestInfo } from '@playwright/test';

/** Testklassen, die der Testserver anlegt (`apps/api/scripts/e2e-seed.ts`) */
export const CORE_CLASS = 'WEGTST';
export const OUTSIDE_CLASS = 'AUSSEN';
/** Kernzielgruppe mit allen Orten freigegeben */
export const FULL_CLASS = 'GANZES';
/** Werkstatt-Modus an */
export const WORKSHOP_CLASS = 'WERKST';

const NAMES = [
  'Luchs',
  'Fischotter',
  'Eisvogel',
  'Feuersalamander',
  'Wanderfalke',
  'Biber',
  'Dachs',
  'Igel',
  'Reh',
  'Eule',
  'Fuchs',
  'Specht',
  'Kobalt',
  'Tanne',
  'Sandstein',
  'Elbe',
  'Kerze',
  'Bogen',
  'Laterne',
  'Kompass',
  'Glocke',
  'Anker',
  'Feder',
  'Muschel',
  'Moos',
  'Kiesel',
  'Ahorn',
  'Birke',
  'Linde',
  'Erle',
  'Wolke',
  'Regen',
  'Nebel',
  'Sonne',
  'Mond',
  'Stern',
  'Hase',
  'Marder',
  'Kranich',
  'Storch',
  'Lerche',
  'Amsel',
  'Meise',
  'Falter',
  'Käfer',
];
const PROJECTS = ['chromium', 'firefox', 'webkit-ipad'];

/**
 * Jede Gruppe lässt sich nur einmal beitreten. Jeder Test nimmt je Engine
 * eine eigene Gruppe, damit die Läufe sich nicht stören.
 */
export function groupFor(info: TestInfo, slot: number): string {
  const project = Math.max(0, PROJECTS.indexOf(info.project.name));
  const name = NAMES[slot * PROJECTS.length + project];
  if (!name) throw new Error('Zu wenige Testgruppen angelegt.');
  return name;
}

export function databaseUrl(): string {
  const state = JSON.parse(readFileSync(join(tmpdir(), 'gartway-quest-e2e-3100.json'), 'utf8'));
  return state.databaseUrl as string;
}

/** Zählt die angekommenen Ereignisse einer Gruppe je Art. */
export async function eventsOf(groupName: string, code = CORE_CLASS) {
  const client = new pg.Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    const { rows } = await client.query<{ type: string; count: string }>(
      `select e.type, count(*)::text as count from group_event e
         join "group" g on g.id = e.group_id
         join class_session c on c.id = g.class_session_id
        where g.name = $1 and c.class_code = $2
        group by e.type order by e.type`,
      [groupName, code],
    );
    const byType = Object.fromEntries(rows.map((row) => [row.type, Number(row.count)]));
    const total = rows.reduce((sum, row) => sum + Number(row.count), 0);
    return { total, byType };
  } finally {
    await client.end();
  }
}

/** Zahl der Ereignisse in der Warteschlange des Geräts */
export function queuedOnDevice(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const request = indexedDB.open('gartway-quest');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const count = db.transaction('queue').objectStore('queue').count();
          count.onsuccess = () => {
            resolve(count.result);
            db.close();
          };
          count.onerror = () => reject(count.error);
        };
      }),
  );
}

/** Ob das Gerät den Abschluss eines Spiels in IndexedDB gespeichert hat */
export function completedOnDevice(page: Page, gameId: string, questId = 'was-ist-saechsisch') {
  return page.evaluate(
    (key) =>
      new Promise<boolean>((resolve, reject) => {
        const request = indexedDB.open('gartway-quest');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const found = db.transaction('progress').objectStore('progress').get(key);
          found.onsuccess = () => {
            resolve(found.result !== undefined);
            db.close();
          };
          found.onerror = () => reject(found.error);
        };
      }),
    `${questId}/${gameId}`,
  );
}

/** Beitreten über die Oberfläche: Code, Gruppe, Figur */
export async function joinGroup(page: Page, groupName: string, code = CORE_CLASS) {
  await page.goto(`/beitreten?code=${code}`);
  await page.getByRole('button', { name: 'Code prüfen' }).click();
  await page.getByRole('radio', { name: groupName, exact: true }).check();
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('radio', { name: 'Eisvogel' }).check();
  await page.getByRole('button', { name: 'Beitreten' }).click();
  await page.getByRole('heading', { name: `Ihr seid Gruppe ${groupName}` }).waitFor();
}
