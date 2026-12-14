import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Item, Minigame, Text } from '@gartway-quest/shared/content';
import type { SessionAction, SessionState, TaskContext } from '@gartway-quest/shared/engine';
import { Button, StatusMessage } from '../design/components/index.ts';
import { useRichText, useText } from '../content/text.ts';
import { HintPanel, PositionBadge, t } from './common.tsx';

/** Bedienbare Felder eines Spiels, das erste bekommt nach „Weiter versuchen“ den Fokus */
const FIELD =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

const TEXT = {
  retry: t('Weiter versuchen', 'Weiter versuchen'),
  reveal: t('Auflösung ansehen', 'Lösung ansehen'),
  notSolved: t(
    'Das war knifflig. Jetzt seht ihr, wie es zusammengehört.',
    'Das war schwer. Jetzt seht ihr die Lösung.',
  ),
};

/**
 * Region für die Ansagen eines Spiels. Jede neue Ansage kommt als ein neues
 * Element hinein. Änderte React die Textknoten einer Ansage mit Wendung
 * einzeln, las NVDA mit Firefox die Teile getrennt und umgestellt vor.
 */
function Announcement({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState({ children, key: 0 });
  if (shown.children !== children) setShown({ children, key: shown.key + 1 });
  return (
    <p className="visually-hidden" aria-live="polite">
      <span key={shown.key}>{children}</span>
    </p>
  );
}

/**
 * Gemeinsamer Rahmen der Formate Puzzle, Zeitstrahl, Zuordnen und Dilemma:
 * Aufgabe, Hilfen, Rückmeldung nach einem Fehlversuch, Auflösung mit
 * Erklärung und Gewinn. Der Fokus folgt jedem Schritt, nie ein Zeitlimit.
 */
export function GameShell<State, Detail, Input>({
  game,
  item,
  state,
  dispatch,
  maxAttempts,
  instructions,
  submitLabel,
  canSubmit,
  retryMessage,
  resultTitle,
  resultBody,
  announcement,
  next,
  footer,
  onResolved,
  className,
  children,
}: {
  game: Minigame;
  item: Item;
  state: SessionState<State, Detail>;
  dispatch: (action: SessionAction<Input>) => void;
  maxAttempts: number;
  instructions: Text;
  submitLabel: string;
  canSubmit: boolean;
  retryMessage?: ReactNode;
  resultTitle: string;
  resultBody?: ReactNode;
  /** Ansage für Screenreader nach jeder Änderung, etwa nach einem Tausch. Wendungen in anderer Sprache tragen `lang`. */
  announcement?: ReactNode;
  next?: ReactNode;
  footer?: ReactNode;
  onResolved?: (solved: boolean) => void;
  className: string;
  children: ReactNode;
}) {
  const pick = useText();
  const rich = useRichText();
  const board = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const reported = useRef(false);
  const retried = useRef(false);
  const resolved = state.phase === 'resolved';

  useEffect(() => {
    if (state.phase === 'retry') feedback.current?.focus();
    if (state.phase === 'playing' && retried.current) {
      retried.current = false;
      // Nach „Weiter versuchen“ geht es am ersten Feld des Spiels weiter
      board.current?.querySelector<HTMLElement>(FIELD)?.focus();
    }
    if (state.phase === 'resolved') {
      result.current?.focus();
      if (!reported.current) {
        reported.current = true;
        onResolved?.(state.solved);
      }
    }
  }, [state.phase, state.attempts, state.solved, onResolved]);

  return (
    <div className={`minigame ${className}`}>
      <h1 id="aufgabe-titel" className="play-page__question">
        {pick(game.title)}
      </h1>
      <p className="minigame__prompt">{rich(game.prompt)}</p>
      <Announcement>{announcement}</Announcement>

      {!resolved && (
        <>
          <p className="minigame__instructions">{pick(instructions)}</p>
          <div ref={board} className="minigame__board">
            {children}
          </div>
          {state.phase === 'retry' && (
            <div ref={feedback} tabIndex={-1} className="minigame__feedback">
              <StatusMessage kind="hint">
                {retryMessage && <p>{retryMessage}</p>}
                <p>{rich(game.feedback.retry)}</p>
                <p className="minigame__attempts">
                  Versuch {state.attempts} von {maxAttempts}
                </p>
              </StatusMessage>
            </div>
          )}
          <HintPanel
            hints={game.hints}
            shown={state.hintsShown}
            onHint={() => dispatch({ type: 'hint' })}
            actions={
              state.phase === 'retry' ? (
                <span className="minigame__action-group">
                  <Button variant="quiet" onClick={() => dispatch({ type: 'reveal' })}>
                    {pick(TEXT.reveal)}
                  </Button>
                  <Button
                    large
                    onClick={() => {
                      retried.current = true;
                      dispatch({ type: 'retry' });
                    }}
                  >
                    {pick(TEXT.retry)}
                  </Button>
                </span>
              ) : (
                <Button
                  large
                  className="minigame__submit"
                  disabled={!canSubmit}
                  onClick={() => dispatch({ type: 'submit' })}
                >
                  {submitLabel}
                </Button>
              )
            }
          />
        </>
      )}

      {resolved && (
        <section className="minigame__result" aria-labelledby="ergebnis-titel">
          <h2 id="ergebnis-titel" ref={result} tabIndex={-1} className="minigame__result-title">
            {resultTitle}
          </h2>
          {resultBody}
          <StatusMessage kind="success">
            <p>{rich(state.solved ? game.feedback.success : TEXT.notSolved)}</p>
          </StatusMessage>
          <p className="minigame__explanation">{rich(game.explanation)}</p>
          <p className="minigame__reward">
            <strong>{pick(item.name)}</strong> kommt in eure Sammelkiste.
          </p>
          {next && <div className="play-page__actions">{next}</div>}
        </section>
      )}

      <div className="play-page__footer">
        {footer}
        <PositionBadge
          position={state.position}
          onHandOver={resolved ? undefined : () => dispatch({ type: 'handOver' })}
        />
      </div>
    </div>
  );
}

/** Gemeinsame Angaben jedes Formats aus der Spielansicht */
export interface GameProps {
  item: Item;
  context: TaskContext;
  stationGameIds: readonly string[];
  next?: ReactNode;
  footer?: ReactNode;
  onResolved?: (solved: boolean) => void;
}
