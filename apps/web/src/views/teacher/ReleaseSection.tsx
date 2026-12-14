import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { useNavigate } from 'react-router';
import type { ClassSettings, TeacherClass } from '@gartway-quest/shared/teacher';
import { TIME_BUDGETS } from '@gartway-quest/shared/groups';
import {
  AnnouncedText,
  Button,
  Dialog,
  StatusMessage,
  Switch,
} from '../../design/components/index.ts';
import { DEFAULT_QUEST_ID, useQuestPackage } from '../../content/packages.ts';
import {
  useCompleteClass,
  useCreateClass,
  useUpdateClass,
  type TeacherApiError,
} from '../../teacher/api.ts';
import { TIME_BUDGET_NAMES } from '../../teacher/format.ts';
import { useTeacher } from './TeacherShell.tsx';

/** Adresse zum Beitreten, wie sie im QR-Code steht */
export function joinUrl(code: string): string {
  return `${window.location.origin}/beitreten?code=${code}`;
}

function QrCode({ text, label }: { text: string; label: string }) {
  const [svg, setSvg] = useState<string>();
  useEffect(() => {
    let active = true;
    QRCode.toString(text, {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#14213f', light: '#ffffff' },
    }).then((value) => {
      if (active) setSvg(value);
    });
    return () => {
      active = false;
    };
  }, [text]);
  return (
    <div
      className="teacher-qr"
      role="img"
      aria-label={label}
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  );
}

/**
 * Klassencode groß zum Abschreiben. Screenreader lesen ihn Zeichen für Zeichen,
 * denn `aria-label` gilt an einem Absatz nicht.
 */
function ClassCode({ code, label }: { code: string; label: boolean }) {
  return (
    <p>
      <span className="teacher-join__code teacher-code" aria-hidden="true">
        {code}
      </span>
      <span className="visually-hidden">
        {label && 'Klassencode '}
        {code.split('').join(' ')}
      </span>
    </p>
  );
}

function JoinCard({ entry, sample }: { entry: TeacherClass; sample: boolean }) {
  const url = joinUrl(entry.classCode);
  return (
    <div className="teacher-card teacher-join">
      <h3>Beitreten</h3>
      {sample ? (
        <>
          <ClassCode code={entry.classCode} label />
          <p>
            Der Beispielklasse lässt sich nicht beitreten. In eurer eigenen Kopie entsteht ein
            eigener Klassencode mit QR-Code, mit dem ihr auf einem Handy oder in einem zweiten
            Fenster einer Gruppe beitretet.
          </p>
        </>
      ) : (
        <>
          <p>Kinder öffnen die Adresse oder scannen den Code und wählen ihre Gruppe.</p>
          <div className="teacher-join__grid">
            <QrCode
              text={url}
              label={`QR-Code zum Beitreten mit dem Klassencode ${entry.classCode}`}
            />
            <div className="teacher-join__details">
              <p className="teacher-join__label">Klassencode</p>
              <ClassCode code={entry.classCode} label={false} />
              <p className="teacher-join__label">Adresse</p>
              <p className="teacher-join__url">{url.replace(/^https?:\/\//, '')}</p>
              <p>
                <a href={url} target="_blank" rel="noreferrer">
                  Beitrittsseite öffnen
                </a>
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function settingsOf(entry: TeacherClass): ClassSettings {
  return {
    label: entry.label,
    questId: entry.questId,
    placeIds: entry.placeIds,
    timeBudget: entry.timeBudget,
    classroomVariant: entry.classroomVariant,
    workshopMode: entry.workshopMode,
    coreTargetGroup: entry.coreTargetGroup,
    consentConfirmed: entry.consentConfirmed,
  };
}

export const EMPTY_SETTINGS: ClassSettings = {
  label: '',
  questId: DEFAULT_QUEST_ID,
  placeIds: [],
  timeBudget: 'lesson',
  classroomVariant: false,
  workshopMode: false,
  coreTargetGroup: true,
  consentConfirmed: false,
};

/** Angaben der Questfreigabe (F2), zum Anlegen und Ändern. */
export function SettingsForm({
  initial,
  disabled,
  submitLabel,
  onSubmit,
  pending,
  error,
  saved,
}: {
  initial: ClassSettings;
  disabled: boolean;
  submitLabel: string;
  onSubmit: (settings: ClassSettings) => void;
  pending: boolean;
  error?: string;
  saved?: boolean;
}) {
  const quest = useQuestPackage(initial.questId);
  const [values, setValues] = useState(initial);
  // Eine fehlende Angabe hängt am Feld: `aria-invalid` und die Meldung als Beschreibung
  const [problem, setProblem] = useState<{ text: string; field: 'label' | 'places' }>();
  const ids = {
    label: useId(),
    places: useId(),
    budget: useId(),
    consent: useId(),
    problem: useId(),
  };
  const invalid = (field: 'label' | 'places') => problem?.field === field || undefined;
  const describedBy = (field: 'label' | 'places') =>
    problem?.field === field ? ids.problem : undefined;
  const update = (patch: Partial<ClassSettings>) => setValues((old) => ({ ...old, ...patch }));
  const togglePlace = (id: string, on: boolean) =>
    update({
      placeIds: on ? [...values.placeIds, id] : values.placeIds.filter((place) => place !== id),
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (values.label.trim().length < 2) {
      return setProblem({ text: 'Gebt der Lerngruppe eine Bezeichnung.', field: 'label' });
    }
    if (values.placeIds.length === 0) {
      return setProblem({ text: 'Wählt mindestens einen Ort.', field: 'places' });
    }
    setProblem(undefined);
    const order = quest.data?.pkg.places.map((place) => place.id) ?? [];
    onSubmit({
      ...values,
      label: values.label.trim(),
      placeIds: [...values.placeIds].sort((a, b) => order.indexOf(a) - order.indexOf(b)),
    });
  };

  return (
    <form className="teacher-form" onSubmit={submit} noValidate>
      <fieldset disabled={disabled} className="teacher-form__fieldset">
        <legend className="visually-hidden">Angaben zur Questfreigabe</legend>
        <div className="teacher-field">
          <label htmlFor={ids.label}>Bezeichnung der Lerngruppe</label>
          <input
            id={ids.label}
            className="teacher-input"
            value={values.label}
            maxLength={40}
            autoComplete="off"
            aria-invalid={invalid('label')}
            aria-describedby={describedBy('label')}
            onChange={(event) => update({ label: event.target.value })}
          />
        </div>
        <fieldset className="teacher-field" aria-describedby={describedBy('places')}>
          <legend>Freigegebene Orte</legend>
          <div className="teacher-checks">
            {quest.data?.pkg.places.map((place) => (
              <label key={place.id} className="teacher-check">
                <input
                  type="checkbox"
                  checked={values.placeIds.includes(place.id)}
                  aria-invalid={invalid('places')}
                  onChange={(event) => togglePlace(place.id, event.target.checked)}
                />
                <span>
                  {place.name}
                  <small>{place.kind === 'final' ? 'Finale Quest' : place.region}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="teacher-field">
          <legend>Zeitbudget</legend>
          <div className="teacher-checks">
            {TIME_BUDGETS.map((budget) => {
              const plan = quest.data?.pkg.timeBudgets.find((entry) => entry.id === budget);
              return (
                <label key={budget} className="teacher-check">
                  <input
                    type="radio"
                    name={ids.budget}
                    checked={values.timeBudget === budget}
                    onChange={() => update({ timeBudget: budget })}
                  />
                  <span>
                    {TIME_BUDGET_NAMES[budget]}
                    {plan && <small>{plan.minutes} Minuten</small>}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="teacher-switches">
          <Switch
            label="Klassenzimmer-Variante"
            description="Alle Spiele eines Ortes gehen ohne Besuch vor Ort."
            checked={values.classroomVariant}
            onChange={(on) => update({ classroomVariant: on })}
          />
          <Switch
            label="Werkstatt-Modus"
            description="Nach jedem Spiel eine freiwillige Rückmeldung der Gruppe zum Antippen."
            checked={values.workshopMode}
            onChange={(on) => update({ workshopMode: on })}
          />
          <Switch
            label="Kernzielgruppe"
            description="Nur dann entstehen Beobachtungen auf Ebene der Gruppe für das Dashboard."
            checked={values.coreTargetGroup}
            onChange={(on) => update({ coreTargetGroup: on })}
          />
        </div>
        <label className="teacher-check teacher-check--consent" htmlFor={ids.consent}>
          <input
            id={ids.consent}
            type="checkbox"
            checked={values.consentConfirmed}
            onChange={(event) => update({ consentConfirmed: event.target.checked })}
          />
          <span>
            Die Einwilligungen der Erziehungsberechtigten liegen vor
            <small>
              Ohne diese Bestätigung spielt die Klasse, es entstehen aber keine Beobachtungen.
            </small>
          </span>
        </label>
      </fieldset>
      {(problem ?? error) && (
        <AnnouncedText as="p" id={ids.problem} className="teacher-form__error">
          {problem?.text ?? error}
        </AnnouncedText>
      )}
      {saved && !problem && !error && (
        <StatusMessage kind="success">Freigabe gespeichert.</StatusMessage>
      )}
      {!disabled && (
        <div className="teacher-form__actions">
          <Button type="submit" aria-disabled={pending || undefined}>
            {pending ? 'Wird gespeichert …' : submitLabel}
          </Button>
        </div>
      )}
    </form>
  );
}

/** Konkreter Ablauf des gewählten Zeitbudgets mit Besprechungszeit. */
function SchedulePlan({ entry }: { entry: TeacherClass }) {
  const quest = useQuestPackage(entry.questId);
  const plan = quest.data?.pkg.timeBudgets.find((budget) => budget.id === entry.timeBudget);
  if (!plan) return null;
  let start = 0;
  const steps = plan.schedule.map((step) => {
    const from = start;
    start += step.minutes;
    return { ...step, from, to: start };
  });
  return (
    <div className="teacher-card teacher-plan">
      <h3>
        Ablauf: {plan.title.standard}, {plan.minutes} Minuten
      </h3>
      <p className="teacher-note">{plan.description.standard}</p>
      <div className="teacher-plan__bar" aria-hidden="true">
        {steps.map((step, index) => (
          <span
            key={index}
            className={`teacher-plan__segment${/Besprechung/.test(step.activity.standard) ? ' teacher-plan__segment--talk' : ''}`}
            style={{ flexGrow: step.minutes }}
          />
        ))}
      </div>
      <ol className="teacher-plan__steps">
        {steps.map((step, index) => (
          <li key={index}>
            <span className="teacher-plan__time">
              {step.from} bis {step.to} Min.
            </span>
            {/* Ohne geschützten Wortabstand las NVDA mit Chrome „Min.Einstieg“ als „Min Punkt Einstieg“ */}
            <span className="visually-hidden">{'\u00a0'}</span>
            <span>{step.activity.standard}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Die Frist nach dem Abschluss: zwölf Wochen oder das frühere Schuljahresende */
const RETENTION_TEXT =
  'Beobachtungen, Gruppenbericht und Bildbeiträge bleiben zwölf Wochen, höchstens bis zum Ende des Schuljahres. Danach wird alles gelöscht.';

/** Quest abschließen mit Rückfrage. Danach können Geräte nichts mehr senden. */
function CompleteCard({ entry }: { entry: TeacherClass }) {
  const complete = useCompleteClass();
  const [open, setOpen] = useState(false);
  // Mit dem Abschluss verschwinden Dialog und Knopf: Der Fokus geht an die neue Überschrift
  const done = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  useEffect(() => {
    if (!entry.completed || !moveFocus.current) return;
    moveFocus.current = false;
    done.current?.focus();
  }, [entry.completed]);
  if (entry.completed) {
    return (
      <div className="teacher-card">
        <h3 ref={done} tabIndex={-1}>
          Quest abgeschlossen
        </h3>
        <p>
          Geräte senden nichts mehr und entfernen ihre Daten beim nächsten Kontakt. Ändern lässt
          sich nichts mehr, Gruppen löschen und Bildbeiträge widerrufen geht weiter.
        </p>
      </div>
    );
  }
  return (
    <div className="teacher-card">
      <h3>Quest abschließen</h3>
      <p className="teacher-note">
        Wenn alle Gruppen fertig sind. Geräte können danach nichts mehr senden. {RETENTION_TEXT}
      </p>
      <div className="teacher-form__actions">
        <Button variant="secondary" icon="check" onClick={() => setOpen(true)}>
          Quest abschließen
        </Button>
      </div>
      <Dialog
        open={open}
        title={`Quest für ${entry.label} abschließen?`}
        onClose={() => setOpen(false)}
      >
        <div className="teacher-dialog">
          <p>
            Die Gruppengeräte verlieren den Zugang. Was dort noch nicht abgeglichen ist, kommt nicht
            mehr an. {RETENTION_TEXT}
          </p>
          {complete.isError && (
            <AnnouncedText as="p" className="teacher-form__error">
              {(complete.error as TeacherApiError).message}
            </AnnouncedText>
          )}
          <div className="teacher-dialog__actions">
            <Button
              icon="check"
              aria-disabled={complete.isPending || undefined}
              onClick={() => {
                moveFocus.current = true;
                complete.mutate(entry.id, {
                  onSuccess: () => setOpen(false),
                  onError: () => {
                    moveFocus.current = false;
                  },
                });
              }}
            >
              Jetzt abschließen
            </Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Weiterlaufen lassen
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

export function ReleaseSection({ entry }: { entry: TeacherClass }) {
  const { overview, writable } = useTeacher();
  const update = useUpdateClass();
  const sample = overview.session.workspace.kind === 'sample';
  const editable = writable && !entry.completed;
  return (
    <div className="teacher-columns">
      <div className="teacher-stack">
        <JoinCard entry={entry} sample={sample} />
        <SchedulePlan entry={entry} />
        {writable && <CompleteCard entry={entry} />}
      </div>
      <div className="teacher-card">
        <h3>Questfreigabe</h3>
        {!writable && (
          <p className="teacher-note">
            In der Beispielklasse lassen sich die Angaben nur ansehen. In eurer Kopie könnt ihr sie
            ändern.
          </p>
        )}
        {writable && entry.completed && (
          <p className="teacher-note">Die Quest ist abgeschlossen, die Angaben stehen fest.</p>
        )}
        <SettingsForm
          key={entry.id}
          initial={settingsOf(entry)}
          disabled={!editable}
          submitLabel="Freigabe speichern"
          pending={update.isPending}
          error={(update.error as TeacherApiError | null)?.message}
          saved={update.isSuccess}
          onSubmit={(settings) => update.mutate({ id: entry.id, settings })}
        />
      </div>
    </div>
  );
}

export function NewClassPage() {
  const { writable } = useTeacher();
  const create = useCreateClass();
  const navigate = useNavigate();
  return (
    <div className="teacher-page">
      <div className="teacher-page__head">
        <h1>Neue Lerngruppe</h1>
      </div>
      {!writable ? (
        <p className="teacher-note">
          Neue Lerngruppen gehen nur in einer eigenen Kopie. Wählt oben „Selbst ausprobieren“.
        </p>
      ) : (
        <div className="teacher-card teacher-card--narrow">
          <SettingsForm
            initial={EMPTY_SETTINGS}
            disabled={false}
            submitLabel="Lerngruppe anlegen"
            pending={create.isPending}
            error={(create.error as TeacherApiError | null)?.message}
            onSubmit={(settings) =>
              create.mutate(settings, {
                onSuccess: (result) => navigate(`/lehrkraefte/klasse/${result.id}/gruppen`),
              })
            }
          />
        </div>
      )}
    </div>
  );
}
