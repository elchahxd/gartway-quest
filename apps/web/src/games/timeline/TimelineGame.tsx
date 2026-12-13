import { useCallback, useEffect, useRef, useState } from 'react';
import {
  timelineModule,
  timelineSolution,
  type TimelineGame as Game,
} from '@gartway-quest/shared/engine';
import { Button } from '../../design/components/index.ts';
import { Icon } from '../../design/Icon.tsx';
import { useText } from '../../content/text.ts';
import { useMinigameSession } from '../../play/useMinigameSession.ts';
import { t } from '../common.tsx';
import { GameShell, type GameProps } from '../GameShell.tsx';
import { useDrag } from '../useDrag.ts';

const TEXT = {
  instructions: t(
    'Bringt die Karten in die richtige Reihenfolge, das Früheste nach oben. Mit „nach oben“ und „nach unten“ oder durch Ziehen am Griff.',
    'Was war zuerst? Das kommt nach oben. Schiebt die Karten mit den Knöpfen „nach oben“ und „nach unten“.',
  ),
};

/** Format Zeitstrahl: Karten ordnen mit Knöpfen, Tastatur oder Ziehen. */
export function TimelineGame({
  game,
  item,
  context,
  stationGameIds,
  next,
  footer,
  onResolved,
}: GameProps & { game: Game }) {
  const pick = useText();
  const [state, dispatch] = useMinigameSession(timelineModule, game, context, {
    itemId: item.id,
    stationGameIds,
  });
  const [announcement, setAnnouncement] = useState('');
  const [focusRequest, setFocusRequest] = useState<{ cardId: string; dir: 'up' | 'down' } | null>(
    null,
  );
  const list = useRef<HTMLOListElement>(null);
  const card = useCallback(
    (id: string) => game.cards.find((entry) => entry.id === id)!,
    [game.cards],
  );
  const total = state.game.order.length;

  const move = useCallback(
    (cardId: string, to: number, via: 'buttons' | 'drag', dir?: 'up' | 'down') => {
      dispatch({ type: 'input', input: { cardId, to, via } });
      setFocusRequest(dir ? { cardId, dir } : null);
      setAnnouncement(`${pick(card(cardId).label)} ist jetzt an Stelle ${to + 1} von ${total}.`);
    },
    [dispatch, total, pick, card],
  );
  const drag = useDrag(
    useCallback(
      (from: number, to: number) => move(state.game.order[from]!, to, 'drag'),
      [move, state.game.order],
    ),
  );
  // Der Fokus bleibt nach dem Verschieben bei der Karte, auch wenn sie am Rand ankommt.
  useEffect(() => {
    if (!focusRequest) return;
    const item = list.current?.querySelector<HTMLElement>(`[data-card="${focusRequest.cardId}"]`);
    const wanted = item?.querySelector<HTMLButtonElement>(`button[data-dir="${focusRequest.dir}"]`);
    const other = item?.querySelector<HTMLButtonElement>(
      `button[data-dir="${focusRequest.dir === 'up' ? 'down' : 'up'}"]`,
    );
    (wanted && !wanted.disabled ? wanted : other)?.focus();
  }, [focusRequest, state.game.order]);
  const detail = state.evaluation?.detail;
  const showCorrect = state.phase === 'retry' && detail;

  return (
    <GameShell
      className="minigame--timeline"
      game={game}
      item={item}
      state={state}
      dispatch={dispatch}
      maxAttempts={timelineModule.maxAttempts}
      instructions={TEXT.instructions}
      submitLabel="Reihenfolge prüfen"
      canSubmit
      announcement={announcement}
      retryMessage={
        detail
          ? detail.correctCount === 0
            ? 'Noch steht keine Karte an ihrer Stelle.'
            : detail.correctCount === 1
              ? `1 von ${detail.total} Karten steht schon an der richtigen Stelle. Sie ist mit einem Haken markiert.`
              : `${detail.correctCount} von ${detail.total} Karten stehen schon an der richtigen Stelle. Sie sind mit einem Haken markiert.`
          : undefined
      }
      resultTitle={state.solved ? 'Die Reihenfolge stimmt' : 'So ist die Reihenfolge'}
      resultBody={
        <ol className="timeline timeline--solved">
          {timelineSolution(game).map((id) => (
            <li key={id} className="timeline__card timeline__card--solved">
              <span className="timeline__year">{pick(card(id).display)}</span>
              <span className="timeline__label">{pick(card(id).label)}</span>
            </li>
          ))}
        </ol>
      }
      next={next}
      footer={footer}
      onResolved={onResolved}
    >
      <ol ref={list} className="timeline" aria-label="Karten von früh nach spät">
        {state.game.order.map((id, index) => {
          const right = showCorrect && detail.correct[index];
          const label = pick(card(id).label);
          return (
            <li
              key={id}
              data-drop={index}
              data-card={id}
              className={[
                'timeline__card',
                drag.dragging === index && 'timeline__card--dragging',
                drag.over === index && drag.dragging !== index && 'timeline__card--over',
                right && 'timeline__card--right',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span className="timeline__handle" aria-hidden="true" {...drag.handlers(index)}>
                <Icon name="list" size={22} />
              </span>
              <span className="timeline__position" aria-hidden="true">
                {index + 1}
              </span>
              <span className="timeline__label">
                {label}
                {right && (
                  <span className="timeline__right">
                    <Icon name="check" size={16} /> richtig
                  </span>
                )}
              </span>
              <span className="timeline__buttons">
                <Button
                  variant="secondary"
                  icon="arrowUp"
                  disabled={index === 0}
                  data-dir="up"
                  onClick={() => move(id, index - 1, 'buttons', 'up')}
                  aria-label={`${label} nach oben`}
                >
                  <span className="visually-hidden">nach oben</span>
                </Button>
                <Button
                  variant="secondary"
                  icon="arrowDown"
                  disabled={index === total - 1}
                  data-dir="down"
                  onClick={() => move(id, index + 1, 'buttons', 'down')}
                  aria-label={`${label} nach unten`}
                >
                  <span className="visually-hidden">nach unten</span>
                </Button>
              </span>
            </li>
          );
        })}
      </ol>
    </GameShell>
  );
}
