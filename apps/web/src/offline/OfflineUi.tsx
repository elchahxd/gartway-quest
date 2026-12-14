import { useEffect, useId, useRef, useState } from 'react';
import { GROUP_FIGURE_NAMES } from '@gartway-quest/shared/groups';
import { announce } from '../design/announce.tsx';
import { AnnouncedText, Button, ButtonLink, Progress } from '../design/components/index.ts';
import { Icon, type IconName } from '../design/Icon.tsx';
import { FigureImage } from '../graphics/figures.tsx';
import { useGroup } from './GroupProvider.tsx';
import type { SyncStatus } from './sync.ts';
import { applyUpdate, useWorkerState } from './serviceWorker.ts';
import {
  isAppleMobile,
  isStandalone,
  QUEST_BUDGET_BYTES,
  useTravelPack,
  type StorageInfo,
  type TravelState,
} from './travelPack.ts';

type Tone = 'ok' | 'wait' | 'off' | 'warn';

interface Described {
  tone: Tone;
  icon: IconName;
  short: string;
  long: string;
}

const time = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });

function events(count: number) {
  return count === 1 ? 'Ein Ereignis wartet' : `${count} Ereignisse warten`;
}

export function describeStatus(status: SyncStatus, unsaved: number): Described {
  if (unsaved > 0) {
    return {
      tone: 'warn',
      icon: 'info',
      short: 'Nicht gesichert',
      long:
        unsaved === 1
          ? 'Ein Ergebnis ist noch nicht auf dem Gerät gesichert. Es bleibt sichtbar. Lasst die Seite offen und sichert es noch einmal.'
          : `${unsaved} Ergebnisse sind noch nicht auf dem Gerät gesichert. Sie bleiben sichtbar. Lasst die Seite offen und sichert sie noch einmal.`,
    };
  }
  // Vor „Offline“: Auch mit Netz ginge nichts an den Server, bis die Gruppe neu beitritt
  if (status.problem === 'unauthorized') {
    const waiting =
      status.pending > 0
        ? `${events(status.pending)} auf dem Gerät. Meldet es mit dem Klassencode wieder als eure Gruppe an, dann ${status.pending === 1 ? 'geht es' : 'gehen sie'} an den Server.`
        : 'Meldet es mit dem Klassencode wieder als eure Gruppe an.';
    return {
      tone: 'warn',
      icon: 'info',
      short: 'Neu anmelden',
      long: `Der Server nimmt von diesem Gerät nichts mehr an, etwa weil eure Lehrkraft ein neues Gerät für eure Gruppe zugelassen hat. ${waiting}`,
    };
  }
  if (!status.online) {
    return {
      tone: 'off',
      icon: 'offline',
      short: status.pending > 0 ? `Offline, ${status.pending} warten` : 'Offline',
      long:
        status.pending > 0
          ? `Gerade ohne Netz. Ihr könnt weiterspielen. ${events(status.pending)} auf den Abgleich, sobald wieder Netz da ist.`
          : 'Gerade ohne Netz. Ihr könnt weiterspielen. Alles wird abgeglichen, sobald wieder Netz da ist.',
    };
  }
  if (status.syncing) {
    return {
      tone: 'wait',
      icon: 'sync',
      short: 'Gleicht ab',
      long: 'Das Gerät gleicht gerade ab.',
    };
  }
  if (status.problem === 'server') {
    return {
      tone: 'warn',
      icon: 'cloud',
      short: status.pending > 0 ? `${status.pending} warten` : 'Abgleich später',
      long: `Der Server antwortet gerade nicht. Ihr könnt weiterspielen, nichts geht verloren. ${status.pending > 0 ? `${events(status.pending)}. ` : ''}Das Gerät versucht es von selbst wieder.`,
    };
  }
  if (status.pending > 0) {
    return {
      tone: 'wait',
      icon: 'sync',
      short: `${status.pending} warten`,
      long: `${events(status.pending)} auf den Abgleich.`,
    };
  }
  return {
    tone: 'ok',
    icon: 'check',
    short: 'Abgeglichen',
    long: status.lastSyncedAt
      ? `Alles ist abgeglichen, zuletzt um ${time.format(new Date(status.lastSyncedAt))} Uhr.`
      : 'Alles ist abgeglichen.',
  };
}

/**
 * Papierfähnchen in der Kopfleiste. Es zeigt in Worten, ob das Gerät online
 * ist, wie viele Ereignisse warten und ob alles abgeglichen ist.
 */
export function SyncFlag() {
  const { access, status, unsaved, syncNow, retrySave } = useGroup();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  if (!access) return null;
  const described = describeStatus(status, unsaved.length);
  const session = access.session;

  return (
    <div className="sync-flag" ref={wrapper}>
      <button
        ref={button}
        type="button"
        className={`sync-flag__button sync-flag__button--${described.tone}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name={described.icon} size={20} />
        <span className="sync-flag__short">{described.short}</span>
        <span className="visually-hidden">, Abgleich und Gruppe</span>
      </button>
      <span className="visually-hidden" role="status">
        {described.short}
      </span>
      <div id={panelId} className="sync-flag__panel paper-texture" hidden={!open}>
        <div className="sync-flag__group">
          {session.figure && <FigureImage figure={session.figure} size={56} />}
          <div>
            <p className="sync-flag__group-name">Gruppe {session.name}</p>
            <p className="sync-flag__class">
              {session.classLabel}
              {session.figure ? `, Figur ${GROUP_FIGURE_NAMES[session.figure]}` : ''}
            </p>
          </div>
        </div>
        <p className="sync-flag__long">{described.long}</p>
        <div className="sync-flag__actions">
          {unsaved.length > 0 ? (
            <Button icon="sync" onClick={retrySave}>
              Noch einmal sichern
            </Button>
          ) : status.problem === 'unauthorized' ? (
            <ButtonLink to="/beitreten" icon="forward">
              Gerät neu anmelden
            </ButtonLink>
          ) : (
            <Button
              icon="sync"
              variant="secondary"
              onClick={syncNow}
              disabled={!status.online}
              aria-disabled={status.syncing || undefined}
            >
              Jetzt abgleichen
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

const UPDATE_TEXT = 'Eine neue Fassung der App ist bereit. Euer Stand bleibt erhalten.';

/** Hinweis auf eine neue Fassung. Die alte bleibt bis zum Neuladen nutzbar. Angesagt über die Region der App. */
export function UpdateNotice() {
  const worker = useWorkerState();
  useEffect(() => {
    if (worker.updateWaiting) announce(UPDATE_TEXT);
  }, [worker.updateWaiting]);
  if (!worker.updateWaiting) return null;
  return (
    <div className="update-notice paper-texture">
      <p>{UPDATE_TEXT}</p>
      <Button icon="sync" onClick={applyUpdate}>
        Neu laden
      </Button>
    </div>
  );
}

const megabytes = (bytes: number) => {
  const digits = bytes < 1024 * 1024 ? 2 : 1;
  const format = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${format.format(bytes / 1024 / 1024)} MB`;
};

function persistenceText(storage: StorageInfo) {
  if (storage.persisted === true)
    return 'Der Browser hat zugesagt, die Daten nicht von selbst zu löschen.';
  if (storage.persisted === false) {
    return 'Der Browser hat keine Zusage gegeben. Bei wenig Speicherplatz kann er die Daten löschen.';
  }
  return undefined;
}

function TravelStatus({ state }: { state: TravelState }) {
  switch (state.kind) {
    case 'checking':
      return <p className="travel__text">Das Gerät prüft, was schon geladen ist.</p>;
    case 'unsupported':
      return (
        <p className="travel__text">
          Dieser Browser kann die Quest nicht für unterwegs speichern. Online funktioniert alles.
        </p>
      );
    case 'loading':
      return (
        <Progress
          value={state.total ? Math.round((state.loaded / state.total) * 10) : 0}
          total={10}
          label="Ladefortschritt"
          text={
            state.total ? `${megabytes(state.loaded)} von ${megabytes(state.total)}` : 'Startet'
          }
        />
      );
    case 'error':
      return (
        <AnnouncedText as="p" className="travel__text travel__text--warn">
          {state.message}
        </AnnouncedText>
      );
    default:
      return null;
  }
}

/**
 * „Für unterwegs laden“: lädt das Questpaket vollständig, prüft Größe und
 * Prüfsumme und zeigt „Bereit für unterwegs“ erst nach der Prüfung durch den
 * Service Worker. Version, Dateizahl, Speicher und die Zusage des Browsers
 * stehen aufgeklappt unter „Details“, die Kinder lesen nur, was sie tun sollen.
 */
export function TravelPanel({ questId, questTitle }: { questId: string; questTitle: string }) {
  const { state, storage, download } = useTravelPack(questId);
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  // Angesagt wird das Ende des Ladens, nicht ein Stand, der schon beim Öffnen bereit ist
  const before = useRef(state.kind);
  useEffect(() => {
    if (state.kind === 'ready' && before.current === 'loading') {
      // Mit dem Laden verschwindet die Taste. Stand der Fokus auf ihr, geht er an die Überschrift.
      const active = document.activeElement;
      if (!active || active === document.body || !active.isConnected) heading.current?.focus();
      announce('Bereit für unterwegs.');
    }
    before.current = state.kind;
  }, [state.kind]);
  const persistence = persistenceText(storage);
  const apple = isAppleMobile() && !isStandalone();
  return (
    <section className="travel" aria-labelledby={headingId}>
      <h2 ref={heading} id={headingId} className="travel__title" tabIndex={-1}>
        Für unterwegs
      </h2>
      {state.kind === 'ready' ? (
        <>
          <p className="travel__ready">
            <Icon name="check" />
            <span>Bereit für unterwegs</span>
          </p>
          <p className="travel__text">
            Öffnet die App vor dem Ausflug noch einmal, dann bleibt alles auf dem Gerät.
          </p>
          <details className="travel__details">
            <summary>Details</summary>
            <div className="travel__details-body">
              <p className="travel__text">
                „{questTitle}“ in Version {state.entry.version} ist vollständig auf diesem Gerät,
                mit App, Schriften, Grafiken und allen Inhalten. Geprüft wurden {state.files}{' '}
                Dateien.
              </p>
              {storage.usageBytes !== undefined && (
                <p className="travel__text">
                  Belegt auf dem Gerät: {megabytes(storage.usageBytes)}
                  {storage.usageBytes > QUEST_BUDGET_BYTES ? '.' : ', unter dem Ziel von 15 MB.'}
                </p>
              )}
              {persistence && <p className="travel__text">{persistence}</p>}
            </div>
          </details>
        </>
      ) : (
        <>
          <p className="travel__text">
            Ladet die Quest auf dieses Gerät. Dann funktioniert sie auch ohne Netz, und alles wird
            später abgeglichen.
          </p>
          <TravelStatus state={state} />
          {/* Während des Ladens bleibt die Taste gesperrt stehen und behält den Fokus */}
          {(state.kind === 'idle' || state.kind === 'error' || state.kind === 'loading') && (
            <Button
              icon="arrowDown"
              aria-disabled={state.kind === 'loading' || undefined}
              onClick={() => {
                if (state.kind !== 'loading') void download();
              }}
            >
              Für unterwegs laden
            </Button>
          )}
        </>
      )}
      {apple && (
        <p className="travel__text travel__text--small">
          Auf iPad und iPhone behält die App ihre Daten zuverlässiger, wenn ihr sie über „Teilen“
          und „Zum Home-Bildschirm“ ablegt.
        </p>
      )}
    </section>
  );
}
