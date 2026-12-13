import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { DASHBOARD_NOTICE, type GroupStatus } from '@gartway-quest/shared/dashboard';
import type { TeacherClass } from '@gartway-quest/shared/teacher';
import { Icon } from '../../design/Icon.tsx';
import { Button, StatusMessage } from '../../design/components/index.ts';
import { useQuestPackage } from '../../content/packages.ts';
import { FigureImage } from '../../graphics/figures.tsx';
import { useClassOverview, useRefreshWorkspace } from '../../teacher/api.ts';
import { MiniBar } from './MiniBar.tsx';

/** Fester Hinweis auf jeder Ansicht des Dashboards */
export function DashboardNotice() {
  return (
    <p className="dashboard-notice">
      <Icon name="info" size={20} />
      <span>{DASHBOARD_NOTICE}</span>
    </p>
  );
}

// Ohne Sekunden: Die Uhrzeit ändert sich so nur einmal in der Minute
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
  });
const dayTime = (iso: string) => {
  const date = new Date(iso);
  const today = new Date().toDateString() === date.toDateString();
  return today
    ? `heute, ${date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`
    : `${date.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}, ${date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`;
};

/**
 * Hält eine Ansicht der Lerngruppe aktuell: Der SSE-Kanal meldet Änderungen
 * wie neue Ereignisse oder ein eingereichtes Bild, `refresh` lädt dann neu.
 * Nach einer Wiederverbindung oder der Rückkehr in den Tab wird ebenfalls neu
 * geladen. Bricht der Kanal ab, wird alle fünf Sekunden abgerufen.
 */
export function useLiveClass(classId: string, refresh: () => void) {
  const [mode, setMode] = useState<'connecting' | 'live' | 'polling'>('connecting');
  const refetch = useRef(refresh);
  refetch.current = refresh;

  useEffect(() => {
    let source: EventSource | undefined;
    let poll: number | undefined;
    const startPolling = () => {
      setMode('polling');
      if (poll) return;
      poll = window.setInterval(() => refetch.current(), 5000);
    };
    const stopPolling = () => {
      if (poll) window.clearInterval(poll);
      poll = undefined;
    };
    const connect = () => {
      source?.close();
      if (typeof EventSource === 'undefined') {
        startPolling();
        return;
      }
      source = new EventSource(`/api/v1/teacher/classes/${classId}/stream`);
      source.addEventListener('ready', () => {
        setMode('live');
        stopPolling();
        refetch.current();
      });
      source.addEventListener('changed', () => refetch.current());
      source.addEventListener('error', startPolling);
    };
    // Ohne Netz trennt die Übersicht den Kanal selbst und fragt weiter nach.
    const onOffline = () => {
      source?.close();
      source = undefined;
      startPolling();
    };
    const onOnline = () => {
      refetch.current();
      connect();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') refetch.current();
    };
    connect();
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      source?.close();
      stopPolling();
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [classId]);

  return mode;
}

/**
 * Übersicht mit Gesamtstand über einen Abruf, dazu der Bereich für die Zahl
 * wartender Bilder. Angehalten bleibt der letzte Stand stehen, bis die
 * Lehrkraft weiter aktualisiert (WCAG 2.2.2).
 */
function useLiveOverview(classId: string, paused: boolean) {
  const query = useClassOverview(classId, !paused);
  const refreshWorkspace = useRefreshWorkspace();
  const held = useRef(paused);
  held.current = paused;
  const mode = useLiveClass(classId, () => {
    if (held.current) return;
    void query.refetch();
    refreshWorkspace();
  });
  return { query, mode };
}

function GroupChip({ group }: { group: GroupStatus }) {
  return (
    <span className="dashboard-chip">
      {group.figure && <FigureImage figure={group.figure} size={28} />}
      <span>{group.name}</span>
    </span>
  );
}

/** Laufende Übersicht (F3): Station und Stand je Gruppe, als Orte und als Liste */
export function OverviewSection({ entry }: { entry: TeacherClass }) {
  const [paused, setPaused] = useState(false);
  const { query, mode } = useLiveOverview(entry.id, paused);
  const quest = useQuestPackage(entry.questId);
  const view = query.data;
  const places = quest.data?.pkg.places.filter((place) => entry.placeIds.includes(place.id)) ?? [];

  return (
    <div className="teacher-stack">
      <DashboardNotice />
      <div className="dashboard-status">
        <span className="dashboard-status__text">
          <span
            className={`dashboard-status__dot dashboard-status__dot--${paused ? 'paused' : mode}`}
            aria-hidden="true"
          />
          {/* Nur der Modus steht in der Region. Uhrzeit, Knopf und Klassencode stehen daneben,
              sonst liest NVDA mit Chrome bei jedem Abruf den ganzen Block. */}
          <span role="status">
            {paused
              ? 'Angehalten, neue Stationen erscheinen erst nach „Weiter aktualisieren“.'
              : mode === 'live'
                ? 'Aktuell, neue Stationen erscheinen ohne Neuladen.'
                : mode === 'polling'
                  ? 'Verbindung unterbrochen. Die Übersicht fragt alle 5 Sekunden nach.'
                  : 'Verbindung wird aufgebaut.'}
          </span>
          {view && <span> Zuletzt aktualisiert um {time(view.generatedAt)} Uhr.</span>}
        </span>
        <Button
          variant="quiet"
          icon={paused ? 'play' : 'pause'}
          onClick={() => {
            if (paused) void query.refetch();
            setPaused(!paused);
          }}
        >
          {paused ? 'Weiter aktualisieren' : 'Aktualisierung anhalten'}
        </Button>
        <span className="dashboard-status__code">
          Klassencode <strong className="teacher-code">{entry.classCode}</strong>
        </span>
      </div>
      {query.isError && (
        <StatusMessage kind="problem">
          Die Übersicht ließ sich gerade nicht laden. Sie versucht es weiter.
        </StatusMessage>
      )}
      {view && (
        <>
          <section className="dashboard-places" aria-labelledby="orte-titel">
            <h3 id="orte-titel" className="visually-hidden">
              Gruppen nach Ort
            </h3>
            {places.map((place) => {
              const here = view.groups.filter((group) => group.current?.placeId === place.id);
              return (
                <div key={place.id} className="teacher-card dashboard-place">
                  <h4>{place.name}</h4>
                  {here.length === 0 ? (
                    <p className="teacher-note">Gerade keine Gruppe hier.</p>
                  ) : (
                    <ul>
                      {here.map((group) => (
                        <li key={group.groupId}>
                          <GroupChip group={group} />
                          <span className="dashboard-place__station">
                            {group.current!.stationTitle}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </section>
          <div className="teacher-card">
            <h3>Alle Gruppen</h3>
            <div className="teacher-table-wrap">
              <table className="teacher-table">
                <thead>
                  <tr>
                    <th scope="col">Gruppe</th>
                    <th scope="col">Station jetzt</th>
                    <th scope="col">Stationen abgeschlossen</th>
                    <th scope="col">Zuletzt aktiv</th>
                  </tr>
                </thead>
                <tbody>
                  {view.groups.map((group) => (
                    <tr key={group.groupId} data-group={group.name}>
                      <th scope="row">
                        <Link
                          to={`/lehrkraefte/klasse/${entry.id}/gruppe/${group.groupId}`}
                          className="teacher-group-name"
                        >
                          {group.figure && <FigureImage figure={group.figure} size={32} />}
                          <span>{group.name}</span>
                        </Link>
                      </th>
                      <td data-label="Station jetzt">
                        {group.current
                          ? `${group.current.placeName}, ${group.current.stationTitle}`
                          : group.lastActivityAt
                            ? 'an keiner Station'
                            : group.joined
                              ? 'beigetreten, noch nicht begonnen'
                              : 'noch nicht beigetreten'}
                      </td>
                      <td data-label="Stationen abgeschlossen">
                        <MiniBar part={group.completedStations} total={group.totalStations} />
                        {group.completedStations} von {group.totalStations}
                      </td>
                      <td data-label="Zuletzt aktiv">
                        {group.lastActivityAt ? dayTime(group.lastActivityAt) : 'noch nicht'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
