import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { GroupEvent } from '@gartway-quest/shared/events';
import type { GroupSession } from '@gartway-quest/shared/groups';
import type { Completion } from '../play/recording.tsx';

/**
 * Lokale Ablage eines Gruppengeräts. Sie kennt nur die Gruppe: Zugang,
 * Fortschritt je Minigame, gewonnene Items und die Warteschlange der
 * Ereignisse. Es gibt keinen Speicherort für einzelne Kinder.
 */
export type { Completion };

export interface GroupAccess {
  token: string;
  session: GroupSession;
}

export interface QueuedEvent {
  id: string;
  event: GroupEvent;
}

interface Schema extends DBSchema {
  access: { key: 'current'; value: GroupAccess };
  progress: { key: string; value: Completion & { key: string } };
  queue: { key: string; value: QueuedEvent };
  meta: { key: string; value: { key: string; value: string } };
}

export const DB_NAME = 'gartway-quest';
const DB_VERSION = 1;

export type QuestDb = IDBPDatabase<Schema>;

let opening: Promise<QuestDb> | undefined;

export function openStore(name = DB_NAME): Promise<QuestDb> {
  if (name !== DB_NAME) return create(name);
  opening ??= create(name).catch((error: unknown) => {
    opening = undefined;
    throw error;
  });
  return opening;
}

function create(name: string) {
  return openDB<Schema>(name, DB_VERSION, {
    upgrade(db) {
      db.createObjectStore('access');
      db.createObjectStore('progress', { keyPath: 'key' });
      db.createObjectStore('queue', { keyPath: 'id' });
      db.createObjectStore('meta', { keyPath: 'key' });
    },
  });
}

export const progressKey = (questId: string, gameId: string) => `${questId}/${gameId}`;

export async function readAccess(db: QuestDb): Promise<GroupAccess | undefined> {
  return db.get('access', 'current');
}

export async function writeAccess(db: QuestDb, access: GroupAccess): Promise<void> {
  await db.put('access', access, 'current');
}

/** Entfernt alle Daten der Gruppe vom Gerät, etwa nach Ablauf oder Löschung. */
export async function clearGroupData(db: QuestDb): Promise<void> {
  const tx = db.transaction(['access', 'progress', 'queue', 'meta'], 'readwrite');
  await Promise.all([
    tx.objectStore('access').clear(),
    tx.objectStore('progress').clear(),
    tx.objectStore('queue').clear(),
    tx.objectStore('meta').clear(),
    tx.done,
  ]);
}

/** Was in einem Schritt gemeinsam gesichert wird. */
export interface StoreEntry {
  events: GroupEvent[];
  completion?: Completion | undefined;
  /** Stand der Stationen, etwa Beginn und aktive Zeit */
  meta?: ReadonlyArray<{ key: string; value: string }>;
}

/**
 * Sichert Fortschritt, Item, Ereignisse und Stand der Station gemeinsam in
 * einer Transaktion. Scheitert sie, ist nichts davon gespeichert.
 */
export async function saveEntry(db: QuestDb, entry: StoreEntry): Promise<void> {
  const tx = db.transaction(['progress', 'queue', 'meta'], 'readwrite');
  const requests: Promise<unknown>[] = [];
  const track = (request: Promise<unknown>) => {
    // Jede Anfrage bekommt sofort einen Abnehmer für ihren Fehler. Den Fehler
    // selbst meldet Promise.all unten.
    request.catch(() => undefined);
    requests.push(request);
  };
  track(tx.done);
  const { completion } = entry;
  try {
    // Ein Fehler beim Ablegen (etwa ein nicht speicherbarer Wert) beendet die
    // Transaktion nicht von selbst. Deshalb wird sie hier ausdrücklich
    // abgebrochen, damit nichts halb gesichert bleibt.
    if (completion) {
      const key = progressKey(completion.questId, completion.gameId);
      track(tx.objectStore('progress').put({ ...completion, key }));
    }
    for (const event of entry.events) track(tx.objectStore('queue').put({ id: event.id, event }));
    for (const row of entry.meta ?? []) track(tx.objectStore('meta').put(row));
    await Promise.all(requests);
  } catch (error) {
    try {
      tx.abort();
    } catch {
      // Die Transaktion ist schon beendet.
    }
    throw error;
  }
}

/** Ereignisse ohne Abschluss, etwa eine geöffnete Hilfe. */
export function enqueue(db: QuestDb, events: GroupEvent[]): Promise<void> {
  return saveEntry(db, { events });
}

export async function readMetaWithPrefix(
  db: QuestDb,
  prefix: string,
): Promise<Array<{ key: string; value: string }>> {
  return db.getAll('meta', IDBKeyRange.bound(prefix, `${prefix}\uffff`));
}

export async function readProgress(db: QuestDb): Promise<Completion[]> {
  const rows = await db.getAll('progress');
  return rows.map(({ key: _key, ...completion }) => completion);
}

/** Älteste Ereignisse zuerst. UUIDv7 sind zeitlich sortiert. */
export async function peekQueue(db: QuestDb, limit: number): Promise<GroupEvent[]> {
  const rows = await db.getAll('queue', undefined, limit);
  return rows.map((row) => row.event);
}

export async function countQueue(db: QuestDb): Promise<number> {
  return db.count('queue');
}

export async function removeFromQueue(db: QuestDb, ids: string[]): Promise<void> {
  const tx = db.transaction('queue', 'readwrite');
  await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
}

export async function readMeta(db: QuestDb, key: string): Promise<string | undefined> {
  return (await db.get('meta', key))?.value;
}

export async function writeMeta(
  db: QuestDb,
  key: string,
  value: string | undefined,
): Promise<void> {
  if (value === undefined) await db.delete('meta', key);
  else await db.put('meta', { key, value });
}
