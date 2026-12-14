import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { FORMAT_NAMES, FORMATS, type Format } from '@gartway-quest/shared/content';
import {
  SAMPLE_FLOW,
  WORKSHOP_DECISIONS,
  WORKSHOP_DECISION_NAMES,
  WORKSHOP_QUESTIONS,
  WORKSHOP_QUESTION_TEXT,
  WORKSHOP_TAG_NAMES,
  type WorkshopDecision,
  type WorkshopDecisionKind,
  type WorkshopTaskSummary,
} from '@gartway-quest/shared/workshop';
import { announce } from '../../design/announce.tsx';
import {
  AnnouncedText,
  Badge,
  Button,
  ButtonLink,
  Loader,
  StatusMessage,
} from '../../design/components/index.ts';
import { Icon } from '../../design/Icon.tsx';
import { useSaveDecision, useWorkshop, type TeacherApiError } from '../../teacher/api.ts';
import { plural } from '../../teacher/format.ts';
import { MiniBar } from './MiniBar.tsx';
import { useTeacher } from './TeacherShell.tsx';

const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

/** Anteil als Satzteil, etwa „5 von 8“ */
const share = (part: number, total: number) => `${part} von ${total}`;

/** Antworten einer Frage mit Anzahl. Die häufigste Antwort ist hervorgehoben, die Zahl steht immer dabei. */
function Answers({ summary }: { summary: WorkshopTaskSummary }) {
  return (
    <dl className="workshop-answers">
      {WORKSHOP_QUESTIONS.map((question) => {
        const counts = summary[question];
        const top = Math.max(...counts);
        return (
          <div key={question}>
            <dt>{WORKSHOP_QUESTION_TEXT[question].short}</dt>
            <dd>
              {WORKSHOP_QUESTION_TEXT[question].answers.map((answer, index) => (
                <span
                  key={answer}
                  className={
                    counts[index] === top && top > 0
                      ? 'workshop-count workshop-count--top'
                      : 'workshop-count'
                  }
                >
                  <b>{counts[index]}</b> {answer.toLocaleLowerCase('de')}
                </span>
              ))}
            </dd>
          </div>
        );
      })}
      <div>
        <dt>Stichworte</dt>
        <dd>
          {summary.tags.length === 0
            ? 'keine'
            : summary.tags
                .map((entry) => `${WORKSHOP_TAG_NAMES[entry.tag]} (${entry.count})`)
                .join(', ')}
        </dd>
      </div>
    </dl>
  );
}

/** Überblick je Format: wie viele fanden es passend schwer und wussten, was zu tun ist */
function FormatTable({ tasks }: { tasks: WorkshopTaskSummary[] }) {
  const rows = FORMATS.map((format: Format) => {
    const entries = tasks.filter((task) => task.format === format);
    const count = entries.reduce((sum, task) => sum + task.count, 0);
    return {
      format,
      taskCount: new Set(entries.map((task) => task.taskId)).size,
      count,
      fitting: entries.reduce((sum, task) => sum + task.difficulty[1], 0),
      clear: entries.reduce((sum, task) => sum + task.understandable[2], 0),
      fun: entries.reduce((sum, task) => sum + task.fun[2], 0),
    };
  }).filter((row) => row.count > 0);
  return (
    <div className="teacher-table-wrap">
      <table className="teacher-table workshop-formats">
        <caption className="visually-hidden">Rückmeldungen je Format</caption>
        <thead>
          <tr>
            <th scope="col">Format</th>
            <th scope="col">Aufgaben</th>
            <th scope="col">Rückmeldungen</th>
            <th scope="col">Viel Spaß</th>
            <th scope="col">Passend schwer</th>
            <th scope="col">Klar, was zu tun ist</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.format}>
              <th scope="row">{FORMAT_NAMES[row.format]}</th>
              <td data-label="Aufgaben">{row.taskCount}</td>
              <td data-label="Rückmeldungen">{row.count}</td>
              <td data-label="Viel Spaß">
                <MiniBar part={row.fun} total={row.count} />
                {share(row.fun, row.count)}
              </td>
              <td data-label="Passend schwer">
                <MiniBar part={row.fitting} total={row.count} />
                {share(row.fitting, row.count)}
              </td>
              <td data-label="Klar, was zu tun ist">
                <MiniBar part={row.clear} total={row.count} />
                {share(row.clear, row.count)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Gemeinsame Entscheidung zu einer Aufgabe, im Workshop festgehalten */
function DecisionForm({
  taskId,
  title,
  saved,
  currentVersion,
}: {
  taskId: string;
  title: string;
  saved: WorkshopDecision | undefined;
  currentVersion: string;
}) {
  const ids = { name: useId(), change: useId(), version: useId(), hint: useId() };
  const save = useSaveDecision();
  const [decision, setDecision] = useState<WorkshopDecisionKind>(saved?.decision ?? 'open');
  const [change, setChange] = useState(saved?.change ?? '');
  const [version, setVersion] = useState(saved?.changedVersion ?? '');
  const [done, setDone] = useState(false);
  const versionValid = version.trim() === '' || VERSION_PATTERN.test(version.trim());

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!versionValid) return;
    setDone(false);
    save.mutate(
      {
        taskId,
        decision,
        change: change.trim(),
        changedVersion: version.trim() === '' ? null : version.trim(),
      },
      {
        onSuccess: () => {
          setDone(true);
          announce('Entscheidung gespeichert.');
        },
      },
    );
  };

  return (
    <form className="workshop-decision" onSubmit={submit} aria-label={`Entscheidung zu ${title}`}>
      <fieldset className="teacher-field">
        <legend>Entscheidung</legend>
        <div className="workshop-decision__choices">
          {WORKSHOP_DECISIONS.map((kind) => (
            <label key={kind} className="teacher-check">
              <input
                type="radio"
                name={ids.name}
                checked={decision === kind}
                onChange={() => {
                  setDecision(kind);
                  setDone(false);
                }}
              />
              <span>{WORKSHOP_DECISION_NAMES[kind]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="teacher-field">
        <label htmlFor={ids.change}>Was ändert sich am Spiel?</label>
        <textarea
          id={ids.change}
          className="teacher-input workshop-decision__change"
          rows={2}
          maxLength={300}
          value={change}
          onChange={(event) => {
            setChange(event.target.value);
            setDone(false);
          }}
        />
      </div>
      <div className="teacher-field">
        <label htmlFor={ids.version}>Geänderter Stand</label>
        <input
          id={ids.version}
          className="teacher-input workshop-decision__version"
          inputMode="decimal"
          autoComplete="off"
          placeholder={currentVersion}
          aria-describedby={ids.hint}
          aria-invalid={!versionValid}
          value={version}
          onChange={(event) => {
            setVersion(event.target.value);
            setDone(false);
          }}
        />
        <small id={ids.hint} className="workshop-decision__hint">
          {versionValid
            ? 'Stand des Inhaltspakets mit der Änderung, etwa 1.2.0. Leer lassen, solange es ihn noch nicht gibt.'
            : 'Bitte als drei Zahlen mit Punkt angeben, etwa 1.2.0.'}
        </small>
      </div>
      <div className="teacher-form__actions">
        <Button
          type="submit"
          variant="secondary"
          icon="check"
          aria-disabled={save.isPending || undefined}
        >
          Entscheidung speichern
        </Button>
        {done && <p className="workshop-decision__saved">Entscheidung gespeichert.</p>}
      </div>
      {save.error && (
        <AnnouncedText as="p" className="teacher-form__error">
          {(save.error as TeacherApiError).message}
        </AnnouncedText>
      )}
    </form>
  );
}

function SavedDecision({ decision }: { decision: WorkshopDecision | undefined }) {
  return (
    <dl className="workshop-answers workshop-answers--decision">
      <div>
        <dt>Entscheidung</dt>
        <dd>{WORKSHOP_DECISION_NAMES[decision?.decision ?? 'open']}</dd>
      </div>
      {decision?.change && (
        <div>
          <dt>Änderung</dt>
          <dd>{decision.change}</dd>
        </div>
      )}
      {decision?.changedVersion && (
        <div>
          <dt>Geänderter Stand</dt>
          <dd>{decision.changedVersion}</dd>
        </div>
      )}
    </dl>
  );
}

/** Eine Aufgabe mit allen Ständen, zu denen Rückmeldungen vorliegen */
function TaskCard({
  entries,
  decision,
  currentVersion,
  writable,
}: {
  entries: WorkshopTaskSummary[];
  decision: WorkshopDecision | undefined;
  currentVersion: string;
  writable: boolean;
}) {
  const first = entries[0]!;
  return (
    <li className="teacher-card workshop-task">
      <div className="workshop-task__head">
        <h3>{first.title}</h3>
        <p>
          {first.placeName}, {FORMAT_NAMES[first.format]}
        </p>
      </div>
      <div className="workshop-task__versions">
        {entries.map((summary) => (
          <section key={summary.contentVersion} className="workshop-version">
            <h4>
              Stand {summary.contentVersion}
              {summary.contentVersion === currentVersion && ' (aktuell)'},{' '}
              {plural(summary.count, 'Rückmeldung', 'Rückmeldungen')}
            </h4>
            <Answers summary={summary} />
          </section>
        ))}
      </div>
      {writable ? (
        <DecisionForm
          taskId={first.taskId}
          title={first.title}
          saved={decision}
          currentVersion={currentVersion}
        />
      ) : (
        <SavedDecision decision={decision} />
      )}
    </li>
  );
}

/** Versionsvergleich am Musterablauf, beide Stände nebeneinander */
function SampleFlow() {
  const { before, after, decision } = SAMPLE_FLOW;
  const stage = (
    label: string,
    entry: typeof before | typeof after,
    modifier: 'before' | 'after',
  ) => (
    <section className={`workshop-flow__stage workshop-flow__stage--${modifier}`}>
      <h3>{label}</h3>
      <p className="workshop-flow__version">Stand {entry.version}</p>
      <figure className="workshop-flow__quote">
        <figcaption>{SAMPLE_FLOW.field}</figcaption>
        <blockquote>{entry.text}</blockquote>
      </figure>
      <p className="workshop-flow__count">
        {plural(entry.summary.count, 'Rückmeldung', 'Rückmeldungen')}
      </p>
      <Answers summary={entry.summary} />
    </section>
  );
  return (
    <section className="workshop-section" aria-labelledby="werkstatt-vergleich">
      <div className="workshop-section__head">
        <h2 id="werkstatt-vergleich">Versionsvergleich</h2>
        <Badge tone="sandstone" icon="info">
          {SAMPLE_FLOW.label}
        </Badge>
      </div>
      <p className="teacher-note">
        {SAMPLE_FLOW.notice} So sieht der Weg an einer Aufgabe aus: Bastei, {before.summary.title},
        Format {FORMAT_NAMES[before.summary.format]}.
      </p>
      <div className="workshop-flow">
        {stage('Erster Spielversuch', before, 'before')}
        <section className="workshop-flow__change">
          <h3>Gemeinsame Änderung</h3>
          <p className="workshop-flow__version">
            {WORKSHOP_DECISION_NAMES[decision.decision]}, neuer Stand {decision.changedVersion}
          </p>
          <p>{decision.change}</p>
        </section>
        {stage('Zweiter Versuch', after, 'after')}
      </div>
    </section>
  );
}

/** Link auf eine Datei der Schnittstelle, gestaltet wie ein Knopf */
function DownloadLink({ href, children }: { href: string; children: string }) {
  return (
    <a className="button button--secondary" href={href} download>
      <Icon name="download" />
      <span>{children}</span>
    </a>
  );
}

/** Werkstatt-Auswertung (Co-Entwicklung): Rückmeldungen je Format und Aufgabe, Entscheidungen, Änderungsbericht */
export function WorkshopPage() {
  const { overview, writable } = useTeacher();
  const workshop = useWorkshop();
  const withWorkshop = overview.classes.filter((entry) => entry.workshopMode);

  const byTask = new Map<string, WorkshopTaskSummary[]>();
  for (const summary of workshop.data?.tasks ?? []) {
    byTask.set(summary.taskId, [...(byTask.get(summary.taskId) ?? []), summary]);
  }
  const decisions = new Map(
    (workshop.data?.decisions ?? []).map((entry) => [entry.taskId, entry] as const),
  );
  const total = (workshop.data?.tasks ?? []).reduce((sum, task) => sum + task.count, 0);

  return (
    <div className="teacher-page workshop-page">
      <div className="teacher-page__head">
        <h1>Werkstatt</h1>
        <div className="teacher-form__actions">
          <ButtonLink to="/lehrkraefte/werkstatt/bogen" variant="secondary" icon="print">
            Bewertungsbogen
          </ButtonLink>
        </div>
      </div>
      <p className="teacher-note">
        Im Werkstatt-Modus meldet jede Gruppe nach einem Spiel freiwillig zurück, wie es war: Spaß,
        Schwierigkeit und ob klar war, was zu tun ist, dazu Stichworte aus einer festen Liste.
        Gespeichert wird je Aufgabe, ohne Gruppe, Rolle und Sitzung. Hier haltet ihr fest, was sich
        am Spiel ändert, und erzeugt den Änderungsbericht.
      </p>

      <section className="teacher-card workshop-status" aria-labelledby="werkstatt-an">
        <h2 id="werkstatt-an" className="workshop-status__title">
          Werkstatt-Modus
        </h2>
        {withWorkshop.length === 0 ? (
          <p>
            In keiner Lerngruppe an. Ihr schaltet ihn in der Freigabe einer Lerngruppe ein
            {overview.classes[0] && (
              <>
                , etwa für{' '}
                <Link to={`/lehrkraefte/klasse/${overview.classes[0].id}/freigabe`}>
                  {overview.classes[0].label}
                </Link>
              </>
            )}
            .
          </p>
        ) : (
          <p>
            An für{' '}
            {withWorkshop.map((entry, index) => (
              <span key={entry.id}>
                {index > 0 && ', '}
                <Link to={`/lehrkraefte/klasse/${entry.id}/freigabe`}>{entry.label}</Link>
              </span>
            ))}
            .
          </p>
        )}
      </section>

      <section className="workshop-section" aria-labelledby="werkstatt-bericht">
        <div className="workshop-section__head">
          <h2 id="werkstatt-bericht">Änderungsbericht erzeugen</h2>
        </div>
        <p className="teacher-note">
          Je Aufgabe Spielversion, Befund aus den Rückmeldungen, Entscheidung, geänderter Stand und
          Ergebnis des Nachtests. Der Bericht zählt nur, was angetippt wurde.
        </p>
        <div className="teacher-form__actions">
          <DownloadLink href="/api/v1/teacher/workshop/report.md">
            Als Markdown herunterladen
          </DownloadLink>
          <DownloadLink href="/api/v1/teacher/workshop/report.csv">
            Als CSV herunterladen
          </DownloadLink>
        </div>
      </section>

      <section className="workshop-section" aria-labelledby="werkstatt-auswertung">
        <div className="workshop-section__head">
          <h2 id="werkstatt-auswertung">Auswertung</h2>
          {total > 0 && (
            <p className="workshop-section__count">
              {plural(total, 'Rückmeldung', 'Rückmeldungen')}, Inhaltsstand{' '}
              {workshop.data?.currentVersion}
            </p>
          )}
        </div>
        {workshop.isPending ? (
          <Loader />
        ) : workshop.isError ? (
          <StatusMessage kind="problem">
            {(workshop.error as TeacherApiError).message}
          </StatusMessage>
        ) : byTask.size === 0 ? (
          <p className="teacher-empty">
            Noch keine Rückmeldung. Sobald Gruppen im Werkstatt-Modus spielen und antippen, steht
            hier, wie es je Aufgabe und Format war.
          </p>
        ) : (
          <>
            <h3 className="workshop-subtitle">Je Format</h3>
            <FormatTable tasks={workshop.data.tasks} />
            <h3 className="workshop-subtitle">Je Aufgabe</h3>
            <ul className="workshop-tasks">
              {[...byTask.entries()].map(([taskId, entries]) => (
                <TaskCard
                  key={taskId}
                  entries={entries}
                  decision={decisions.get(taskId)}
                  currentVersion={workshop.data.currentVersion}
                  writable={writable}
                />
              ))}
            </ul>
          </>
        )}
      </section>

      <SampleFlow />
    </div>
  );
}
