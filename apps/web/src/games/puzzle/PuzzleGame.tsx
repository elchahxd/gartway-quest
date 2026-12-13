import { useCallback, useEffect, useState } from 'react';
import { puzzleModule, type PuzzleGame as Game } from '@gartway-quest/shared/engine';
import { Icon } from '../../design/Icon.tsx';
import { useText } from '../../content/text.ts';
import { PUZZLE_ART, usePuzzleIds } from '../../graphics/puzzles.tsx';
import { rasterFor } from '../../graphics/slots.ts';
import { useMinigameSession } from '../../play/useMinigameSession.ts';
import { t } from '../common.tsx';
import { GameShell, type GameProps } from '../GameShell.tsx';
import { useDrag } from '../useDrag.ts';

const TEXT = {
  instructions: t(
    'Tippt ein Teil an und dann den Platz, an den es soll. Die beiden Teile tauschen. Ziehen geht auch.',
    'Tippt ein Teil an. Dann tippt den Platz an. Die Teile tauschen.',
  ),
};

/** „oben links“, „unten Mitte“ und so weiter */
export function placeName(index: number, columns: number, rows: number): string {
  const row = Math.floor(index / columns);
  const column = index % columns;
  const rowNames = rows === 2 ? ['oben', 'unten'] : rows === 3 ? ['oben', 'Mitte', 'unten'] : null;
  const columnNames =
    columns === 2 ? ['links', 'rechts'] : columns === 3 ? ['links', 'Mitte', 'rechts'] : null;
  const rowName = rowNames?.[row] ?? `Reihe ${row + 1}`;
  const columnName = columnNames?.[column] ?? `Spalte ${column + 1}`;
  return `${rowName} ${columnName}`;
}

/** Ausschnitt eines Puzzlebilds für ein Teil, als Zeichnung oder aus einer Rastergrafik */
function PieceImage({
  slot,
  piece,
  columns,
  rows,
}: {
  slot: string;
  piece: number;
  columns: number;
  rows: number;
}) {
  const art = PUZZLE_ART[slot];
  const id = usePuzzleIds();
  const raster = rasterFor(slot);
  const width = raster?.width ?? art?.width ?? 600;
  const height = raster?.height ?? art?.height ?? 400;
  const w = width / columns;
  const h = height / rows;
  const x = (piece % columns) * w;
  const y = Math.floor(piece / columns) * h;
  return (
    <svg
      viewBox={`${x} ${y} ${w} ${h}`}
      aria-hidden="true"
      focusable="false"
      className="puzzle__image"
    >
      {raster ? <image href={raster.file} width={width} height={height} /> : art?.draw(id)}
    </svg>
  );
}

/** Format Puzzle: Teile tauschen, mit Tippen, Tastatur oder Ziehen. */
export function PuzzleGame({
  game,
  item,
  context,
  stationGameIds,
  next,
  footer,
  onResolved,
}: GameProps & { game: Game }) {
  const pick = useText();
  const [state, dispatch] = useMinigameSession(puzzleModule, game, context, {
    itemId: item.id,
    stationGameIds,
  });
  const [selected, setSelected] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const solvedIds = usePuzzleIds();
  const pieceText = useCallback((piece: number) => pick(game.pieces[piece]!), [pick, game.pieces]);
  /** Platz und Teil als zwei Sätze für die Vorleseleiste, so gibt es für jeden eine Aufnahme */
  const spokenPiece = (index: number, piece: number, right: boolean | undefined) => {
    const text = pieceText(piece);
    return `Platz ${index + 1}, ${placeName(index, game.columns, game.rows)}. ${text}${
      /[.!?…]$/u.test(text) ? '' : '.'
    }${right ? ' Liegt richtig.' : ''}`;
  };

  const swap = useCallback(
    (from: number, to: number, via: 'select' | 'drag') => {
      const moving = state.game.order[from]!;
      dispatch({ type: 'input', input: { from, to, via } });
      setSelected(null);
      setAnnouncement(
        `Getauscht. Platz ${placeName(to, game.columns, game.rows)} zeigt jetzt: ${pieceText(moving)}.`,
      );
    },
    [dispatch, state.game.order, game.columns, game.rows, pieceText],
  );
  const drag = useDrag(useCallback((from: number, to: number) => swap(from, to, 'drag'), [swap]));
  const detail = state.evaluation?.detail;
  const showCorrect = state.phase === 'retry' && detail;
  useEffect(() => setSelected(null), [state.phase]);

  const choose = (index: number) => {
    if (drag.consumeClick()) return;
    if (selected === null) {
      setSelected(index);
      setAnnouncement(
        `Teil auf Platz ${placeName(index, game.columns, game.rows)} gewählt. Jetzt den Zielplatz wählen.`,
      );
    } else if (selected === index) {
      setSelected(null);
      setAnnouncement('Auswahl aufgehoben.');
    } else {
      swap(selected, index, 'select');
    }
  };

  return (
    <GameShell
      className="minigame--puzzle"
      game={game}
      item={item}
      state={state}
      dispatch={dispatch}
      maxAttempts={puzzleModule.maxAttempts}
      instructions={TEXT.instructions}
      submitLabel="Bild prüfen"
      canSubmit
      announcement={announcement}
      retryMessage={
        detail
          ? detail.correctCount === 0
            ? 'Noch liegt kein Teil an seinem Platz.'
            : detail.correctCount === 1
              ? `1 von ${detail.total} Teilen liegt schon richtig. Es ist mit einem Haken markiert.`
              : `${detail.correctCount} von ${detail.total} Teilen liegen schon richtig. Sie sind mit einem Haken markiert.`
          : undefined
      }
      resultTitle={state.solved ? 'Das Bild ist vollständig' : 'So gehört das Bild zusammen'}
      resultBody={
        <figure className="puzzle__solved">
          <svg
            viewBox={`0 0 ${PUZZLE_ART[game.image.slot]?.width ?? 600} ${PUZZLE_ART[game.image.slot]?.height ?? 400}`}
            role="img"
            aria-label={pick(game.image.alt)}
          >
            {rasterFor(game.image.slot) ? (
              <image href={rasterFor(game.image.slot)!.file} width="100%" height="100%" />
            ) : (
              PUZZLE_ART[game.image.slot]?.draw(solvedIds)
            )}
          </svg>
        </figure>
      }
      next={next}
      footer={footer}
      onResolved={onResolved}
    >
      <ol
        className="puzzle__grid"
        style={{ gridTemplateColumns: `repeat(${game.columns}, minmax(0, 1fr))` }}
        aria-label={`Puzzle mit ${game.columns * game.rows} Teilen`}
      >
        {state.game.order.map((piece, index) => {
          const right = showCorrect && detail.correct[index];
          return (
            <li key={index} className="puzzle__cell">
              <button
                type="button"
                data-drop={index}
                className={[
                  'puzzle__piece',
                  selected === index && 'puzzle__piece--selected',
                  drag.dragging === index && 'puzzle__piece--dragging',
                  drag.over === index && drag.dragging !== index && 'puzzle__piece--over',
                  right && 'puzzle__piece--right',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={selected === index}
                aria-label={`Platz ${index + 1}, ${placeName(index, game.columns, game.rows)}: ${pieceText(piece)}${right ? ', liegt richtig' : ''}`}
                data-vorlesen={spokenPiece(index, piece, right)}
                onClick={() => choose(index)}
                {...drag.handlers(index)}
              >
                <PieceImage
                  slot={game.image.slot}
                  piece={piece}
                  columns={game.columns}
                  rows={game.rows}
                />
                {right && (
                  <span className="puzzle__check" aria-hidden="true">
                    <Icon name="check" size={18} />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </GameShell>
  );
}
