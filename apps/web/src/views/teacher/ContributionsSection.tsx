import { useMemo } from 'react';
import { Link } from 'react-router';
import { renderCollageSvg } from '@gartway-quest/shared/collage';
import type { Decision, TeacherClass, TeacherContribution } from '@gartway-quest/shared/teacher';
import { Badge, Button, StatusMessage } from '../../design/components/index.ts';
import { useDecide, useRefreshWorkspace, type TeacherApiError } from '../../teacher/api.ts';
import { STATE_NAMES, formatDateTime, plural } from '../../teacher/format.ts';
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
  groupName,
  writable,
  onDecide,
  busy,
}: {
  contribution: TeacherContribution;
  groupName: string;
  writable: boolean;
  onDecide: (decision: Decision) => void;
  busy: boolean;
}) {
  const svg = useMemo(() => renderCollageSvg(contribution.input), [contribution.input]);
  return (
    <li className="teacher-card teacher-contribution">
      <div
        className="teacher-contribution__image"
        role="img"
        aria-label={`Item-Collage der Gruppe ${groupName} mit ${plural(contribution.input.itemIds.length, 'Item', 'Items')}`}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="teacher-contribution__body">
        <p className="teacher-contribution__group">Gruppe {groupName}</p>
        <Badge tone={STATE_TONE[contribution.state]}>{STATE_NAMES[contribution.state]}</Badge>
        <p className="teacher-contribution__meta">
          Eingereicht {formatDateTime(contribution.createdAt)}
          {contribution.decidedAt && `, entschieden ${formatDateTime(contribution.decidedAt)}`}
        </p>
        {writable && (
          <div className="teacher-contribution__actions">
            {ACTIONS[contribution.state].map((action) => (
              <Button
                key={action.decision}
                variant={action.decision === 'released' ? 'primary' : 'secondary'}
                disabled={busy}
                onClick={() => onDecide(action.decision)}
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
  // Neu eingereichte Bilder erscheinen ohne Neuladen
  useLiveClass(entry.id, useRefreshWorkspace());
  const names = new Map(entry.groups.map((group) => [group.id, group.name]));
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
            disabled={decide.isPending}
            onClick={() => decide.mutate({ ids: waiting.map((c) => c.id), decision: 'released' })}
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
        <ul className="teacher-contributions">
          {entry.contributions.map((contribution) => (
            <ContributionCard
              key={contribution.id}
              contribution={contribution}
              groupName={names.get(contribution.groupId) ?? 'ohne Namen'}
              writable={writable}
              busy={decide.isPending}
              onDecide={(decision) => decide.mutate({ ids: [contribution.id], decision })}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
