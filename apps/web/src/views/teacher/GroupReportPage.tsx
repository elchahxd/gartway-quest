import { useId, useRef, useState } from 'react';
import { NavLink, useParams } from 'react-router';
import { COMPETENCE_LEVEL_NAMES } from '@gartway-quest/shared/content';
import {
  DASHBOARD_NOTICE,
  formulationDraft,
  type AssessedTask,
  type GroupObservations,
} from '@gartway-quest/shared/dashboard';
import { EVENT_DESCRIPTIONS, type EventType } from '@gartway-quest/shared/events';
import { Button, Loader, StatusMessage } from '../../design/components/index.ts';
import { FigureImage } from '../../graphics/figures.tsx';
import { useObservations, type TeacherApiError } from '../../teacher/api.ts';
import { ContextHints, Origin, StatementLine } from './Origin.tsx';
import { useTeacher } from './TeacherShell.tsx';

const longDate = (date: Date) =>
  date.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

/** Alle Ereignisarten, aus denen der Bericht Aussagen enthält, in fester Reihenfolge */
function usedTypes(data: GroupObservations): EventType[] {
  const used = new Set<EventType>([
    ...data.indicators.flatMap((indicator) =>
      indicator.statements.flatMap((statement) => statement.eventTypes),
    ),
    ...data.context.flatMap((statement) => statement.eventTypes),
    ...data.tasks.flatMap((task) => task.observation.eventTypes),
  ]);
  return (Object.keys(EVENT_DESCRIPTIONS) as EventType[]).filter((type) => used.has(type));
}

/**
 * Formulierungsentwurf (F7) einer Aufgabe. Auf dem Bildschirm ein Textfeld,
 * im Druck derselbe Text als Absatz, weil Textfelder im Druck abgeschnitten
 * werden. Änderungen bleiben in diesem Tab und werden nicht gespeichert.
 */
function DraftField({
  task,
  value,
  onChange,
}: {
  task: AssessedTask;
  value: string | undefined;
  onChange: (text: string | undefined) => void;
}) {
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const draft = formulationDraft(task, task.assessment);
  if (!draft) return null;
  const text = value ?? draft;
  const edited = value !== undefined && value !== draft;
  return (
    <div className="report-draft">
      <div className="report-draft__head">
        <label htmlFor={id} className="report-label">
          Formulierung für die Verbaleinschätzung
        </label>
        <span className="report-draft__tag">
          {edited ? 'Entwurf, von der Lehrkraft bearbeitet' : 'Entwurf'}
        </span>
      </div>
      <textarea
        ref={field}
        id={id}
        className="report-draft__field"
        value={text}
        rows={4}
        onChange={(event) => onChange(event.target.value)}
      />
      {edited && (
        <Button
          variant="quiet"
          icon="back"
          onClick={() => {
            onChange(undefined);
            // Der Knopf verschwindet mit dem wiederhergestellten Entwurf, es geht im Textfeld weiter
            field.current?.focus();
          }}
        >
          Entwurf wiederherstellen<span className="visually-hidden"> für {task.title}</span>
        </Button>
      )}
      <p className="report-draft__print">{text}</p>
    </div>
  );
}

function TaskBlock({
  task,
  value,
  onChange,
}: {
  task: AssessedTask;
  value: string | undefined;
  onChange: (text: string | undefined) => void;
}) {
  return (
    <li className="report-task">
      <h3 className="report-task__title">
        {task.placeName}, {task.title}
      </h3>
      <dl className="report-task__facts">
        <div>
          <dt>Lernziel, Stufe {COMPETENCE_LEVEL_NAMES[task.goalLevel]}</dt>
          <dd>{task.goal}</dd>
        </div>
        <div>
          <dt>Beobachtung</dt>
          <dd>
            {task.observation.text} <Origin types={task.observation.eventTypes} />
          </dd>
        </div>
        <div>
          <dt>Einordnung durch die Lehrkraft</dt>
          <dd>
            {task.assessment ? COMPETENCE_LEVEL_NAMES[task.assessment] : 'Noch nicht eingeordnet'}
          </dd>
        </div>
      </dl>
      <DraftField task={task} value={value} onChange={onChange} />
    </li>
  );
}

function Report({ data, demo }: { data: GroupObservations; demo: boolean }) {
  const [edits, setEdits] = useState<Record<string, string | undefined>>({});
  const [today] = useState(() => new Date());
  const assessed = data.tasks.filter((task) => task.assessment).length;
  const types = usedTypes(data);

  return (
    <article className="report" aria-labelledby="bericht-titel">
      <header className="report__head">
        <p className="report__kind">Gruppenbericht</p>
        <h1 id="bericht-titel" className="report__title">
          {data.group.figure && <FigureImage figure={data.group.figure} size={48} />}
          Gruppe {data.group.name}
        </h1>
        <dl className="report__meta">
          <div>
            <dt>Lerngruppe</dt>
            <dd>{data.group.classLabel}</dd>
          </div>
          <div>
            <dt>Quest</dt>
            <dd>
              {data.quest.title}{' '}
              <span className="report__muted">(Inhalte {data.quest.version})</span>
            </dd>
          </div>
          <div>
            <dt>Stand</dt>
            <dd>
              <time dateTime={today.toISOString().slice(0, 10)}>{longDate(today)}</time>
            </dd>
          </div>
        </dl>
        {demo && (
          <p className="report__demo">
            Demo von Gartway. {data.quest.sampleNotice}. Die Beispielgruppen und ihre Beobachtungen
            sind erfunden.
          </p>
        )}
        <p className="report__notice">
          {DASHBOARD_NOTICE} Der Bericht enthält keine Noten, keine Punkte und keinen Vergleich mit
          anderen Gruppen.
        </p>
      </header>

      <section className="report__section" aria-labelledby="bericht-beobachtungen">
        <h2 id="bericht-beobachtungen">Beobachtungen</h2>
        <div className="report__indicators">
          {data.indicators.map((indicator) => (
            <div key={indicator.id} className="report-indicator">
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

      <section className="report__section" aria-labelledby="bericht-raster">
        <h2 id="bericht-raster">Lernziele und Einordnung</h2>
        <p className="report__muted">
          {assessed === 0
            ? 'Noch keine Aufgabe ist eingeordnet. Formulierungsentwürfe entstehen erst, wenn die Lehrkraft eine Stufe wählt.'
            : `${assessed} von ${data.tasks.length} Aufgaben ${assessed === 1 ? 'ist' : 'sind'} eingeordnet. Jeder Entwurf folgt allein der gewählten Stufe und lässt sich vor dem Druck bearbeiten.`}
        </p>
        <ol className="report__tasks">
          {data.tasks.map((task) => (
            <TaskBlock
              key={task.taskId}
              task={task}
              value={edits[task.taskId]}
              onChange={(text) => setEdits((current) => ({ ...current, [task.taskId]: text }))}
            />
          ))}
        </ol>
      </section>

      {types.length > 0 && (
        <footer className="report__legend" aria-labelledby="bericht-herkunft">
          <h2 id="bericht-herkunft">Herkunft der Aussagen</h2>
          <dl>
            {types.map((type) => (
              <div key={type}>
                <dt>{type}</dt>
                <dd>{EVENT_DESCRIPTIONS[type]}</dd>
              </div>
            ))}
          </dl>
        </footer>
      )}
    </article>
  );
}

/** Gruppenbericht als Druckansicht (F6) mit Formulierungsentwürfen (F7) */
export function GroupReportPage() {
  const { overview } = useTeacher();
  const { classId = '', groupId = '' } = useParams();
  const query = useObservations(groupId);
  const entry = overview.classes.find((candidate) => candidate.id === classId);
  const data = query.data;
  const demo = overview.session.workspace.kind !== 'school';

  return (
    <div className="teacher-page report-page">
      <nav className="teacher-crumbs teacher-print__hide" aria-label="Pfad">
        <NavLink to="/lehrkraefte" end>
          Lerngruppen
        </NavLink>
        <span aria-hidden="true">/</span>
        <NavLink to={`/lehrkraefte/klasse/${classId}/uebersicht`}>
          {entry?.label ?? 'Lerngruppe'}
        </NavLink>
        <span aria-hidden="true">/</span>
        <NavLink to={`/lehrkraefte/klasse/${classId}/gruppe/${groupId}`} end>
          {data ? `Gruppe ${data.group.name}` : 'Gruppe'}
        </NavLink>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Gruppenbericht</span>
      </nav>
      {query.isPending && <Loader text="Der Gruppenbericht wird geladen" />}
      {query.isError && (
        <StatusMessage kind="problem">{(query.error as TeacherApiError).message}</StatusMessage>
      )}
      {data && (
        <>
          <div className="report-toolbar teacher-print__hide">
            <Button icon="print" onClick={() => window.print()}>
              Drucken oder als PDF speichern
            </Button>
            <p className="teacher-note">
              Im Druckdialog „Als PDF speichern“ wählen. Bearbeitete Entwürfe gelten nur für diesen
              Druck und werden nirgends gespeichert.
            </p>
          </div>
          <Report data={data} demo={demo} />
        </>
      )}
    </div>
  );
}
