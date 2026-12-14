import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import {
  GROUP_NAME_SUGGESTIONS,
  isSuggestedGroupName,
  type TeacherClass,
  type TeacherGroup,
} from '@gartway-quest/shared/teacher';
import { GROUP_FIGURE_NAMES } from '@gartway-quest/shared/groups';
import { AnnouncedText, Button, Dialog, StatusMessage } from '../../design/components/index.ts';
import { FigureImage } from '../../graphics/figures.tsx';
import {
  useAddGroup,
  useDeleteGroup,
  useReleaseDevice,
  useRenameGroup,
  type TeacherApiError,
} from '../../teacher/api.ts';
import { useTeacher } from './TeacherShell.tsx';

/** Fehler, die den Namen selbst betreffen. Sie hängen am Feld, andere stehen nur in der Meldung. */
const NAME_PROBLEMS = new Set(['invalid_request', 'duplicate_name', 'free_name_unconfirmed']);

type Problem = { text: string; field: boolean };

const TOO_SHORT: Problem = { text: 'Der Name braucht mindestens zwei Zeichen.', field: true };

function problemOf(error: unknown): Problem {
  const { message, code } = error as TeacherApiError;
  return { text: message, field: NAME_PROBLEMS.has(code) };
}

/**
 * Hinweis vor dem Speichern eines frei gewählten Namens. Er erscheint, bevor
 * irgendetwas an den Server geht.
 */
function FreeNameDialog({
  name,
  onConfirm,
  onCancel,
}: {
  name: string | undefined;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={name !== undefined} title="Frei gewählter Name" onClose={onCancel}>
      <div className="teacher-dialog">
        <p>
          „{name}“ steht nicht in der Vorschlagsliste. Bitte verwendet keine Namen von Kindern und
          nichts, was auf ein Kind schließen lässt, auch keine Spitznamen oder Anfangsbuchstaben.
          Neutrale Namen aus der Liste sind die sichere Wahl.
        </p>
        <div className="teacher-dialog__actions">
          <Button onClick={onConfirm}>Name ist neutral, speichern</Button>
          <Button variant="secondary" onClick={onCancel}>
            Zurück zur Liste
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

function AddGroupForm({ entry }: { entry: TeacherClass }) {
  const add = useAddGroup();
  const [name, setName] = useState('');
  const [pendingFree, setPendingFree] = useState<string>();
  const [problem, setProblem] = useState<Problem>();
  const inputId = useId();
  const problemId = useId();
  const input = useRef<HTMLInputElement>(null);
  const taken = new Set(entry.groups.map((group) => group.name.toLocaleLowerCase('de')));

  /** Nach dem Anlegen aus einem Vorschlag geht es am nächsten freien Vorschlag weiter, sonst am Namensfeld */
  const nextField = (chip?: HTMLButtonElement) => {
    const chips = chip
      ? [
          ...(chip.closest('.teacher-card')?.querySelectorAll<HTMLButtonElement>('.teacher-chip') ??
            []),
        ]
      : [];
    const free = chips.slice(chips.indexOf(chip!) + 1).find((candidate) => !candidate.disabled);
    (free ?? input.current)?.focus();
  };

  const save = (value: string, confirmed: boolean, chip?: HTMLButtonElement) => {
    add.mutate(
      { classId: entry.id, body: { name: value, freeNameConfirmed: confirmed } },
      {
        onSuccess: () => {
          setName('');
          setProblem(undefined);
          nextField(chip);
        },
        onError: (error) => setProblem(problemOf(error)),
      },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = name.trim();
    if (value.length < 2) return setProblem(TOO_SHORT);
    if (isSuggestedGroupName(value)) return save(value, false);
    setPendingFree(value);
  };

  return (
    <div className="teacher-card">
      <h3>Gruppe anlegen</h3>
      <p className="teacher-note">
        Wählt einen neutralen Namen aus der Liste. Ein Gerät je Gruppe, die Kinder wählen ihre
        Gruppe beim Beitreten.
      </p>
      {Object.entries(GROUP_NAME_SUGGESTIONS).map(([category, names]) => (
        <fieldset key={category} className="teacher-suggestions">
          <legend>{category}</legend>
          <div className="teacher-suggestions__list">
            {names.map((suggestion) => {
              const used = taken.has(suggestion.toLocaleLowerCase('de'));
              return (
                <button
                  key={suggestion}
                  type="button"
                  className="teacher-chip"
                  disabled={used}
                  aria-disabled={add.isPending || undefined}
                  aria-label={used ? `${suggestion}, schon vergeben` : `${suggestion} anlegen`}
                  onClick={(event) => {
                    // Während des Speicherns gesperrt, der Vorschlag behält den Fokus
                    if (!add.isPending) save(suggestion, false, event.currentTarget);
                  }}
                >
                  {suggestion}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <form className="teacher-inline-form" onSubmit={submit} noValidate>
        <label htmlFor={inputId}>Oder ein eigener Name</label>
        <div className="teacher-inline-form__row">
          <input
            ref={input}
            id={inputId}
            className="teacher-input"
            value={name}
            maxLength={32}
            autoComplete="off"
            aria-invalid={problem?.field || undefined}
            aria-describedby={problem ? problemId : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          <Button type="submit" variant="secondary" aria-disabled={add.isPending || undefined}>
            Anlegen
          </Button>
        </div>
      </form>
      {problem && (
        <AnnouncedText as="p" id={problemId} className="teacher-form__error">
          {problem.text}
        </AnnouncedText>
      )}
      <FreeNameDialog
        name={pendingFree}
        onCancel={() => setPendingFree(undefined)}
        onConfirm={() => {
          const value = pendingFree!;
          setPendingFree(undefined);
          save(value, true);
        }}
      />
    </div>
  );
}

function GroupRow({
  group,
  writable,
  onDeleted,
}: {
  group: TeacherGroup;
  writable: boolean;
  onDeleted: () => void;
}) {
  const rename = useRenameGroup();
  const remove = useDeleteGroup();
  const device = useReleaseDevice();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(group.name);
  const [pendingFree, setPendingFree] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDevice, setConfirmDevice] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const inputId = useId();
  const problemId = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const renameButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(editing);

  // Das Formular tritt an die Stelle von „Umbenennen“ und umgekehrt, der Fokus wandert mit
  useEffect(() => {
    if (wasEditing.current === editing) return;
    wasEditing.current = editing;
    (editing ? nameInput.current : renameButton.current)?.focus();
  }, [editing]);

  const save = (value: string, confirmed: boolean) =>
    rename.mutate(
      { id: group.id, body: { name: value, freeNameConfirmed: confirmed } },
      {
        onSuccess: () => {
          setEditing(false);
          setProblem(undefined);
        },
        onError: (error) => setProblem(problemOf(error)),
      },
    );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = name.trim();
    if (value === group.name) return setEditing(false);
    if (value.length < 2) return setProblem(TOO_SHORT);
    if (isSuggestedGroupName(value)) return save(value, false);
    setPendingFree(value);
  };

  return (
    <tr>
      <th scope="row">
        {editing ? (
          <form
            className="teacher-inline-form teacher-inline-form--row"
            onSubmit={submit}
            noValidate
          >
            <label htmlFor={inputId} className="visually-hidden">
              Neuer Name für {group.name}
            </label>
            <input
              ref={nameInput}
              id={inputId}
              className="teacher-input"
              value={name}
              maxLength={32}
              autoComplete="off"
              aria-invalid={problem?.field || undefined}
              aria-describedby={problem ? problemId : undefined}
              onChange={(event) => setName(event.target.value)}
            />
            <Button type="submit" variant="secondary" aria-disabled={rename.isPending || undefined}>
              Speichern
            </Button>
            <Button variant="quiet" onClick={() => setEditing(false)}>
              Abbrechen
            </Button>
          </form>
        ) : (
          <span className="teacher-group-name">
            {group.figure && <FigureImage figure={group.figure} size={36} />}
            <span>
              {group.name}
              {group.freeName && <small className="teacher-tag">frei gewählt</small>}
            </span>
          </span>
        )}
        {problem && (
          <AnnouncedText as="span" id={problemId} className="teacher-form__error">
            {problem.text}
          </AnnouncedText>
        )}
      </th>
      <td data-label="Figur">{group.figure ? GROUP_FIGURE_NAMES[group.figure] : 'noch keine'}</td>
      <td data-label="Gerät">{group.joined ? 'angemeldet' : 'frei'}</td>
      {writable && (
        <td className="teacher-table__actions">
          <div>
            {!editing && (
              <Button ref={renameButton} variant="quiet" onClick={() => setEditing(true)}>
                Umbenennen<span className="visually-hidden"> {group.name}</span>
              </Button>
            )}
            {group.joined && (
              <Button variant="quiet" onClick={() => setConfirmDevice(true)}>
                Neues Gerät<span className="visually-hidden"> für {group.name}</span>
              </Button>
            )}
            <Button variant="quiet" onClick={() => setConfirmDelete(true)}>
              Löschen<span className="visually-hidden"> {group.name}</span>
            </Button>
          </div>
          <FreeNameDialog
            name={pendingFree}
            onCancel={() => setPendingFree(undefined)}
            onConfirm={() => {
              const value = pendingFree!;
              setPendingFree(undefined);
              save(value, true);
            }}
          />
          <Dialog
            open={confirmDevice}
            title={`Neues Gerät für ${group.name}?`}
            onClose={() => {
              setConfirmDevice(false);
              device.reset();
            }}
          >
            <div className="teacher-dialog">
              <p>
                Das bisherige Gerät der Gruppe verliert den Zugang, danach kann die Gruppe auf einem
                anderen Gerät beitreten. Was dort noch auf den Abgleich wartet, kommt erst an, wenn
                es wieder als Gruppe {group.name} beitritt. Ist das Gerät noch zur Hand, lasst es
                vorher einmal abgleichen.
              </p>
              {device.error && (
                <StatusMessage kind="problem">
                  {(device.error as TeacherApiError).message}
                </StatusMessage>
              )}
              <div className="teacher-dialog__actions">
                <Button
                  aria-disabled={device.isPending || undefined}
                  onClick={() =>
                    device.mutate(group.id, {
                      // Danach ist das Gerät frei und der Knopf verschwindet. Erst schließt der
                      // Dialog, dann geht der Fokus an „Umbenennen“.
                      onSuccess: () => {
                        flushSync(() => setConfirmDevice(false));
                        renameButton.current?.focus();
                      },
                    })
                  }
                >
                  Neues Gerät zulassen
                </Button>
                <Button variant="secondary" onClick={() => setConfirmDevice(false)}>
                  Abbrechen
                </Button>
              </div>
            </div>
          </Dialog>
          <Dialog
            open={confirmDelete}
            title={`Gruppe ${group.name} löschen?`}
            onClose={() => setConfirmDelete(false)}
          >
            <div className="teacher-dialog">
              <p>
                Alle Beobachtungen, Einordnungen und Bildbeiträge dieser Gruppe werden sofort und
                endgültig gelöscht. Das Gerät der Gruppe verliert den Zugang.
              </p>
              <div className="teacher-dialog__actions">
                <Button
                  icon="trash"
                  aria-disabled={remove.isPending || undefined}
                  onClick={() =>
                    // Die Zeile verschwindet mit der Gruppe, das Versprechen löst auch danach
                    // noch auf. Erst schließt der Dialog, denn solange er offen ist, nimmt
                    // nichts außerhalb den Fokus an. Dann geht er an die Überschrift der Liste.
                    remove.mutateAsync(group.id).then(
                      () => {
                        flushSync(() => setConfirmDelete(false));
                        onDeleted();
                      },
                      () => setConfirmDelete(false),
                    )
                  }
                >
                  Endgültig löschen
                </Button>
                <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                  Behalten
                </Button>
              </div>
            </div>
          </Dialog>
        </td>
      )}
    </tr>
  );
}

/** Gruppenverwaltung (F1). */
export function GroupsSection({ entry }: { entry: TeacherClass }) {
  const { writable: canWrite } = useTeacher();
  // Nach dem Abschluss lassen sich Gruppen nicht mehr anlegen, umbenennen oder neu anmelden.
  const writable = canWrite && !entry.completed;
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <div className="teacher-columns teacher-columns--wide-first">
      <div className="teacher-card">
        <h3 ref={heading} tabIndex={-1}>
          Gruppen der Lerngruppe
        </h3>
        {entry.groups.length === 0 ? (
          <p className="teacher-empty">Noch keine Gruppe angelegt.</p>
        ) : (
          <div className="teacher-table-wrap">
            <table className="teacher-table">
              <thead>
                <tr>
                  <th scope="col">Gruppe</th>
                  <th scope="col">Figur</th>
                  <th scope="col">Gerät</th>
                  {writable && <th scope="col">Aktionen</th>}
                </tr>
              </thead>
              <tbody>
                {entry.groups.map((group) => (
                  <GroupRow
                    key={group.id}
                    group={group}
                    writable={writable}
                    onDeleted={() => heading.current?.focus()}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {canWrite && entry.completed && (
          <p className="teacher-note">
            Die Quest ist abgeschlossen. Löschen lässt sich eine Gruppe weiter in ihrer Ansicht.
          </p>
        )}
        {!canWrite && (
          <p className="teacher-note">
            In der Beispielklasse lassen sich Gruppen nicht ändern. In eurer Kopie legt ihr Gruppen
            an, benennt sie um oder löscht sie.
          </p>
        )}
      </div>
      {writable && <AddGroupForm entry={entry} />}
    </div>
  );
}
