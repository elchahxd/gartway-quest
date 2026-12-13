import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router';
import { renderCollageSvg } from '@gartway-quest/shared/collage';
import type { Decision, TeacherClass, TeacherContribution } from '@gartway-quest/shared/teacher';
import { useQuestPackage } from '../../content/packages.ts';
import { Badge, Button, StatusMessage } from '../../design/components/index.ts';
import { useCollageDescription } from '../../graphics/collage-description.ts';
import { useDecide, useRefreshWorkspace, type TeacherApiError } from '../../teacher/api.ts';
import { STATE_NAMES, formatDateTime } from '../../teacher/format.ts';
import { useLiveClass } from './OverviewSection.tsx';
import { useTeacher } from './TeacherShell.tsx';

const STATE_TONE = {
  pending: 'sandstone',
  released: 'pine',
  rejected: 'muted',
  revoked: 'muted',
} as const;

const ACTIONS: Record<
  TeacherContribution['state'],
  Array<{ decision: Decision; label: string }>
> = {
  pending: [
    { decision: 'released', label: 'Freigeben' },
    { decision: 'rejected', label: 'Nicht freigeben' },
  ],
  released: [{ decision: 'revoked', label: 'Widerrufen' }],
  rejected: [{ decision: 'released', label: 'Doch freigeben' }],
  revoked: [{ decision: 'released', label: 'Wieder freigeben' }],
};

function ContributionCard({
  contribution,
  description,
  groupName,
  writable,
  onDecide,
  busy,
}: {
  contribution: TeacherContribution;
  /** Beschreibung des Bildes, dieselbe wie im Studio und auf der Galeriewand */
  description: string;
  groupName: string;
  writable: boolean;
  onDecide: (decision: Decision) => Promise<unknown>;
  busy: boolean;
}) {
  const svg = useMemo(() => renderCollageSvg(contribution.input), [contribution.input]);
  const actions = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);

  // Mit der Entscheidung tauschen die Knöpfe, der Fokus geht an den ersten neuen
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    actions.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [contribution.state]);
  return (
    <li className="teacher-card teacher-contribution">
      <div
        className="teacher-contribution__image"
        role="img"
        aria-label={description}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="teacher-contribution__body">
        <h3 className="teacher-contribution__group">Gruppe {groupName}</h3>
        <Badge tone={STATE_TONE[contribution.state]}>{STATE_NAMES[contribution.state]}</Badge>
        <p className="teacher-contribution__meta">
          Eingereicht {formatDateTime(contribution.createdAt)}
          {contribution.decidedAt && `, entschieden ${formatDateTime(contribution.decidedAt)}`}
        </p>
        {writable && (
          <div ref={actions} className="teacher-contribution__actions">
            {ACTIONS[contribution.state].map((action) => (
              <Button
                key={action.decision}
                variant={action.decision === 'released' ? 'primary' : 'secondary'}
                aria-disabled={busy || undefined}
                onClick={() => {
                  refocus.current = true;
                  onDecide(action.decision).catch(() => {
                    refocus.current = false;
                  });
                }}
              >
                {action.label}
                <span className="visually-hidden"> Bild der Gruppe {groupName}</span>
              </Button>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

/** Freigabe der Bildbeiträge, einzeln oder gesammelt. */
export function ContributionsSection({ entry }: { entry: TeacherClass }) {
  const { overview, writable } = useTeacher();
  const decide = useDecide();
  const list = useRef<HTMLUListElement>(null);
  const refocusList = useRef(false);
  const states = entry.contributions.map((contribution) => contribution.state).join();

  // Nach „Alle freigeben“ verschwindet der Knopf, der Fokus geht an das erste Bild der Liste
  useEffect(() => {
    if (!refocusList.current) return;
    refocusList.current = false;
    list.current
      ?.querySelector<HTMLButtonElement>('.teacher-contribution__actions button')
      ?.focus();
  }, [states]);
  // Neu eingereichte Bilder erscheinen ohne Neuladen
  useLiveClass(entry.id, useRefreshWorkspace());
  const names = new Map(entry.groups.map((group) => [group.id, group.name]));
  const describe = useCollageDescription(useQuestPackage(entry.questId).data?.pkg);
  const waiting = entry.contributions.filter((c) => c.state === 'pending');
  const key = overview.session.workspace.galleryKey;
  const wall = overview.session.workspace.kind === 'visitor' ? `/galerie?wand=${key}` : '/galerie';
  const api =
    overview.session.workspace.kind === 'visitor'
      ? `/api/v1/contributions?wand=${key}`
      : '/api/v1/contributions';

  return (
    <div className="teacher-stack">
      <div className="teacher-card teacher-contributions__intro">
        <p>
          Freigegebene Bilder erscheinen auf der <Link to={wall}>Galeriewand</Link> und über die
          offene Schnittstelle <a href={api}>{api}</a>. Ein Widerruf nimmt ein Bild überall sofort
          heraus. Die Bilder enthalten keine Namen.
        </p>
        {writable && waiting.length > 1 && (
          <Button
            aria-disabled={decide.isPending || undefined}
            onClick={() => {
              refocusList.current = true;
              decide.mutate(
                { ids: waiting.map((c) => c.id), decision: 'released' },
                {
                  onError: () => {
                    refocusList.current = false;
                  },
                },
              );
            }}
          >
            Alle {waiting.length} wartenden freigeben
          </Button>
        )}
        {decide.isError && (
          <StatusMessage kind="problem">{(decide.error as TeacherApiError).message}</StatusMessage>
        )}
      </div>
      {entry.contributions.length === 0 ? (
        <p className="teacher-empty">
          Noch kein Bildbeitrag. Gruppen reichen ihr Bild nach der finalen Quest im Studio ein.
        </p>
      ) : (
        <ul ref={list} className="teacher-contributions">
          {entry.contributions.map((contribution) => (
            <ContributionCard
              key={contribution.id}
              contribution={contribution}
              description={describe(contribution.input.itemIds, contribution.input.params)}
              groupName={names.get(contribution.groupId) ?? 'ohne Namen'}
              writable={writable}
              busy={decide.isPending}
              onDecide={(decision) => decide.mutateAsync({ ids: [contribution.id], decision })}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
