import {
  createConnectivityEvent,
  mayRecord,
  type RecordingScope,
} from '@gartway-quest/shared/engine';
import { eventBatchResult, MAX_BATCH_SIZE } from '@gartway-quest/shared/events';
import { groupSession, type GroupSession } from '@gartway-quest/shared/groups';
import {
  clearGroupData,
  countQueue,
  enqueue,
  peekQueue,
  readAccess,
  readMeta,
  readMetaWithPrefix,
  removeFromQueue,
  writeAccess,
  writeMeta,
  type QuestDb,
} from './store.ts';

export interface SyncStatus {
  online: boolean;
  pending: number;
  syncing: boolean;
  lastSyncedAt: string | undefined;
  /** Grund, warum gerade nichts abgeglichen wird */
  problem: 'server' | 'unauthorized' | undefined;
}

/** Aus dem Stand der Lerngruppe folgt, ob Ereignisse entstehen dürfen. */
export function scopeFor(session: GroupSession | undefined): RecordingScope {
  if (!session) return { kind: 'trial' };
  return {
    kind: 'class',
    coreTargetGroup: session.coreTargetGroup,
    consentConfirmed: session.consentConfirmed,
    releases: session.releases,
  };
}

const OFFLINE_FROM = 'offline-from';
/**
 * Der Server hat den Zugang abgelehnt (401), etwa nach „Neues Gerät“. Bis die
 * Gruppe neu beitritt, fragt das Gerät nicht mehr nach, und alles bleibt liegen.
 */
export const REVOKED = 'access-revoked';
/** Rückmeldungen aus dem Werkstatt-Modus, die noch nicht gesendet sind */
export const WORKSHOP_PREFIX = 'workshop/';
const LAST_SYNC = 'last-sync';
const MAX_DELAY = 60_000;
/** Abstand der Proben, solange das Gerät offline scheint */
const PROBE_DELAY = 10_000;

export interface SyncDeps {
  db: QuestDb;
  questId: string;
  fetch?: typeof fetch;
  now?: () => Date;
  isOnline?: () => boolean;
  onStatus: (status: SyncStatus) => void;
  /** Gruppenzugang abgelaufen oder gelöscht, alle Gruppendaten sind entfernt */
  onGone: () => void;
  /** Der Server lehnt den Zugang ab. Warteschlange und Fortschritt bleiben auf dem Gerät. */
  onRevoked?: () => void;
  onSession: (session: GroupSession) => void;
}

/**
 * Gleicht die Warteschlange gestapelt ab: beim Öffnen, bei Netzrückkehr und
 * auf Wunsch. Ein Ereignis verlässt die Warteschlange erst, wenn der Server
 * es angenommen, als bekannt gemeldet oder verworfen hat. Bricht die
 * Verbindung mitten im Senden ab, geht derselbe Stapel noch einmal, und der
 * Server legt jedes Ereignis trotzdem nur einmal an. Bei Fehlern wächst der
 * Abstand bis zum nächsten Versuch.
 */
export class SyncManager {
  private readonly fetcher: typeof fetch;
  private readonly now: () => Date;
  private readonly isOnline: () => boolean;
  private running: Promise<void> | undefined;
  private again = false;
  private failures = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private probeTimer: ReturnType<typeof setTimeout> | undefined;
  private probing = false;
  private status: SyncStatus = {
    online: true,
    pending: 0,
    syncing: false,
    lastSyncedAt: undefined,
    problem: undefined,
  };
  private readonly listeners: Array<[string, () => void]> = [];

  constructor(private readonly deps: SyncDeps) {
    this.fetcher = deps.fetch ?? ((...args) => fetch(...args));
    this.now = deps.now ?? (() => new Date());
    this.isOnline = deps.isOnline ?? (() => navigator.onLine);
  }

  start() {
    const online = () => void this.sync();
    const offline = () => void this.markOffline().then(() => this.publish({ online: false }));
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    this.listeners.push(['online', online], ['offline', offline]);
    void this.sync();
  }

  stop() {
    for (const [type, listener] of this.listeners) window.removeEventListener(type, listener);
    this.listeners.length = 0;
    if (this.timer) clearTimeout(this.timer);
    if (this.probeTimer) clearTimeout(this.probeTimer);
  }

  /**
   * Nicht jeder Browser meldet die Rückkehr des Netzes zuverlässig. Solange
   * das Gerät offline scheint, fragt deshalb eine Probe in festen Abständen
   * beim Server nach, ohne sich auf `navigator.onLine` zu verlassen.
   */
  private scheduleProbe() {
    if (this.probeTimer) return;
    this.probeTimer = setTimeout(() => {
      this.probeTimer = undefined;
      this.probing = true;
      void this.sync().finally(() => {
        this.probing = false;
      });
    }, PROBE_DELAY);
  }

  /** Abgleich jetzt, etwa nach „Jetzt abgleichen“ oder einem neuen Ereignis. */
  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = this.run().finally(() => {
      this.running = undefined;
      if (this.again) {
        this.again = false;
        void this.sync();
      }
    });
    return this.running;
  }

  private async publish(patch: Partial<SyncStatus> = {}) {
    const pending = await countQueue(this.deps.db).catch(() => this.status.pending);
    const lastSyncedAt = await readMeta(this.deps.db, LAST_SYNC).catch(() => undefined);
    this.status = { ...this.status, pending, lastSyncedAt, ...patch };
    this.deps.onStatus(this.status);
  }

  private async markOffline() {
    if (!(await readMeta(this.deps.db, OFFLINE_FROM))) {
      await writeMeta(this.deps.db, OFFLINE_FROM, this.now().toISOString());
    }
  }

  private schedule() {
    this.failures += 1;
    const delay = Math.min(MAX_DELAY, 1000 * 2 ** (this.failures - 1));
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.sync(), delay + Math.floor(Math.random() * 250));
  }

  private async run() {
    const { db } = this.deps;
    const access = await readAccess(db);
    if (!access) return this.publish({ syncing: false, problem: undefined });
    // Abgelehnt: nie „Abgeglichen“, auch ohne Netz und ohne wartende Ereignisse
    if (await readMeta(db, REVOKED))
      return this.publish({ syncing: false, problem: 'unauthorized' });
    if (!this.isOnline() && !this.probing) {
      await this.markOffline();
      this.scheduleProbe();
      return this.publish({ online: false, syncing: false });
    }
    // Nur eine Offline-Phase, die vor diesem Abgleich begann, endet mit ihm
    const started = this.now();
    let session: 'ok' | 'gone' | 'revoked';
    try {
      session = await this.refreshSession(access.token, access.session.groupId);
    } catch {
      // Keine Verbindung zum Server: offline, die nächste Probe kommt.
      await this.markOffline();
      this.scheduleProbe();
      return this.publish({ online: false, syncing: false });
    }
    if (session === 'gone') return;
    if (session === 'revoked') return this.revoked();
    await this.publish({ online: true, syncing: true });
    try {
      if (!(await readAccess(db))) return;
      await this.recordReconnect(started);
      for (;;) {
        const batch = await peekQueue(db, MAX_BATCH_SIZE);
        if (batch.length === 0) break;
        const response = await this.fetcher(`/api/v1/groups/${access.session.groupId}/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access.token}` },
          body: JSON.stringify({ events: batch }),
        });
        if (response.status === 410) return this.gone();
        if (response.status === 401) return this.revoked();
        if (!response.ok) throw new Error(`Abgleich antwortet mit ${response.status}`);
        const result = eventBatchResult.parse(await response.json());
        const done = [
          ...result.accepted,
          ...result.duplicates,
          ...result.discarded.map((d) => d.id),
        ];
        if (done.length === 0) break;
        await removeFromQueue(db, done);
      }
      const workshop = await this.flushWorkshop(access.token);
      if (workshop === 'gone') return this.gone();
      if (workshop === 'revoked') return this.revoked();
      this.failures = 0;
      await writeMeta(db, LAST_SYNC, this.now().toISOString());
      await this.publish({ online: true, syncing: false, problem: undefined });
    } catch {
      if (!this.isOnline()) await this.markOffline();
      await this.publish({
        online: this.isOnline(),
        syncing: false,
        problem: this.isOnline() ? 'server' : undefined,
      });
      this.schedule();
    }
  }

  /**
   * Sendet wartende Rückmeldungen aus dem Werkstatt-Modus. Ist der Modus
   * inzwischen aus, werden sie ungesendet vom Gerät entfernt. Eine
   * Rückmeldung, die der Server nicht annehmen kann (etwa 403 oder 422),
   * wird ebenfalls entfernt, damit nichts auf dem Gerät liegen bleibt.
   * Gibt `gone` zurück, wenn der Gruppenzugang nicht mehr gilt, `revoked`,
   * wenn der Server ihn ablehnt. Dann bleibt die Rückmeldung auf dem Gerät.
   */
  private async flushWorkshop(token: string): Promise<'gone' | 'revoked' | undefined> {
    const { db } = this.deps;
    const pending = await readMetaWithPrefix(db, WORKSHOP_PREFIX);
    if (pending.length === 0) return undefined;
    const session = (await readAccess(db))?.session;
    for (const row of pending) {
      if (session?.workshopMode) {
        const response = await this.fetcher(`/api/v1/groups/${session.groupId}/workshop-feedback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: row.value,
        });
        if (response.status === 410) return 'gone';
        if (response.status === 401) return 'revoked';
        if (response.status === 429 || response.status >= 500) {
          throw new Error(`Rückmeldung antwortet mit ${response.status}`);
        }
      }
      await writeMeta(db, row.key, undefined);
    }
    return undefined;
  }

  /**
   * Nach einer Offline-Phase entsteht E10, sofern Ereignisse erlaubt sind.
   * Meldet der Browser „offline“ erst, während der Abgleich schon läuft, belegt
   * dessen Antwort keine Rückkehr des Netzes. Die Phase bleibt dann offen, bis
   * ein späterer Abgleich den Server erreicht.
   */
  private async recordReconnect(started: Date) {
    const { db, questId } = this.deps;
    const from = await readMeta(db, OFFLINE_FROM);
    if (!from || Date.parse(from) > started.getTime()) return;
    const access = await readAccess(db);
    if (access && mayRecord(scopeFor(access.session), questId)) {
      const now = this.now();
      const offlineFrom = new Date(Math.min(Date.parse(from), now.getTime()));
      const queuedEvents = await countQueue(db);
      await enqueue(db, [
        createConnectivityEvent(questId, { offlineFrom, offlineUntil: now, queuedEvents }, now),
      ]);
    }
    await writeMeta(db, OFFLINE_FROM, undefined);
  }

  private async refreshSession(token: string, groupId: string): Promise<'ok' | 'gone' | 'revoked'> {
    const response = await this.fetcher(`/api/v1/groups/${groupId}/session`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.status === 410) {
      await this.gone();
      return 'gone';
    }
    if (response.status === 401) return 'revoked';
    if (!response.ok) return 'ok';
    const session = groupSession.parse(await response.json());
    await writeAccess(this.deps.db, { token, session });
    this.deps.onSession(session);
    return 'ok';
  }

  /** Abgelehnt: Das Gerät merkt es sich, bis die Gruppe neu beitritt. */
  private async revoked() {
    await writeMeta(this.deps.db, REVOKED, this.now().toISOString());
    this.deps.onRevoked?.();
    await this.publish({ syncing: false, problem: 'unauthorized' });
  }

  private async gone() {
    await clearGroupData(this.deps.db);
    this.deps.onGone();
    await this.publish({ syncing: false, problem: undefined, pending: 0 });
  }
}
