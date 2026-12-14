import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTaskEvent } from '@gartway-quest/shared/engine';
import type { GroupEvent } from '@gartway-quest/shared/events';
import type { GroupSession } from '@gartway-quest/shared/groups';
import { ActiveTime } from '../src/play/activeTime.ts';
import { CompletionKeeper } from '../src/offline/keeper.ts';
import {
  countQueue,
  openStore,
  peekQueue,
  readAccess,
  readProgress,
  readMeta,
  readMetaWithPrefix,
  saveEntry,
  writeAccess,
  writeMeta,
  type Completion,
  type StoreEntry,
} from '../src/offline/store.ts';
import { describeStatus } from '../src/offline/OfflineUi.tsx';
import { REVOKED, SyncManager, WORKSHOP_PREFIX, type SyncStatus } from '../src/offline/sync.ts';

const context = {
  questId: 'was-ist-saechsisch',
  placeId: 'bastei',
  stationId: 'bastei-aussicht',
  taskId: 'bastei-schaetzfrage',
};

function event(minute: number): GroupEvent {
  return createTaskEvent(
    { type: 'E3', attempts: 1 },
    context,
    new Date(Date.UTC(2026, 10, 27, 9, minute)),
  );
}

const completion: Completion = {
  questId: 'was-ist-saechsisch',
  placeId: 'bastei',
  stationId: 'bastei-aussicht',
  gameId: 'bastei-schaetzfrage',
  itemId: 'bastei-sandstein',
  solved: true,
  completedAt: '2026-11-27T09:05:00.000Z',
};

const session: GroupSession = {
  groupId: '0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b',
  name: 'Luchs',
  figure: 'eisvogel',
  classLabel: 'Klasse 4a',
  accessExpiresAt: '2026-11-28T09:00:00.000Z',
  coreTargetGroup: true,
  consentConfirmed: true,
  workshopMode: false,
  timeBudget: 'lesson',
  releases: [{ questId: 'was-ist-saechsisch', placeId: 'bastei', classroomVariant: false }],
};

let counter = 0;
const freshStore = () => openStore(`test-${Date.now()}-${(counter += 1)}`);

describe('Sichern auf dem Gerät', () => {
  it('sichert Fortschritt und Ereignisse in einer Transaktion', async () => {
    const db = await freshStore();
    await saveEntry(db, { events: [event(1), event(2)], completion });
    expect(await readProgress(db)).toEqual([completion]);
    expect(await countQueue(db)).toBe(2);
  });

  it('speichert bei einem erzwungenen Speicherfehler weder Fortschritt noch Ereignisse', async () => {
    const db = await freshStore();
    // Ein nicht klonbarer Wert lässt die Transaktion scheitern.
    const broken = { ...event(1), payload: () => undefined } as unknown as GroupEvent;
    await expect(saveEntry(db, { events: [event(2), broken], completion })).rejects.toThrow();
    expect(await readProgress(db)).toEqual([]);
    expect(await countQueue(db)).toBe(0);
  });

  it('hält Ungesichertes fest, nennt es und sichert es später in der Reihenfolge des Spiels', async () => {
    const written: StoreEntry[] = [];
    let failing = true;
    const keeper = new CompletionKeeper(async (entry) => {
      if (failing) throw new Error('QuotaExceededError');
      written.push(entry);
    });
    const first: StoreEntry = { events: [event(1)] };
    const second: StoreEntry = { events: [event(2), event(3)], completion };
    expect(await keeper.record(first)).toBe(false);
    expect(await keeper.record(second)).toBe(false);
    expect(keeper.unsaved).toEqual([completion]);
    expect(keeper.unsavedEvents).toBe(3);

    failing = false;
    expect(await keeper.flush()).toBe(true);
    expect(written).toEqual([first, second]);
    expect(keeper.unsaved).toEqual([]);
  });
});

describe('Aktive Zeit je Station', () => {
  it('zählt nur, solange eine Aufgabe offen und die Seite sichtbar ist', () => {
    let now = 0;
    const time = new ActiveTime(() => now);
    time.enter('bastei-aussicht');
    now = 30_000;
    time.pause();
    now = 90_000;
    time.resume();
    now = 100_000;
    expect(time.seconds('bastei-aussicht')).toBe(40);
    time.leave();
    now = 500_000;
    expect(time.seconds('bastei-aussicht')).toBe(40);
    time.restore('bastei-aussicht', 70);
    expect(time.seconds('bastei-aussicht')).toBe(70);
  });
});

/** Ein Server, der jedes Ereignis nur einmal anlegt, wie die API */
function fakeServer() {
  const stored = new Map<string, GroupEvent>();
  let loseNextResponse = false;
  const fetcher: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/session')) return Response.json(session);
    const { events } = JSON.parse(String(init?.body)) as { events: GroupEvent[] };
    const accepted: string[] = [];
    const duplicates: string[] = [];
    for (const item of events) {
      if (stored.has(item.id)) duplicates.push(item.id);
      else {
        stored.set(item.id, item);
        accepted.push(item.id);
      }
    }
    if (loseNextResponse) {
      loseNextResponse = false;
      throw new TypeError('Failed to fetch');
    }
    return Response.json({ accepted, duplicates, discarded: [] });
  };
  return {
    stored,
    fetcher,
    loseNext: () => {
      loseNextResponse = true;
    },
  };
}

describe('Abgleich', () => {
  it('sendet nach verlorener Antwort denselben Stapel erneut, ohne Dublette', async () => {
    const db = await freshStore();
    await writeAccess(db, { token: 'geheim', session });
    await saveEntry(db, { events: [event(1), event(2), event(3)], completion });
    const server = fakeServer();
    const statuses: SyncStatus[] = [];
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: server.fetcher,
      isOnline: () => true,
      onStatus: (status) => statuses.push(status),
      onGone: () => undefined,
      onSession: () => undefined,
    });
    server.loseNext();
    await manager.sync();
    expect(await countQueue(db)).toBe(3);
    expect(statuses.at(-1)?.problem).toBe('server');
    await manager.sync();
    manager.stop();
    expect(await countQueue(db)).toBe(0);
    expect(server.stored.size).toBe(3);
    expect(statuses.at(-1)).toMatchObject({ pending: 0, problem: undefined, online: true });
  });

  it('legt nach einer Offline-Phase genau ein E10 an', async () => {
    const db = await freshStore();
    await writeAccess(db, { token: 'geheim', session });
    await saveEntry(db, { events: [event(1)] });
    const server = fakeServer();
    let online = false;
    let now = new Date('2026-11-27T09:00:00.000Z');
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: server.fetcher,
      isOnline: () => online,
      now: () => now,
      onStatus: () => undefined,
      onGone: () => undefined,
      onSession: () => undefined,
    });
    await manager.sync();
    expect(server.stored.size).toBe(0);
    online = true;
    now = new Date('2026-11-27T09:20:00.000Z');
    await manager.sync();
    await manager.sync();
    manager.stop();
    const connectivity = [...server.stored.values()].filter((item) => item.type === 'E10');
    expect(connectivity).toHaveLength(1);
    expect(connectivity[0]).toMatchObject({
      offlineFrom: '2026-11-27T09:00:00.000Z',
      offlineUntil: '2026-11-27T09:20:00.000Z',
      queuedEvents: 1,
    });
  });

  it('entfernt nach Ablauf des Gruppenzugangs alle Gruppendaten vom Gerät', async () => {
    const db = await freshStore();
    await writeAccess(db, { token: 'geheim', session });
    await saveEntry(db, { events: [event(1)], completion });
    let gone = false;
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: async () => new Response(null, { status: 410 }),
      isOnline: () => true,
      onStatus: () => undefined,
      onGone: () => {
        gone = true;
      },
      onSession: () => undefined,
    });
    await manager.sync();
    manager.stop();
    expect(gone).toBe(true);
    expect(await readAccess(db)).toBeUndefined();
    expect(await readProgress(db)).toEqual([]);
    expect(await countQueue(db)).toBe(0);
  });

  it('sendet Werkstatt-Rückmeldungen und entfernt sie, ohne Werkstatt-Modus ungesendet', async () => {
    const db = await freshStore();
    await writeAccess(db, { token: 'geheim', session: { ...session, workshopMode: true } });
    await writeMeta(db, `${WORKSHOP_PREFIX}a`, JSON.stringify({ fun: 3 }));
    await writeMeta(db, `${WORKSHOP_PREFIX}b`, JSON.stringify({ fun: 1 }));
    const sent: string[] = [];
    let answer = 503;
    const fetcher: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith('/session')) return Response.json({ ...session, workshopMode: true });
      sent.push(String(init?.body));
      return new Response(null, { status: answer });
    };
    const statuses: SyncStatus[] = [];
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: fetcher,
      isOnline: () => true,
      onStatus: (status) => statuses.push(status),
      onGone: () => undefined,
      onSession: () => undefined,
    });
    // Der Server ist gestört: die Rückmeldung bleibt liegen
    await manager.sync();
    expect(statuses.at(-1)?.problem).toBe('server');
    expect(await readMetaWithPrefix(db, WORKSHOP_PREFIX)).toHaveLength(2);
    // Eine abgelehnte Rückmeldung (422) wird trotzdem entfernt, damit nichts liegen bleibt
    answer = 422;
    sent.length = 0;
    await manager.sync();
    expect(sent).toHaveLength(2);
    expect(await readMetaWithPrefix(db, WORKSHOP_PREFIX)).toHaveLength(0);
    expect(statuses.at(-1)).toMatchObject({ problem: undefined, online: true });

    // Ist der Werkstatt-Modus aus, geht nichts mehr an den Server
    await writeAccess(db, { token: 'geheim', session });
    await writeMeta(db, `${WORKSHOP_PREFIX}c`, JSON.stringify({ fun: 2 }));
    const plain = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: async (input) => {
        if (String(input).endsWith('/session')) return Response.json(session);
        throw new Error('nicht erwartet');
      },
      isOnline: () => true,
      onStatus: () => undefined,
      onGone: () => undefined,
      onSession: () => undefined,
    });
    await plain.sync();
    manager.stop();
    plain.stop();
    expect(await readMetaWithPrefix(db, WORKSHOP_PREFIX)).toHaveLength(0);
  });

  it('meldet einen abgelaufenen Zugang bei Rückmeldungen als Ende der Gruppe', async () => {
    const db = await freshStore();
    await writeAccess(db, { token: 'geheim', session: { ...session, workshopMode: true } });
    await writeMeta(db, `${WORKSHOP_PREFIX}a`, JSON.stringify({ fun: 3 }));
    let gone = false;
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: async (input) =>
        String(input).endsWith('/session')
          ? Response.json({ ...session, workshopMode: true })
          : new Response(null, { status: 410 }),
      isOnline: () => true,
      onStatus: () => undefined,
      onGone: () => {
        gone = true;
      },
      onSession: () => undefined,
    });
    await manager.sync();
    manager.stop();
    expect(gone).toBe(true);
    expect(await readAccess(db)).toBeUndefined();
  });

  it('hält Ereignisse bei abgelaufener Anmeldung zurück und nennt den Grund', async () => {
    const db = await freshStore();
    await writeAccess(db, { token: 'alt', session });
    await saveEntry(db, { events: [event(1)], completion });
    const statuses: SyncStatus[] = [];
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: async (input) =>
        String(input).endsWith('/session')
          ? new Response(null, { status: 401 })
          : new Response(null, { status: 401 }),
      isOnline: () => true,
      onStatus: (status) => statuses.push(status),
      onGone: () => undefined,
      onSession: () => undefined,
    });
    await manager.sync();
    manager.stop();
    expect(await countQueue(db)).toBe(1);
    expect(statuses.at(-1)).toMatchObject({ problem: 'unauthorized', syncing: false });
  });

  it('merkt sich eine abgelehnte Anmeldung auch ohne wartende Ereignisse, nie „abgeglichen“', async () => {
    const db = await freshStore();
    await writeAccess(db, { token: 'alt', session });
    const statuses: SyncStatus[] = [];
    const asked: string[] = [];
    let revoked = 0;
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: async (input) => {
        asked.push(String(input));
        return new Response(null, { status: 401 });
      },
      isOnline: () => true,
      onStatus: (status) => statuses.push(status),
      onGone: () => undefined,
      onSession: () => undefined,
      onRevoked: () => {
        revoked += 1;
      },
    });
    await manager.sync();
    expect(statuses.at(-1)).toMatchObject({ problem: 'unauthorized', syncing: false });
    expect(statuses.filter((status) => !status.syncing && !status.problem)).toEqual([]);
    expect(await readMeta(db, 'last-sync')).toBeUndefined();
    expect(await readMeta(db, REVOKED)).toBeDefined();
    expect(revoked).toBe(1);
    // Bis die Gruppe neu beitritt, fragt das Gerät nicht mehr beim Server
    await manager.sync();
    manager.stop();
    expect(asked).toHaveLength(1);
    expect(statuses.at(-1)).toMatchObject({ problem: 'unauthorized', syncing: false });
    expect(await readAccess(db)).toBeDefined();
  });

  it('eine abgelehnte Rückmeldung aus dem Werkstatt-Modus bleibt auf dem Gerät', async () => {
    const db = await freshStore();
    await writeAccess(db, { token: 'alt', session: { ...session, workshopMode: true } });
    await writeMeta(db, `${WORKSHOP_PREFIX}a`, JSON.stringify({ fun: 3 }));
    const statuses: SyncStatus[] = [];
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: async (input) =>
        String(input).endsWith('/session')
          ? Response.json({ ...session, workshopMode: true })
          : new Response(null, { status: 401 }),
      isOnline: () => true,
      onStatus: (status) => statuses.push(status),
      onGone: () => undefined,
      onSession: () => undefined,
    });
    await manager.sync();
    manager.stop();
    expect(statuses.at(-1)).toMatchObject({ problem: 'unauthorized', syncing: false });
    expect(await readMetaWithPrefix(db, WORKSHOP_PREFIX)).toHaveLength(1);
    expect(await readMeta(db, REVOKED)).toBeDefined();
  });

  it('nach abgelehntem Zugang heißt es „Neu anmelden“, auch ohne Netz', () => {
    const status: SyncStatus = {
      online: true,
      pending: 0,
      syncing: false,
      lastSyncedAt: '2026-05-04T08:00:00.000Z',
      problem: 'unauthorized',
    };
    expect(describeStatus(status, 0).short).toBe('Neu anmelden');
    expect(describeStatus({ ...status, online: false, pending: 2 }, 0)).toMatchObject({
      short: 'Neu anmelden',
      long: expect.stringContaining('2 Ereignisse warten auf dem Gerät'),
    });
    expect(describeStatus({ ...status, pending: 1 }, 0).long).toContain(
      'dann geht es an den Server',
    );
  });

  it('ohne Gruppenzugang gleicht nichts ab und meldet keinen Fehler', async () => {
    const db = await freshStore();
    const statuses: SyncStatus[] = [];
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: async () => {
        throw new Error('nicht erwartet');
      },
      isOnline: () => true,
      onStatus: (status) => statuses.push(status),
      onGone: () => undefined,
      onSession: () => undefined,
    });
    await manager.sync();
    manager.stop();
    expect(statuses.at(-1)).toMatchObject({ pending: 0, problem: undefined, syncing: false });
  });
});

describe('Abgleich im Ablauf', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('folgt den Netzereignissen und fragt offline in Abständen nach, ohne navigator.onLine', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const db = await freshStore();
    await writeAccess(db, { token: 'geheim', session });
    await saveEntry(db, { events: [event(1)], completion });
    const server = fakeServer();
    let reachable = false;
    const fetcher: typeof fetch = async (input, init) => {
      if (!reachable) throw new TypeError('Failed to fetch');
      return server.fetcher(input, init);
    };
    const statuses: SyncStatus[] = [];
    const sessions: GroupSession[] = [];
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: fetcher,
      // Der Browser behauptet weiter, offline zu sein
      isOnline: () => false,
      now: () => new Date('2026-11-27T09:00:00.000Z'),
      onStatus: (status) => statuses.push(status),
      onGone: () => undefined,
      onSession: (value) => sessions.push(value),
    });
    manager.start();
    await vi.waitFor(() => expect(statuses.at(-1)?.online).toBe(false));
    expect(await readMeta(db, 'offline-from')).toBe('2026-11-27T09:00:00.000Z');

    // Ein Netzereignis „offline“ ändert nichts am Merker der Offline-Phase
    window.dispatchEvent(new Event('offline'));
    await vi.waitFor(() => expect(statuses.at(-1)?.online).toBe(false));

    // Die Probe erreicht den Server nicht und plant die nächste
    await vi.advanceTimersByTimeAsync(10_000);
    await vi.waitFor(() => expect(statuses.at(-1)?.online).toBe(false));
    expect(server.stored.size).toBe(0);

    // Die nächste Probe erreicht ihn und gleicht ab, mit einem E10
    reachable = true;
    await vi.advanceTimersByTimeAsync(10_000);
    await vi.waitFor(() => expect(statuses.at(-1)).toMatchObject({ online: true, pending: 0 }));
    expect(server.stored.size).toBe(2);
    expect(sessions).toHaveLength(1);

    // Nach stop reagiert der Abgleich nicht mehr auf Netzereignisse
    manager.stop();
    const before = statuses.length;
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(20_000);
    expect(statuses.length).toBe(before);
  });

  it('versucht es nach Serverfehlern mit wachsendem Abstand erneut', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const db = await freshStore();
    await writeAccess(db, { token: 'geheim', session });
    await saveEntry(db, { events: [event(1)], completion });
    const server = fakeServer();
    const attempts: number[] = [];
    let failing = 2;
    const fetcher: typeof fetch = async (input, init) => {
      if (String(input).endsWith('/events')) {
        attempts.push(Date.now());
        if (failing > 0) {
          failing -= 1;
          return new Response(null, { status: 503 });
        }
      }
      return server.fetcher(input, init);
    };
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: fetcher,
      isOnline: () => true,
      onStatus: () => undefined,
      onGone: () => undefined,
      onSession: () => undefined,
    });
    await manager.sync();
    expect(attempts).toHaveLength(1);
    // Die Ablage auf dem Gerät antwortet nicht über Zeitgeber, daher danach warten
    await vi.advanceTimersByTimeAsync(1_300);
    await vi.waitFor(() => expect(attempts).toHaveLength(2));
    // Der zweite Abstand ist doppelt so lang
    await vi.advanceTimersByTimeAsync(1_300);
    await new Promise((resolve) => setImmediate(resolve));
    expect(attempts).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.waitFor(() => expect(attempts).toHaveLength(3));
    await vi.waitFor(async () => expect(await countQueue(db)).toBe(0));
    manager.stop();
  });

  it('ein Abgleich während eines laufenden führt danach genau einen weiteren aus', async () => {
    const db = await freshStore();
    await writeAccess(db, { token: 'geheim', session });
    await saveEntry(db, { events: [event(1)], completion });
    const server = fakeServer();
    let sessions = 0;
    const fetcher: typeof fetch = async (input, init) => {
      if (String(input).endsWith('/session')) sessions += 1;
      return server.fetcher(input, init);
    };
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: fetcher,
      isOnline: () => true,
      onStatus: () => undefined,
      onGone: () => undefined,
      onSession: () => undefined,
    });
    const first = manager.sync();
    const second = manager.sync();
    const third = manager.sync();
    expect(second).toBe(first);
    expect(third).toBe(first);
    await first;
    await vi.waitFor(() => expect(sessions).toBe(2));
    manager.stop();
  });

  it('ein Abgleich, der vor dem Wechsel nach offline beginnt, legt kein E10 an', async () => {
    const db = await freshStore();
    await writeAccess(db, { token: 'geheim', session });
    await saveEntry(db, { events: [event(1)], completion });
    const server = fakeServer();
    let online = true;
    let now = new Date('2026-11-27T09:00:00.000Z');
    let release: () => void = () => undefined;
    const answer = new Promise<void>((resolve) => (release = resolve));
    let held = 0;
    const fetcher: typeof fetch = async (input, init) => {
      if (String(input).endsWith('/session') && held === 0) {
        // Die Antwort war schon unterwegs, als das Netz wegfiel
        held += 1;
        await answer;
        return server.fetcher(input, init);
      }
      if (!online) throw new TypeError('Failed to fetch');
      return server.fetcher(input, init);
    };
    const manager = new SyncManager({
      db,
      questId: 'was-ist-saechsisch',
      fetch: fetcher,
      isOnline: () => online,
      now: () => now,
      onStatus: () => undefined,
      onGone: () => undefined,
      onSession: () => undefined,
    });
    manager.start();
    await vi.waitFor(() => expect(held).toBe(1));

    // Während der Abfrage der Sitzung meldet der Browser „offline“
    now = new Date('2026-11-27T09:01:00.000Z');
    online = false;
    window.dispatchEvent(new Event('offline'));
    await vi.waitFor(async () =>
      expect(await readMeta(db, 'offline-from')).toBe('2026-11-27T09:01:00.000Z'),
    );
    release();
    await manager.sync();
    const queued = await peekQueue(db, 100);
    expect(queued.filter((item) => item.type === 'E10')).toEqual([]);
    expect(await readMeta(db, 'offline-from')).toBe('2026-11-27T09:01:00.000Z');

    // Erst die Rückkehr des Netzes beendet die Offline-Phase, mit genau einem E10
    now = new Date('2026-11-27T09:20:00.000Z');
    online = true;
    await manager.sync();
    await manager.sync();
    manager.stop();
    const connectivity = [...server.stored.values()].filter((item) => item.type === 'E10');
    expect(connectivity).toHaveLength(1);
    expect(connectivity[0]).toMatchObject({
      offlineFrom: '2026-11-27T09:01:00.000Z',
      offlineUntil: '2026-11-27T09:20:00.000Z',
    });
    expect(await countQueue(db)).toBe(0);
  });
});
