import { useState } from 'react';
import {
  MAX_VOTES,
  dilemmaModule,
  leadingOptions,
  type DilemmaGame as Game,
} from '@gartway-quest/shared/engine';
import { Button } from '../../design/components/index.ts';
import { useRichText, useText } from '../../content/text.ts';
import { useMinigameSession } from '../../play/useMinigameSession.ts';
import { t } from '../common.tsx';
import { GameShell, type GameProps } from '../GameShell.tsx';

const TEXT = {
  instructions: t(
    'Hier gibt es keine richtige Antwort. Jedes Kind tippt einmal bei seiner Wahl auf „Stimme dazu“. Danach entscheidet ihr euch gemeinsam. Die Stimmen werden nirgends gespeichert.',
    'Hier gibt es kein Richtig und kein Falsch. Jedes Kind wählt einmal. Dann entscheidet ihr zusammen. Die Stimmen werden nicht gespeichert.',
  ),
};

/**
 * Format Dilemma-Entscheidung. Die Stimmen liegen nur im Speicher dieser
 * Seite und verschwinden mit der Auflösung. Danach zeigt die Ansicht Folgen,
 * Begegnungen und Sichtweisen jeder Möglichkeit.
 */
export function DilemmaGame({
  game,
  item,
  context,
  stationGameIds,
  next,
  footer,
  onResolved,
}: GameProps & { game: Game }) {
  const pick = useText();
  const rich = useRichText();
  const [state, dispatch] = useMinigameSession(dilemmaModule, game, context, {
    itemId: item.id,
    stationGameIds,
  });
  const [announcement, setAnnouncement] = useState('');
  const votes = state.game.votes;
  const total = Object.values(votes).reduce((sum, count) => sum + count, 0);
  const leading = leadingOptions(state.game);
  const title = (id: string) => pick(game.options.find((option) => option.id === id)!.title);

  const chosen = state.game.chosen;

  return (
    <GameShell
      className="minigame--dilemma"
      game={game}
      item={item}
      state={state}
      dispatch={dispatch}
      maxAttempts={dilemmaModule.maxAttempts}
      instructions={TEXT.instructions}
      submitLabel={
        chosen ? `Wir entscheiden uns für: ${title(chosen)}` : 'Gemeinsame Entscheidung festhalten'
      }
      canSubmit={dilemmaModule.canSubmit(game, state.game)}
      announcement={announcement}
      resultTitle="Was jede Wahl bewirkt"
      resultBody={
        <ul className="dilemma__outcomes">
          {game.options.map((option) => (
            <li
              key={option.id}
              className={
                option.id === chosen
                  ? 'dilemma__outcome dilemma__outcome--chosen'
                  : 'dilemma__outcome'
              }
            >
              <h3>
                {pick(option.title)}
                {option.id === chosen && (
                  <span className="dilemma__chosen"> Eure Entscheidung</span>
                )}
              </h3>
              <p>{rich(option.consequences)}</p>
              <p className="dilemma__encounter">{rich(option.encounter)}</p>
              <dl className="dilemma__views">
                {option.perspectives.map((perspective, index) => (
                  <div key={index}>
                    <dt>{rich(perspective.who)}</dt>
                    <dd>{rich(perspective.view)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      }
      next={next}
      footer={footer}
      onResolved={onResolved}
    >
      <p className="dilemma__situation">{rich(game.situation)}</p>
      <ul className="dilemma__options">
        {game.options.map((option) => {
          const count = votes[option.id] ?? 0;
          const share = total > 0 ? count / total : 0;
          return (
            <li key={option.id} className="dilemma__option">
              <h2 className="dilemma__title">{pick(option.title)}</h2>
              <div className="dilemma__bar" aria-hidden="true">
                <span style={{ width: `${Math.round(share * 100)}%` }} />
              </div>
              <p className="dilemma__count">{count === 1 ? '1 Stimme' : `${count} Stimmen`}</p>
              <div className="dilemma__vote">
                <Button
                  variant="secondary"
                  onClick={() => {
                    // Die Zahl der Stimmen ist begrenzt (Engine). Über der Grenze zählt nichts mehr.
                    if (total >= MAX_VOTES) {
                      setAnnouncement(
                        `Alle ${MAX_VOTES} Stimmen sind vergeben. Nehmt zuerst eine Stimme zurück.`,
                      );
                      return;
                    }
                    dispatch({ type: 'input', input: { kind: 'vote', optionId: option.id } });
                    setAnnouncement(`Stimme gezählt für ${pick(option.title)}.`);
                  }}
                >
                  Stimme dazu<span className="visually-hidden">: {pick(option.title)}</span>
                </Button>
                <Button
                  variant="quiet"
                  disabled={count === 0}
                  onClick={(event) => {
                    // Mit der letzten Stimme wird der Knopf gesperrt, der Fokus geht an „Stimme dazu“
                    if (count === 1) {
                      event.currentTarget.parentElement
                        ?.querySelector<HTMLButtonElement>('button')
                        ?.focus();
                    }
                    dispatch({ type: 'input', input: { kind: 'unvote', optionId: option.id } });
                    setAnnouncement(`Eine Stimme weniger für ${pick(option.title)}.`);
                  }}
                >
                  Eine weg<span className="visually-hidden">: {pick(option.title)}</span>
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {total > 0 && (
        <fieldset className="dilemma__decision">
          <legend>
            {leading.length > 1
              ? 'Gleichstand. Sprecht noch einmal miteinander und wählt dann gemeinsam.'
              : 'Eure gemeinsame Entscheidung'}
          </legend>
          {game.options.map((option) => (
            <label key={option.id} className="dilemma__choice">
              <input
                type="radio"
                name={`entscheidung-${game.id}`}
                checked={chosen === option.id}
                onChange={() =>
                  dispatch({ type: 'input', input: { kind: 'choose', optionId: option.id } })
                }
              />
              <span>
                {pick(option.title)}
                {leading.length === 1 && leading[0] === option.id && (
                  <small className="dilemma__leading"> meiste Stimmen</small>
                )}
              </span>
            </label>
          ))}
        </fieldset>
      )}
    </GameShell>
  );
}
