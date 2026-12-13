import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createStationEvent, mayRecord, type StationContext } from '@gartway-quest/shared/engine';
import type { GroupEvent } from '@gartway-quest/shared/events';
import { joinResponse, type GroupFigure } from '@gartway-quest/shared/groups';
import {
  workshopFeedbackSubmission,
  type WorkshopFeedbackSubmission,
} from '@gartway-quest/shared/workshop';
import { DEFAULT_QUEST_ID } from '../content/packages.ts';
import { ActiveTime } from '../play/activeTime.ts';
import { RecordingProvider, type Recording } from '../play/recording.tsx';
import { CompletionKeeper } from './keeper.ts';
import {
  clearGroupData,
  openStore,
  readAccess,
  readMeta,
  readMetaWithPrefix,
  readProgress,
  saveEntry,
  writeAccess,
  writeMeta,
  type Completion,
  type GroupAccess,
  type QuestDb,
} from './store.ts';
import { REVOKED, scopeFor, SyncManager, WORKSHOP_PREFIX, type SyncStatus } from './sync.ts';

export class JoinError extends Error {
  constructor(
    message: string,
    readonly code: 'not_found' | 'taken' | 'network' | 'other',
  ) {
    super(message);
  }
}

interface GroupContextValue {
  ready: boolean;
  /** Ablage nicht verfügbar, etwa im privaten Modus mancher Browser */
  storageMissing: boolean;
  access: GroupAccess | undefined;
  /** Der Server nimmt von diesem Gerät nichts mehr an, etwa nach „Neues Gerät“. Neu beitreten hilft. */
  revoked: boolean;
  progress: Completion[];
  unsaved: Completion[];
  status: SyncStatus;
  /**
   * Beitreten. Bei derselben Gruppe bleiben Warteschlange und Fortschritt und
   * gehen mit dem neuen Zugang an den Server. Eine andere Gruppe löscht sie,
   * deshalb nur mit `replace`, nach einer Rückfrage.
   */
  join: (
    code: string,
    groupId: string,
    figure: GroupFigure,
    options?: { replace?: boolean },
  ) => Promise<void>;
  syncNow: () => void;
  retrySave: () => void;
  /** Kleine Merkzettel der Gruppe auf dem Gerät, etwa der Entwurf im Studio */
  recall: (key: string) => Promise<string | undefined>;
  remember: (key: string, value: string) => Promise<void>;
  /**
   * Legt eine Rückmeldung aus dem Werkstatt-Modus zum Senden ab. Ohne
   * eingeschalteten Werkstatt-Modus geschieht nichts, auch nicht auf dem Gerät.
   */
  sendWorkshopFeedback: (feedback: WorkshopFeedbackSubmission) => Promise<boolean>;
}

const INITIAL_STATUS: SyncStatus = {
  online: true,
  pending: 0,
  syncing: false,
  lastSyncedAt: undefined,
  problem: undefined,
};

const GroupContext = createContext<GroupContextValue | null>(null);

function mergeProgress(list: Completion[], completion: Completion) {
  return [...list.filter((entry) => entry.gameId !== completion.gameId), completion];
}

const STARTED = 'station-started/';
const ACTIVE = 'station-active/';
const stationKey = (context: StationContext) => `${context.questId}/${context.stationId}`;

/**
 * Hält den Gruppenzugang des Geräts, den Fortschritt und den Abgleich.
 * Ohne beigetretene Gruppe gilt „Ausprobieren ohne Klasse“.
 */
export function GroupProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<QuestDb>();
  const [ready, setReady] = useState(false);
  const [storageMissing, setStorageMissing] = useState(false);
  const [access, setAccess] = useState<GroupAccess>();
  const [revoked, setRevoked] = useState(false);
  const [progress, setProgress] = useState<Completion[]>([]);
  const [unsaved, setUnsaved] = useState<Completion[]>([]);
  const [status, setStatus] = useState<SyncStatus>(INITIAL_STATUS);
  const sync = useRef<SyncManager>(undefined);
  const keeper = useRef<CompletionKeeper>(undefined);
  const activeTime = useRef(new ActiveTime());
  const started = useRef(new Set<string>());
  const accessRef = useRef<GroupAccess>(undefined);
  accessRef.current = access;

  useEffect(() => {
    let cancelled = false;
    let manager: SyncManager | undefined;
    openStore()
      .then(async (opened) => {
        // Nach Ablauf des Zugangs entfernt das Gerät beim Öffnen alle Daten der
        // Gruppe, auch ohne Netz. Ausstehende Ereignisse würde der Server
        // ohnehin nicht mehr annehmen.
        const previous = await readAccess(opened);
        if (previous && Date.parse(previous.session.accessExpiresAt) <= Date.now()) {
          await clearGroupData(opened);
        }
        const [storedAccess, storedProgress, startedRows, activeRows, revokedAt] =
          await Promise.all([
            readAccess(opened),
            readProgress(opened),
            readMetaWithPrefix(opened, STARTED),
            readMetaWithPrefix(opened, ACTIVE),
            readMeta(opened, REVOKED),
          ]);
        if (cancelled) return;
        for (const row of startedRows) started.current.add(row.key.slice(STARTED.length));
        for (const row of activeRows) {
          activeTime.current.restore(row.key.slice(ACTIVE.length), Number(row.value) || 0);
        }
        setDb(opened);
        setAccess(storedAccess);
        setRevoked(Boolean(storedAccess && revokedAt));
        // Abgelehnt bleibt abgelehnt, auch bevor der erste Abgleich läuft: nie kurz „Abgeglichen“
        if (storedAccess && revokedAt) {
          setStatus((current) => ({ ...current, problem: 'unauthorized' }));
        }
        setProgress(storedAccess ? storedProgress : []);
        keeper.current = new CompletionKeeper((entry) => saveEntry(opened, entry));
        manager = new SyncManager({
          db: opened,
          questId: DEFAULT_QUEST_ID,
          onStatus: setStatus,
          onSession: (session) =>
            setAccess((current) => (current ? { ...current, session } : current)),
          onGone: () => {
            started.current.clear();
            activeTime.current = new ActiveTime();
            setAccess(undefined);
            setRevoked(false);
            setProgress([]);
          },
          onRevoked: () => setRevoked(true),
        });
        sync.current = manager;
        manager.start();
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setStorageMissing(true);
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
      manager?.stop();
    };
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') activeTime.current.resume();
      else activeTime.current.pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  /** Ohne Gruppe bleibt alles im Speicher dieser Seite und verschwindet beim Schließen. */
  const keep = useCallback(
    (
      events: GroupEvent[],
      completion?: Completion,
      meta = [] as Array<{ key: string; value: string }>,
    ) => {
      if (completion) setProgress((list) => mergeProgress(list, completion));
      const current = keeper.current;
      if (!current || !accessRef.current) return;
      void current.record({ events, completion, meta }).then((saved) => {
        setUnsaved(current.unsaved);
        if (saved && events.length > 0) void sync.current?.sync();
      });
    },
    [],
  );

  const record = useCallback(
    (events: GroupEvent[], completion?: Completion) => {
      const meta = completion
        ? [
            {
              key: `${ACTIVE}${stationKey(completion)}`,
              value: String(activeTime.current.seconds(stationKey(completion))),
            },
          ]
        : [];
      keep(events, completion, meta);
    },
    [keep],
  );

  const enterStation = useCallback(
    (context: StationContext) => {
      const key = stationKey(context);
      activeTime.current.enter(key, document.visibilityState === 'visible');
      const current = accessRef.current;
      if (!current || started.current.has(key)) return;
      started.current.add(key);
      const allowed = mayRecord(scopeFor(current.session), context.questId, context.placeId);
      const events = allowed ? [createStationEvent({ type: 'E1', phase: 'started' }, context)] : [];
      keep(events, undefined, [{ key: `${STARTED}${key}`, value: new Date().toISOString() }]);
    },
    [keep],
  );

  const leaveStation = useCallback(() => activeTime.current.leave(), []);
  const activeSeconds = useCallback(
    (context: StationContext) => activeTime.current.seconds(stationKey(context)),
    [],
  );

  const retrySave = useCallback(() => {
    const current = keeper.current;
    if (!current) return;
    void current.flush().then((saved) => {
      setUnsaved(current.unsaved);
      if (saved) void sync.current?.sync();
    });
  }, []);

  const join = useCallback(
    async (code: string, groupId: string, figure: GroupFigure, { replace = false } = {}) => {
      if (!db) throw new JoinError('Dieses Gerät kann gerade nichts speichern.', 'other');
      const previous = await readAccess(db);
      const otherGroup = previous !== undefined && previous.session.groupId !== groupId;
      if (otherGroup && !replace) {
        throw new JoinError('Auf diesem Gerät liegt noch der Stand einer anderen Gruppe.', 'other');
      }
      let response: Response;
      try {
        response = await fetch(
          `/api/v1/classes/${encodeURIComponent(code)}/groups/${groupId}/join`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ figure }),
          },
        );
      } catch {
        throw new JoinError('Zum Beitreten braucht das Gerät einmal eine Verbindung.', 'network');
      }
      if (response.status === 404)
        throw new JoinError('Diesen Klassencode gibt es nicht.', 'not_found');
      if (response.status === 409) {
        throw new JoinError(
          'Diese Gruppe ist schon auf einem anderen Gerät angemeldet. Eure Lehrkraft kann sie freigeben.',
          'taken',
        );
      }
      if (!response.ok) throw new JoinError('Der Beitritt hat gerade nicht geklappt.', 'other');
      const body = joinResponse.parse(await response.json());
      const stored = { token: body.token, session: body.session };
      // Erst nach dem Beitritt: Scheitert er, bleibt der Stand der bisherigen Gruppe
      if (otherGroup) await clearGroupData(db);
      await writeAccess(db, stored);
      await writeMeta(db, REVOKED, undefined);
      if (previous?.session.groupId !== groupId) {
        started.current.clear();
        activeTime.current = new ActiveTime();
      }
      setRevoked(false);
      setAccess(stored);
      setProgress(await readProgress(db));
      void sync.current?.sync();
    },
    [db],
  );

  const syncNow = useCallback(() => void sync.current?.sync(), []);

  const recall = useCallback(
    async (key: string) => (db && accessRef.current ? readMeta(db, `note/${key}`) : undefined),
    [db],
  );
  const remember = useCallback(
    async (key: string, value: string) => {
      if (db && accessRef.current) await writeMeta(db, `note/${key}`, value);
    },
    [db],
  );

  const sendWorkshopFeedback = useCallback(
    async (feedback: WorkshopFeedbackSubmission) => {
      if (!db || !accessRef.current?.session.workshopMode) return false;
      const checked = workshopFeedbackSubmission.parse(feedback);
      await writeMeta(db, `${WORKSHOP_PREFIX}${checked.id}`, JSON.stringify(checked));
      void sync.current?.sync();
      return true;
    },
    [db],
  );

  const value = useMemo(
    () => ({
      ready,
      storageMissing,
      access,
      revoked,
      progress,
      unsaved,
      status,
      join,
      syncNow,
      retrySave,
      recall,
      remember,
      sendWorkshopFeedback,
    }),
    [
      ready,
      storageMissing,
      access,
      revoked,
      progress,
      unsaved,
      status,
      join,
      syncNow,
      retrySave,
      recall,
      remember,
      sendWorkshopFeedback,
    ],
  );
  const scope = useMemo(() => scopeFor(access?.session), [access?.session]);
  const completed = useMemo(() => new Set(progress.map((entry) => entry.gameId)), [progress]);
  const recording = useMemo<Recording>(
    () => ({ scope, completed, record, enterStation, leaveStation, activeSeconds }),
    [scope, completed, record, enterStation, leaveStation, activeSeconds],
  );

  return (
    <GroupContext.Provider value={value}>
      <RecordingProvider value={recording}>{children}</RecordingProvider>
    </GroupContext.Provider>
  );
}

export function useGroup(): GroupContextValue {
  const context = useContext(GroupContext);
  if (!context) throw new Error('useGroup außerhalb von GroupProvider');
  return context;
}
