import type { z } from 'zod';
import type { puzzleGame } from '../../content/schema.ts';
import type { FormatModule } from '../types.ts';

export type PuzzleGame = z.infer<typeof puzzleGame>;

/** Wege beim Puzzle: Teil und Ziel wählen oder ziehen. Beide sind gleichwertig. */
export const PUZZLE_APPROACHES = ['select', 'drag'] as const;

export interface PuzzleState {
  /** Teilnummer an jedem Platz, von oben links zeilenweise */
  order: number[];
}

export interface PuzzleInput {
  from: number;
  to: number;
  via: (typeof PUZZLE_APPROACHES)[number];
}

export interface PuzzleDetail {
  /** Plätze, an denen das richtige Teil liegt */
  correct: boolean[];
  correctCount: number;
  total: number;
}

/**
 * Puzzle: Teile tauschen, bis das Bild stimmt. Die Startanordnung kommt fest
 * aus dem Inhalt, nie zufällig. Nach einem Fehlversuch erfährt die Gruppe,
 * welche Teile schon richtig liegen.
 */
export const puzzleModule: FormatModule<PuzzleGame, PuzzleState, PuzzleInput, PuzzleDetail> = {
  format: 'puzzle',
  maxAttempts: 3,
  groupDecision: false,
  start: (game) => ({ order: [...game.startOrder] }),
  input: (game, state, input) => {
    const size = game.columns * game.rows;
    const valid = (n: number) => Number.isInteger(n) && n >= 0 && n < size;
    if (!valid(input.from) || !valid(input.to) || input.from === input.to) return state;
    const order = [...state.order];
    [order[input.from], order[input.to]] = [order[input.to]!, order[input.from]!];
    return { order };
  },
  approach: (_game, input) => input.via,
  canSubmit: () => true,
  evaluate: (_game, state) => {
    const correct = state.order.map((piece, place) => piece === place);
    const correctCount = correct.filter(Boolean).length;
    return {
      correct: correctCount === state.order.length,
      detail: { correct, correctCount, total: state.order.length },
    };
  },
};
