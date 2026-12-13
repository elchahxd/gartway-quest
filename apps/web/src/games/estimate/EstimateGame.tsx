import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Item } from '@gartway-quest/shared/content';
import {
  estimateModule,
  type EstimateGame as Game,
  type TaskContext,
} from '@gartway-quest/shared/engine';
import { Button, Slider, StatusMessage } from '../../design/components/index.ts';
import { formatNumber, useRichText, useText } from '../../content/text.ts';
import { useMinigameSession } from '../../play/useMinigameSession.ts';
import { useSettings } from '../../settings/settings.tsx';
import { HintPanel, PositionBadge, t } from '../common.tsx';

const TEXT = {
  instructions: t(
    'Besprecht euch und einigt euch auf eine Zahl. Ihr habt alle Zeit, die ihr braucht.',
    'Sprecht zusammen. Einigt euch auf eine Zahl. Ihr habt so viel Zeit, wie ihr braucht.',
  ),
  submit: t('Unsere Schätzung abgeben', 'Schätzung abgeben'),
  retry: t('Noch einmal schätzen', 'Noch einmal schätzen'),
  reveal: t('Auflösung ansehen', 'Lösung ansehen'),
  notSolved: t(
    'Schätzen ist schwer, auch für Erwachsene. Jetzt wisst ihr es genau.',
    'Schätzen ist schwer. Jetzt wisst ihr die Zahl.',
  ),
};

function directionText(
  direction: 'higher' | 'lower' | 'exact',
  value: string,
  unit: string,
  plain: boolean,
) {
  if (direction === 'higher') {
    return plain
      ? `Die Zahl ist größer als ${value}.`
      : `Da geht noch was. Der gesuchte Wert ist größer als ${value} ${unit}.`;
  }
  return plain
    ? `Die Zahl ist kleiner als ${value}.`
    : `Ein bisschen zu viel des Guten. Der gesuchte Wert ist kleiner als ${value} ${unit}.`;
}

function distanceText(
  distance: number,
  direction: 'higher' | 'lower' | 'exact',
  unit: string,
  plain: boolean,
) {
  if (direction === 'exact')
    return plain ? 'Ihr habt die Zahl genau getroffen.' : 'Ihr habt den Wert genau getroffen.';
  const amount = `${formatNumber(distance)} ${unit}`;
  if (plain) return `Ihr wart ${amount} daneben.`;
  return `Eure Schätzung lag ${amount} ${direction === 'higher' ? 'unter' : 'über'} dem Wert.`;
}

/** Skala mit Schätzung, Lösung und dem Bereich, der als gut geschätzt gilt. */
function EstimateScale({ game, value, unit }: { game: Game; value: number; unit: string }) {
  const position = (number: number) => `${((number - game.min) / (game.max - game.min)) * 100}%`;
  const low = Math.max(game.min, game.answer - game.tolerance);
  const high = Math.min(game.max, game.answer + game.tolerance);
  return (
    <div className="estimate-scale" aria-hidden="true">
      <div className="estimate-scale__track">
        <span
          className="estimate-scale__band"
          style={
            {
              left: position(low),
              width: `calc(${position(high)} - ${position(low)})`,
            } as CSSProperties
          }
        />
        <span
          className="estimate-scale__marker estimate-scale__marker--guess"
          style={{ left: position(value) }}
        >
          <span className="estimate-scale__label">Eure Schätzung {formatNumber(value)}</span>
        </span>
        <span
          className="estimate-scale__marker estimate-scale__marker--answer"
          style={{ left: position(game.answer) }}
        >
          <span className="estimate-scale__label">
            Gesucht rund {formatNumber(game.answer)} {unit}
          </span>
        </span>
      </div>
      <div className="estimate-scale__ends">
        <span>{formatNumber(game.min)}</span>
        <span>{formatNumber(game.max)}</span>
      </div>
      <p className="estimate-scale__key">
        <span className="estimate-scale__swatch" />
        Gestreift: gut geschätzt
      </p>
    </div>
  );
}

/**
 * Format Schätzfrage. Regler und Zahlenfeld sind gleichwertig, kein Zeitlimit.
 * Nach einem Fehlversuch nennt die Rückmeldung die Richtung, nach drei
 * Versuchen oder auf Wunsch folgt die Auflösung mit Abstand und Erklärung.
 */
export function EstimateGame({
  game,
  context,
  item,
  stationGameIds,
  next,
  footer,
  onResolved,
}: {
  game: Game;
  context: TaskContext;
  item: Item;
  /** Alle Minigames der Station, um ihren Abschluss zu erkennen */
  stationGameIds: readonly string[];
  /** Wege nach der Auflösung, etwa zurück zur Karte */
  next?: ReactNode;
  /** Weitere Angaben in der Fußleiste, etwa der Fortschritt im Ort */
  footer?: ReactNode;
  onResolved?: (solved: boolean) => void;
}) {
  const pick = useText();
  const rich = useRichText();
  const [state, dispatch] = useMinigameSession(estimateModule, game, context, {
    itemId: item.id,
    stationGameIds,
  });
  const plain = useSettings().settings.plainLanguage;
  const unit = pick(game.unit);
  const root = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const reported = useRef(false);
  const retried = useRef(false);

  useEffect(() => {
    if (state.phase === 'retry') feedback.current?.focus();
    if (state.phase === 'playing' && retried.current) {
      retried.current = false;
      // Nach „Noch einmal schätzen“ geht es am Regler weiter
      root.current?.querySelector<HTMLInputElement>('.slider__range')?.focus();
    }
    if (state.phase === 'resolved') {
      result.current?.focus();
      if (!reported.current) {
        reported.current = true;
        onResolved?.(state.solved);
      }
    }
  }, [state.phase, state.attempts, state.solved, onResolved]);

  const detail = state.evaluation?.detail;
  const resolved = state.phase === 'resolved';

  return (
    <div ref={root} className="minigame minigame--estimate">
      <h1 id="aufgabe-titel" className="play-page__question">
        {pick(game.title)}
      </h1>
      <p className="minigame__prompt">{rich(game.prompt)}</p>

      {!resolved && (
        <>
          <p className="minigame__instructions">{pick(TEXT.instructions)}</p>
          <Slider
            label="Eure Schätzung"
            value={state.game.value}
            min={game.min}
            max={game.max}
            step={game.step}
            unit={unit}
            withNumberInput
            numberInputLabel={`Eure Schätzung in ${unit}`}
            onChange={(value, via) => dispatch({ type: 'input', input: { value, via } })}
          />
          {state.phase === 'retry' && detail && (
            <div ref={feedback} tabIndex={-1} className="minigame__feedback">
              <StatusMessage kind="hint">
                <p>{directionText(detail.direction, formatNumber(detail.value), unit, plain)}</p>
                <p>{rich(game.feedback.retry)}</p>
                <p className="minigame__attempts">
                  Versuch {state.attempts} von {estimateModule.maxAttempts}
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
                  onClick={() => dispatch({ type: 'submit' })}
                >
                  {pick(TEXT.submit)}
                </Button>
              )
            }
          />
        </>
      )}

      {resolved && detail && (
        <section className="minigame__result" aria-labelledby="ergebnis-titel">
          <h2 id="ergebnis-titel" ref={result} tabIndex={-1} className="minigame__result-title">
            {state.solved
              ? detail.direction === 'exact'
                ? 'Genau getroffen'
                : 'Gut geschätzt'
              : 'Die Auflösung'}
          </h2>
          <EstimateScale game={game} value={detail.value} unit={unit} />
          <StatusMessage kind="success">
            <p className="minigame__answer">
              Gesucht waren rund {formatNumber(game.answer)} {unit}.{' '}
              {distanceText(detail.distance, detail.direction, unit, plain)}
            </p>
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
