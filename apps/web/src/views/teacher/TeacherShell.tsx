import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate, Outlet, useOutletContext } from 'react-router';
import type { WorkspaceOverview } from '@gartway-quest/shared/teacher';
import {
  AnnouncedText,
  Button,
  Dialog,
  Loader,
  StatusMessage,
} from '../../design/components/index.ts';
import { TeacherHeader } from '../../layout/TeacherHeader.tsx';
import { useSignIn, useSignOut, useWorkspace, type TeacherApiError } from '../../teacher/api.ts';
import { formatDateTime } from '../../teacher/format.ts';

export interface TeacherContext {
  overview: WorkspaceOverview;
  /** Schreibrecht im aktuellen Bereich. In der Beispielklasse nie. */
  writable: boolean;
}

export function useTeacher() {
  return useOutletContext<TeacherContext>();
}

/** Hinweis oben im Bereich: Beispielklasse oder eigene Kopie. */
function WorkspaceBanner({ overview }: { overview: WorkspaceOverview }) {
  const navigate = useNavigate();
  const signIn = useSignIn();
  const signOut = useSignOut();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { session } = overview;

  if (!session.signedIn) {
    return (
      <section className="teacher-banner" aria-labelledby="banner-titel">
        <div className="teacher-banner__text">
          <h2 id="banner-titel" className="teacher-banner__title">
            Beispielklasse mit erfundenen Daten
          </h2>
          <p>
            Diese Klasse ist synthetisch und schreibgeschützt. Mit „Selbst ausprobieren“ bekommt ihr
            eine eigene Kopie für 24 Stunden mit Klassencode und QR-Code. Was ihr dort ändert, sieht
            niemand sonst.
          </p>
          {signIn.error && (
            <AnnouncedText as="p" className="teacher-banner__error">
              {(signIn.error as TeacherApiError).message}
            </AnnouncedText>
          )}
        </div>
        <Button
          icon="forward"
          aria-disabled={signIn.isPending || undefined}
          onClick={() =>
            signIn.mutate(undefined, {
              onSuccess: (result) => {
                const first = result.classes[0];
                navigate(first ? `/lehrkraefte/klasse/${first.id}/freigabe` : '/lehrkraefte');
              },
            })
          }
        >
          {signIn.isPending ? 'Kopie entsteht …' : 'Selbst ausprobieren'}
        </Button>
      </section>
    );
  }

  return (
    <section className="teacher-banner teacher-banner--own" aria-labelledby="banner-titel">
      <div className="teacher-banner__text">
        <h2 id="banner-titel" className="teacher-banner__title">
          Eure eigene Kopie
        </h2>
        <p>
          Gilt bis {formatDateTime(session.workspace.expiresAt ?? new Date().toISOString())}. Danach
          wird sie mit allen Daten gelöscht. Freigeben, Widerrufen und Löschen wirken nur hier.
        </p>
      </div>
      <Button variant="secondary" icon="trash" onClick={() => setConfirmDelete(true)}>
        Kopie jetzt löschen
      </Button>
      <Dialog
        open={confirmDelete}
        title="Kopie jetzt löschen?"
        onClose={() => {
          setConfirmDelete(false);
          signOut.reset();
        }}
      >
        <div className="teacher-dialog">
          <p>
            Alle Lerngruppen dieser Kopie werden sofort und endgültig gelöscht, mit allen
            Beobachtungen, Einordnungen und Bildbeiträgen. Die Geräte der Gruppen verlieren den
            Zugang. Was dort noch auf den Abgleich wartet, nimmt der Server nicht mehr an.
          </p>
          {signOut.error && (
            <StatusMessage kind="problem">
              {(signOut.error as TeacherApiError).message}
            </StatusMessage>
          )}
          <div className="teacher-dialog__actions">
            <Button
              icon="trash"
              aria-disabled={signOut.isPending || undefined}
              onClick={() =>
                signOut.mutate(undefined, {
                  // Erst schließt der Dialog, dann führt der Weg zur Beispielklasse
                  onSuccess: () => {
                    flushSync(() => setConfirmDelete(false));
                    navigate('/lehrkraefte');
                  },
                })
              }
            >
              Endgültig löschen
            </Button>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Abbrechen
            </Button>
          </div>
        </div>
      </Dialog>
    </section>
  );
}

/** Rahmen des Lehrkräftebereichs mit Kopfleiste, Hinweis und Anmeldestand. */
export function TeacherShell() {
  const workspace = useWorkspace();
  return (
    <div className="teacher">
      <TeacherHeader />
      <main id="inhalt" className="teacher__main">
        {workspace.isPending && (
          <div className="teacher__loading">
            <Loader text="Lehrkräftebereich wird geladen" />
          </div>
        )}
        {workspace.isError && (
          <section className="teacher__state" aria-labelledby="titel">
            <h1 id="titel">Der Lehrkräftebereich lässt sich gerade nicht laden</h1>
            <StatusMessage kind="problem">
              {(workspace.error as TeacherApiError).message ??
                'Der Lehrkräftebereich ist gerade nicht erreichbar.'}
            </StatusMessage>
            <p>
              Angelegte Lerngruppen und Beobachtungen bleiben auf dem Server gespeichert. Sobald er
              wieder antwortet, ist alles wieder da.
            </p>
            <Button icon="sync" onClick={() => workspace.refetch()}>
              Noch einmal laden
            </Button>
          </section>
        )}
        {workspace.data && (
          <>
            <WorkspaceBanner overview={workspace.data} />
            <Outlet
              context={
                {
                  overview: workspace.data,
                  writable:
                    workspace.data.session.signedIn && !workspace.data.session.workspace.readOnly,
                } satisfies TeacherContext
              }
            />
            <footer className="teacher__footer">
              <p>
                <strong>{workspace.data.session.provider.name}.</strong>{' '}
                {workspace.data.session.provider.notice}
              </p>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}
