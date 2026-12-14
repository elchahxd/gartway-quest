import { useEffect, useState, type ReactNode } from 'react';
import { matchingModule, type MatchingGame as Game } from '@gartway-quest/shared/engine';
import { Button } from '../../design/components/index.ts';
import { Icon } from '../../design/Icon.tsx';
import { useText } from '../../content/text.ts';
import { useMinigameSession } from '../../play/useMinigameSession.ts';
import { t } from '../common.tsx';
import { GameShell, type GameProps } from '../GameShell.tsx';

/**
 * Die Anweisung nennt die Spalten mit ihren Überschriften, nicht mit „links“ und
 * „rechts“. Auf schmalen Geräten stehen die Spalten untereinander.
 */
const instructions = (game: Game) =>
  t(
    `Wählt in der Spalte „${game.leftHeading.standard}“ einen Begriff und dann in der Spalte „${game.rightHeading.standard}“, was dazu passt. Ein Paar lässt sich wieder lösen.`,
    `Tippt in „${game.leftHeading.plain}“ ein Wort an. Dann tippt in „${game.rightHeading.plain}“ das passende Wort an.`,
  );

/** Format Zuordnen: erst in der ersten Spalte wählen, dann in der zweiten. */
export function MatchingGame({
  game,
  item,
  context,
  stationGameIds,
  next,
  footer,
  onResolved,
}: GameProps & { game: Game }) {
  const pick = useText();
  const [state, dispatch] = useMinigameSession(matchingModule, game, context, {
    itemId: item.id,
    stationGameIds,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<ReactNode>('');
  const leftLabel = (id: string) => pick(game.left.find((entry) => entry.id === id)!.label);
  const rightLabel = (id: string) => pick(game.right.find((entry) => entry.id === id)!.label);
  // Begriffe in der Ansage behalten die Sprache ihrer Spalte (WCAG 3.1.2)
  const inLeft = (text: string) =>
    game.leftLanguage ? <span lang={game.leftLanguage}>{text}</span> : text;
  const inRight = (text: string) =>
    game.rightLanguage ? <span lang={game.rightLanguage}>{text}</span> : text;
  const pairs = state.game.pairs;
  const partnerOf = (rightId: string) =>
    Object.entries(pairs).find(([, right]) => right === rightId)?.[0];
  const detail = state.evaluation?.detail;
  const showCorrect = state.phase === 'retry' && detail;
  useEffect(() => setSelected(null), [state.phase]);
  const leftHeading = pick(game.leftHeading);
  const rightHeading = pick(game.rightHeading);

  const pair = (rightId: string) => {
    if (!selected) {
      setAnnouncement(`Wählt zuerst einen Begriff aus der Spalte ${leftHeading}.`);
      return;
    }
    dispatch({ type: 'input', input: { kind: 'pair', leftId: selected, rightId } });
    setAnnouncement(
      <>
        Paar gebildet: {inLeft(leftLabel(selected))} und {inRight(rightLabel(rightId))}.
      </>,
    );
    setSelected(null);
  };

  return (
    <GameShell
      className="minigame--matching"
      game={game}
      item={item}
      state={state}
      dispatch={dispatch}
      maxAttempts={matchingModule.maxAttempts}
      instructions={instructions(game)}
      submitLabel="Paare prüfen"
      canSubmit={matchingModule.canSubmit(game, state.game)}
      announcement={announcement}
      retryMessage={
        detail
          ? detail.correctCount === 0
            ? 'Noch stimmt keines der Paare.'
            : detail.correctCount === 1
              ? `1 von ${detail.total} Paaren stimmt schon. Es ist markiert.`
              : `${detail.correctCount} von ${detail.total} Paaren stimmen schon. Sie sind markiert.`
          : undefined
      }
      resultTitle={state.solved ? 'Alle Paare stimmen' : 'So gehören die Paare zusammen'}
      resultBody={
        <ul className="matching__solution">
          {game.pairs.map(([left, right]) => (
            <li key={left}>
              <strong lang={game.leftLanguage}>{leftLabel(left)}</strong>
              <Icon name="forward" size={18} />
              <span lang={game.rightLanguage}>{rightLabel(right)}</span>
            </li>
          ))}
        </ul>
      }
      next={next}
      footer={footer}
      onResolved={onResolved}
    >
      <div className="matching">
        <fieldset className="matching__column">
          <legend>{leftHeading}</legend>
          <ul>
            {game.left.map((entry) => {
              const partner = pairs[entry.id];
              const right = showCorrect && detail.correct[entry.id];
              return (
                <li
                  key={entry.id}
                  className={right ? 'matching__item matching__item--right' : 'matching__item'}
                >
                  <button
                    type="button"
                    className={
                      selected === entry.id
                        ? 'matching__choice matching__choice--selected'
                        : 'matching__choice'
                    }
                    aria-pressed={selected === entry.id}
                    onClick={() => {
                      setSelected(selected === entry.id ? null : entry.id);
                      setAnnouncement(
                        selected === entry.id ? (
                          'Auswahl aufgehoben.'
                        ) : (
                          <>
                            {inLeft(pick(entry.label))} gewählt. Jetzt in der Spalte {rightHeading}{' '}
                            wählen.
                          </>
                        ),
                      );
                    }}
                  >
                    {/* Begriff und Partner liest auch die Vorleseleiste, je als eigenen Satz */}
                    <span lang={game.leftLanguage} data-vorlesen="">
                      {pick(entry.label)}
                    </span>
                    {partner && (
                      <span className="matching__partner" data-vorlesen="">
                        <Icon name="forward" size={16} />{' '}
                        <span lang={game.rightLanguage}>{rightLabel(partner)}</span>
                        {right && <span className="matching__ok"> stimmt</span>}
                      </span>
                    )}
                  </button>
                  {partner && (
                    <Button
                      variant="quiet"
                      onClick={(event) => {
                        // Der Knopf verschwindet mit dem Paar, der Fokus geht an den Begriff
                        event.currentTarget
                          .closest('li')
                          ?.querySelector<HTMLButtonElement>('.matching__choice')
                          ?.focus();
                        dispatch({ type: 'input', input: { kind: 'unpair', leftId: entry.id } });
                        setAnnouncement(<>Paar mit {inLeft(pick(entry.label))} gelöst.</>);
                      }}
                    >
                      Lösen<span className="visually-hidden"> {pick(entry.label)}</span>
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </fieldset>
        <fieldset className="matching__column">
          <legend>{rightHeading}</legend>
          <ul>
            {game.right.map((entry) => {
              const partner = partnerOf(entry.id);
              return (
                <li key={entry.id} className="matching__item">
                  <button
                    type="button"
                    className={
                      partner ? 'matching__choice matching__choice--paired' : 'matching__choice'
                    }
                    onClick={() => pair(entry.id)}
                    aria-disabled={!selected}
                  >
                    <span lang={game.rightLanguage} data-vorlesen="">
                      {pick(entry.label)}
                    </span>
                    {partner && (
                      <span className="matching__partner" data-vorlesen="">
                        {/* Ohne geschützten Wortabstand las NVDA mit Chrome Begriff und „gehört“ als ein Wort */}
                        <span className="visually-hidden">{'\u00a0'}</span>
                        gehört zu <span lang={game.leftLanguage}>{leftLabel(partner)}</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </fieldset>
      </div>
    </GameShell>
  );
}
