import { execFileSync } from 'node:child_process';
import type { Page } from '@playwright/test';

/** Fragt die Datenbank des laufenden Containers ab, Ergebnis ohne Kopfzeile */
export function sql(query: string): string {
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

/** Zahl der Ereignisse, die auf dem Gerät auf den Abgleich warten */
export function queuedOnDevice(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const request = indexedDB.open('gartway-quest');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const count = request.result.transaction('queue').objectStore('queue').count();
          count.onsuccess = () => {
            resolve(count.result);
            request.result.close();
          };
        };
      }),
  );
}
