import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'react-router';
import {
  CLASS_CODE_LENGTH,
  classCode,
  classLookup,
  GROUP_FIGURE_NAMES,
  GROUP_FIGURES,
  normalizeClassCode,
  type ClassLookup,
  type GroupFigure,
} from '@gartway-quest/shared/groups';
import {
  AnnouncedText,
  Button,
  ButtonLink,
  Dialog,
  PaperCard,
  StatusMessage,
} from '../../design/components/index.ts';
import { FigureImage } from '../../graphics/figures.tsx';
import { DEFAULT_QUEST_ID, useQuestPackage } from '../../content/packages.ts';
import { Header } from '../../layout/Header.tsx';
import { PaperGround } from '../../design/PaperGround.tsx';
import { JoinError, useGroup } from '../../offline/GroupProvider.tsx';

type Step =
  | { kind: 'code' }
  | { kind: 'group'; code: string; lookup: ClassLookup }
  | { kind: 'figure'; code: string; lookup: ClassLookup; groupId: string };

async function fetchClass(code: string): Promise<ClassLookup> {
  let response: Response;
  try {
    response = await fetch(`/api/v1/classes/${encodeURIComponent(code)}`);
  } catch {
    throw new JoinError('Zum Beitreten braucht das Gerät einmal eine Verbindung.', 'network');
  }
  if (response.status === 404 || response.status === 400) {
    throw new JoinError(
      'Diesen Klassencode gibt es nicht. Prüft ihn mit eurer Lehrkraft.',
      'not_found',
    );
  }
  if (response.status === 429) {
    throw new JoinError(
      'Zu viele Versuche. Wartet eine Minute und versucht es dann noch einmal.',
      'other',
    );
  }
  if (!response.ok)
    throw new JoinError(
      'Der Server antwortet gerade nicht. Versucht es gleich noch einmal.',
      'other',
    );
  return classLookup.parse(await response.json());
}

function waiting(count: number) {
  return count === 1
    ? 'ein Ereignis wartet noch auf den Abgleich'
    : `${count} Ereignisse warten noch auf den Abgleich`;
}

/**
 * Klassenweg: Code eingeben, zugeteilte Gruppe wählen, Gruppenfigur wählen.
 * Kinder schreiben nichts außer dem Code der Lehrkraft.
 */
export function JoinView() {
  const { access, revoked, ready, storageMissing, status, join } = useGroup();
  const quest = useQuestPackage(DEFAULT_QUEST_ID);
  const [params] = useSearchParams();
  const [step, setStep] = useState<Step>({ kind: 'code' });
  const [code, setCode] = useState(() => normalizeClassCode(params.get('code') ?? ''));
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [figure, setFigure] = useState<GroupFigure>();
  const [switching, setSwitching] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const codeId = useId();
  const hintId = useId();
  const errorId = useId();
  // Lehnt der Server den Zugang ab, kann die Gruppe hier neu beitreten
  const joined = ready && !!access && !revoked;
  const previous = access?.session;

  // Jeder Schritt und die Begrüßung nach dem Beitritt beginnen an ihrer Überschrift
  useEffect(() => {
    heading.current?.focus();
  }, [step.kind, joined]);

  const checkCode = async (event?: FormEvent) => {
    event?.preventDefault();
    const normalized = normalizeClassCode(code);
    if (!classCode.safeParse(normalized).success) {
      setError(`Der Code hat ${CLASS_CODE_LENGTH} Zeichen, Buchstaben und Ziffern.`);
      codeInput.current?.focus();
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const lookup = await fetchClass(normalized);
      setStep({ kind: 'group', code: normalized, lookup });
    } catch (caught) {
      setError(caught instanceof JoinError ? caught.message : 'Das hat nicht geklappt.');
      // Den Code prüfen und korrigieren: Der Fokus geht ins Feld, die Meldung hängt daran
      codeInput.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (event?: FormEvent, replace = false) => {
    event?.preventDefault();
    if (step.kind !== 'figure' || !figure) {
      setError('Wählt zuerst eine Gruppenfigur.');
      return;
    }
    // Eine andere Gruppe löscht den Stand der bisherigen auf dem Gerät, erst nachfragen
    if (!replace && previous && previous.groupId !== step.groupId) {
      setSwitching(true);
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await join(step.code, step.groupId, figure, { replace });
    } catch (caught) {
      setError(
        caught instanceof JoinError ? caught.message : 'Der Beitritt hat gerade nicht geklappt.',
      );
      if (caught instanceof JoinError && caught.code === 'taken') {
        const lookup = await fetchClass(step.code).catch(() => step.lookup);
        setStep({ kind: 'group', code: step.code, lookup });
      }
    } finally {
      setBusy(false);
    }
  };

  if (joined && access) {
    const session = access.session;
    const placeId = session.releases[0]?.placeId;
    const place = quest.data?.pkg.places.find((entry) => entry.id === placeId);
    return (
      <div className="simple-page">
        <Header />
        <main id="inhalt" className="simple-page__content join">
          <PaperCard depth={2} textured as="section" aria-labelledby="titel" className="join__card">
            <div className="join__welcome">
              {session.figure && <FigureImage figure={session.figure} size={96} />}
              <div>
                <h1 id="titel" ref={heading} tabIndex={-1}>
                  Ihr seid Gruppe {session.name}
                </h1>
                <p>{session.classLabel}. Dieses Gerät gehört jetzt zu eurer Gruppe.</p>
              </div>
            </div>
            <div className="join__actions">
              {place && (
                <ButtonLink to={`/ort/${place.id}`} large icon="forward">
                  {place.name} öffnen
                </ButtonLink>
              )}
              <ButtonLink to="/" variant="secondary" icon="map">
                Zur Karte
              </ButtonLink>
            </div>
          </PaperCard>
        </main>
        <PaperGround />
      </div>
    );
  }

  return (
    <div className="simple-page">
      <Header />
      <main id="inhalt" className="simple-page__content join">
        <PaperCard depth={2} textured as="section" aria-labelledby="titel" className="join__card">
          <p className="join__steps">
            Schritt {step.kind === 'code' ? 1 : step.kind === 'group' ? 2 : 3} von 3
          </p>
          {storageMissing && (
            <StatusMessage kind="info">
              <p>
                Dieses Gerät kann gerade nichts dauerhaft speichern, etwa im privaten Modus des
                Browsers. Zum Beitreten öffnet die Seite bitte in einem normalen Fenster.
              </p>
            </StatusMessage>
          )}
          {revoked && previous && (
            <StatusMessage kind="info">
              <p>
                Dieses Gerät war Gruppe {previous.name}. Der Server nimmt von ihm nichts mehr an,
                etwa weil eure Lehrkraft ein neues Gerät zugelassen hat
                {status.pending > 0 ? `, und ${waiting(status.pending)}` : ''}. Tretet ihr wieder
                als Gruppe {previous.name} bei, bleibt alles erhalten.
              </p>
            </StatusMessage>
          )}

          {step.kind === 'code' && (
            <form className="join__form" onSubmit={(event) => void checkCode(event)} noValidate>
              <h1 id="titel" ref={heading} tabIndex={-1}>
                Mit Klassencode beitreten
              </h1>
              <p id={hintId}>Den Code bekommt ihr von eurer Lehrkraft. Er hat sechs Zeichen.</p>
              <label htmlFor={codeId} className="join__label">
                Klassencode
              </label>
              <input
                ref={codeInput}
                id={codeId}
                className="join__code"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={9}
                aria-describedby={error ? `${errorId} ${hintId}` : hintId}
                aria-invalid={error ? true : undefined}
              />
              {error && (
                <AnnouncedText as="p" id={errorId} className="join__error">
                  {error}
                </AnnouncedText>
              )}
              <Button
                type="submit"
                large
                icon="forward"
                disabled={storageMissing}
                aria-disabled={busy || undefined}
              >
                Code prüfen
              </Button>
            </form>
          )}

          {step.kind === 'group' && (
            <form
              className="join__form"
              onSubmit={(event) => {
                event.preventDefault();
                const selected = new FormData(event.currentTarget).get('group');
                if (typeof selected !== 'string') {
                  setError('Wählt eure Gruppe aus.');
                  return;
                }
                setError(undefined);
                setStep({
                  kind: 'figure',
                  code: step.code,
                  lookup: step.lookup,
                  groupId: selected,
                });
              }}
            >
              <h1 id="titel" ref={heading} tabIndex={-1}>
                Welche Gruppe seid ihr?
              </h1>
              <fieldset className="join__choices">
                <legend>{step.lookup.label}, eure Lehrkraft hat diese Gruppen angelegt.</legend>
                {step.lookup.groups.map((group) => (
                  <label
                    key={group.id}
                    className={group.joined ? 'join__choice join__choice--taken' : 'join__choice'}
                  >
                    <input type="radio" name="group" value={group.id} disabled={group.joined} />
                    <span className="join__choice-name">{group.name}</span>
                    {group.joined && (
                      <span className="join__choice-note">schon auf einem Gerät</span>
                    )}
                  </label>
                ))}
              </fieldset>
              {error && (
                <AnnouncedText as="p" className="join__error">
                  {error}
                </AnnouncedText>
              )}
              <div className="join__actions">
                <Button type="submit" large icon="forward">
                  Weiter
                </Button>
                <Button
                  variant="quiet"
                  icon="back"
                  onClick={() => {
                    setError(undefined);
                    setStep({ kind: 'code' });
                  }}
                >
                  Anderer Code
                </Button>
              </div>
            </form>
          )}

          {step.kind === 'figure' && (
            <form className="join__form" onSubmit={(event) => void confirm(event)}>
              <h1 id="titel" ref={heading} tabIndex={-1}>
                Wählt eure Gruppenfigur
              </h1>
              <fieldset className="join__figures">
                <legend>
                  Die Figur steht für eure ganze Gruppe, Gruppe{' '}
                  {step.lookup.groups.find((group) => group.id === step.groupId)?.name}.
                </legend>
                {GROUP_FIGURES.map((option) => (
                  <label key={option} className="join__figure">
                    <input
                      type="radio"
                      name="figure"
                      value={option}
                      checked={figure === option}
                      onChange={() => setFigure(option)}
                    />
                    <FigureImage figure={option} size={72} />
                    <span>{GROUP_FIGURE_NAMES[option]}</span>
                  </label>
                ))}
              </fieldset>
              {error && (
                <AnnouncedText as="p" className="join__error">
                  {error}
                </AnnouncedText>
              )}
              <div className="join__actions">
                <Button type="submit" large icon="check" aria-disabled={busy || undefined}>
                  Beitreten
                </Button>
                <Button
                  variant="quiet"
                  icon="back"
                  onClick={() => {
                    setError(undefined);
                    setStep({ kind: 'group', code: step.code, lookup: step.lookup });
                  }}
                >
                  Andere Gruppe
                </Button>
              </div>
            </form>
          )}
          {step.kind === 'figure' && previous && (
            <Dialog open={switching} title="Gruppe wechseln?" onClose={() => setSwitching(false)}>
              <p>
                Auf diesem Gerät liegt noch der Stand von Gruppe {previous.name}
                {status.pending > 0 ? `, ${waiting(status.pending)}` : ''}. Tretet ihr als Gruppe{' '}
                {step.lookup.groups.find((group) => group.id === step.groupId)?.name} bei, wird er
                gelöscht. Seid ihr Gruppe {previous.name}, wählt diese Gruppe, dann bleibt alles
                erhalten.
              </p>
              <div className="join__actions">
                <Button
                  icon="trash"
                  onClick={() => {
                    // Erst schließt der Dialog, dann geht der Fokus nach dem Beitritt an die Begrüßung
                    flushSync(() => setSwitching(false));
                    void confirm(undefined, true);
                  }}
                >
                  Wechseln und löschen
                </Button>
                <Button variant="secondary" onClick={() => setSwitching(false)}>
                  Zurück
                </Button>
              </div>
            </Dialog>
          )}
        </PaperCard>
      </main>
      <PaperGround />
    </div>
  );
}
