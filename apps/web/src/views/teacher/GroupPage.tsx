import { useId, useState } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router';
import {
  COMPETENCE_LEVELS,
  COMPETENCE_LEVEL_NAMES,
  type CompetenceLevel,
} from '@gartway-quest/shared/content';
import {
  AnnouncedText,
  Button,
  ButtonLink,
  Dialog,
  Loader,
  StatusMessage,
} from '../../design/components/index.ts';
import { FigureImage } from '../../graphics/figures.tsx';
import {
  useAssess,
  useDeleteGroup,
  useObservations,
  type TeacherApiError,
} from '../../teacher/api.ts';
import { DashboardNotice } from './OverviewSection.tsx';
import { ContextHints, Origin, OriginLegend, StatementLine, usedEventTypes } from './Origin.tsx';
import { useTeacher } from './TeacherShell.tsx';

function AssessmentSelect({
  groupId,
  taskId,
  title,
  value,
  disabled,
}: {
  groupId: string;
  taskId: string;
  title: string;
  value: CompetenceLevel | null;
  disabled: boolean;
}) {
  const assess = useAssess(groupId);
  const id = useId();
  const [draft, setDraft] = useState<CompetenceLevel | null | undefined>();
  const selected = draft === undefined ? value : draft;
  return (
    <>
      <label htmlFor={id} className="visually-hidden">
        Einordnung für {title}
      </label>
      {/* Der Rahmen zeigt den Fokus auch in WebKit (teacher.css) */}
      <span className="teacher-select-frame">
        <select
          id={id}
          className="teacher-select"
          value={selected ?? ''}
          disabled={disabled}
          onChange={(event) => setDraft((event.target.value || null) as CompetenceLevel | null)}
        >
          <option value="">Noch nicht eingeordnet</option>
          {COMPETENCE_LEVELS.map((level) => (
            <option key={level} value={level}>
              {COMPETENCE_LEVEL_NAMES[level]}
            </option>
          ))}
        </select>
      </span>
      {!disabled && (
        <Button
          variant="secondary"
          aria-disabled={assess.isPending || selected === value}
          onClick={() => {
            if (!assess.isPending && selected !== value) assess.mutate({ taskId, level: selected });
          }}
        >
          Einordnung speichern<span className="visually-hidden"> für {title}</span>
        </Button>
      )}
      <span role="status">
        {assess.isSuccess && selected === value ? 'Einordnung gespeichert.' : ''}
      </span>
      {assess.isError && (
        <AnnouncedText as="span" className="teacher-form__error">
          {(assess.error as TeacherApiError).message}
        </AnnouncedText>
      )}
    </>
  );
}

/** Löschen aller Daten einer Gruppe mit Rückfrage (F8). Danach geht es zur Übersicht. */
function DeleteGroup({
  classId,
  groupId,
  name,
}: {
  classId: string;
  groupId: string;
  name: string;
}) {
  const navigate = useNavigate();
  const remove = useDeleteGroup();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" icon="trash" onClick={() => setOpen(true)}>
        Gruppe löschen
      </Button>
      <Dialog open={open} title={`Gruppe ${name} löschen?`} onClose={() => setOpen(false)}>
        <div className="teacher-dialog">
          <p>
            Alle Beobachtungen, Einordnungen und Bildbeiträge dieser Gruppe werden sofort und
            endgültig gelöscht. Das Gerät der Gruppe verliert den Zugang.
          </p>
          {remove.isError && (
            <AnnouncedText as="p" className="teacher-form__error">
              {(remove.error as TeacherApiError).message}
            </AnnouncedText>
          )}
          <div className="teacher-dialog__actions">
            <Button
              icon="trash"
              aria-disabled={remove.isPending || undefined}
              onClick={() =>
                remove.mutate(groupId, {
                  onSuccess: () => {
                    setOpen(false);
                    navigate(`/lehrkraefte/klasse/${classId}/uebersicht`, {
                      state: { deleted: name },
                    });
                  },
                })
              }
            >
              Endgültig löschen
            </Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Behalten
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

/** Gruppenansicht (F4) und Kompetenzraster (F5) einer Gruppe */
export function GroupPage() {
  const { overview, writable } = useTeacher();
  const { classId = '', groupId = '' } = useParams();
  const query = useObservations(groupId);
  const entry = overview.classes.find((candidate) => candidate.id === classId);
  const data = query.data;

  return (
    <div className="teacher-page">
      <nav className="teacher-crumbs" aria-label="Pfad">
        <NavLink to="/lehrkraefte" end>
          Lerngruppen
        </NavLink>
        <span aria-hidden="true">/</span>
        <NavLink to={`/lehrkraefte/klasse/${classId}/uebersicht`}>
          {entry?.label ?? 'Lerngruppe'}
        </NavLink>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{data ? `Gruppe ${data.group.name}` : 'Gruppe'}</span>
      </nav>
      {query.isPending && <Loader text="Die Beobachtungen werden geladen" />}
      {query.isError && (
        <StatusMessage kind="problem">{(query.error as TeacherApiError).message}</StatusMessage>
      )}
      {data && (
        <>
          <div className="teacher-page__head">
            <h1 className="dashboard-group-title">
              {data.group.figure && <FigureImage figure={data.group.figure} size={56} />}
              Gruppe {data.group.name}
            </h1>
            <div className="teacher-page__actions">
              <ButtonLink
                to={`/lehrkraefte/klasse/${classId}/gruppe/${data.group.id}/bericht`}
                variant="secondary"
                icon="print"
              >
                Gruppenbericht
              </ButtonLink>
              {writable && (
                <DeleteGroup classId={classId} groupId={data.group.id} name={data.group.name} />
              )}
            </div>
          </div>
          <DashboardNotice />
          <section aria-labelledby="indikatoren-titel" className="teacher-stack">
            <h2 id="indikatoren-titel" className="dashboard-heading">
              Beobachtungen
            </h2>
            <div className="dashboard-indicators">
              {data.indicators.map((indicator) => (
                <div key={indicator.id} className="teacher-card">
                  <h3>{indicator.title}</h3>
                  <ul className="dashboard-statements">
                    {indicator.statements.map((statement) => (
                      <StatementLine key={statement.text} statement={statement} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <ContextHints statements={data.context} />
          </section>
          <section aria-labelledby="raster-titel" className="teacher-card">
            <h2 id="raster-titel" className="dashboard-heading">
              Kompetenzraster
            </h2>
            <p className="teacher-note">
              Lernziel und Beobachtung kommen aus der Quest. Die Einordnung in eine Stufe trifft
              allein die Lehrkraft, das System schlägt keine vor. Aus jeder Einordnung entsteht im
              Gruppenbericht ein Formulierungsentwurf, den ihr vor dem Druck bearbeitet.
              {!writable && ' In der Beispielklasse lässt sich nichts einordnen.'}
            </p>
            <div className="teacher-table-wrap">
              <table className="teacher-table dashboard-grid">
                <thead>
                  <tr>
                    <th scope="col">Lernziel</th>
                    <th scope="col">Beobachtung</th>
                    <th scope="col">Einordnung durch die Lehrkraft</th>
                  </tr>
                </thead>
                <tbody>
                  {data.tasks.map((task) => (
                    <tr key={task.taskId}>
                      <th scope="row">
                        <span className="dashboard-grid__task">
                          {task.placeName}, {task.title}
                        </span>
                        <span className="dashboard-grid__level">
                          {COMPETENCE_LEVEL_NAMES[task.goalLevel]}
                        </span>
                        <span>{task.goal}</span>
                      </th>
                      <td data-label="Beobachtung">
                        <span>{task.observation.text}</span>{' '}
                        <Origin types={task.observation.eventTypes} />
                      </td>
                      <td data-label="Einordnung durch die Lehrkraft">
                        <AssessmentSelect
                          groupId={data.group.id}
                          taskId={task.taskId}
                          title={task.title}
                          value={task.assessment}
                          disabled={!writable}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          {usedEventTypes(data).length > 0 && (
            <section aria-labelledby="herkunft-titel" className="teacher-card">
              <h2 id="herkunft-titel" className="dashboard-heading">
                Herkunft der Aussagen
              </h2>
              <p className="teacher-note">
                Die Kürzel hinter einer Aussage, etwa „aus E3“, nennen die Ereignisse, aus denen sie
                stammt.
              </p>
              <OriginLegend types={usedEventTypes(data)} />
            </section>
          )}
        </>
      )}
    </div>
  );
}
