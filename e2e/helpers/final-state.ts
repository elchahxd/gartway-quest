import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';

const QUEST = 'was-ist-saechsisch';
const placesDir = fileURLToPath(new URL(`../../content/${QUEST}/places/`, import.meta.url));

interface PlaceJson {
  id: string;
  stations: Array<{ id: string; minigames: Array<{ id: string; itemId: string }> }>;
}

/** Alle Minigames der Beispielquest mit Ort, Station und Item */
export function allGames() {
  return readdirSync(placesDir)
    .filter((file) => file.endsWith('.json'))
    .flatMap((file) => {
      const place = JSON.parse(readFileSync(placesDir + file, 'utf8')) as PlaceJson;
      return place.stations.flatMap((station) =>
        station.minigames.map((game) => ({
          placeId: place.id,
          stationId: station.id,
          gameId: game.id,
          itemId: game.itemId,
        })),
      );
    });
}

/**
 * Vorbereiteter Finalstand für Tests: Auf dem Gerät einer beigetretenen Gruppe
 * gelten alle Minigames als erledigt, auch die finale Quest. Der Test legt
 * diesen Stand direkt an, statt alle Spiele zu spielen. Das tun der Hauptweg und
 * der Test der ganzen Quest. Danach lädt die Seite neu, damit die App den Stand liest.
 */
export async function prepareFinalState(page: Page) {
  await prepareProgress(page, () => true);
}

/** Wie `prepareFinalState`, aber nur für die Minigames, die `pick` auswählt */
export async function prepareProgress(
  page: Page,
  pick: (game: ReturnType<typeof allGames>[number]) => boolean,
) {
  const completions = allGames()
    .filter(pick)
    .map((game) => ({
      key: `${QUEST}/${game.gameId}`,
      questId: QUEST,
      ...game,
      solved: true,
      completedAt: '2026-11-28T10:00:00.000Z',
    }));
  await page.evaluate(
    (entries) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('gartway-quest');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('progress', 'readwrite');
          for (const entry of entries) tx.objectStore('progress').put(entry);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    completions,
  );
  await page.reload();
}
