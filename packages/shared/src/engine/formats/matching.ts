import type { z } from 'zod';
import type { matchingGame } from '../../content/schema.ts';
import type { FormatModule } from '../types.ts';

export type MatchingGame = z.infer<typeof matchingGame>;

export const MATCHING_APPROACHES = ['select'] as const;

export interface MatchingState {
  /** Gebildete Paare: links nach rechts */
  pairs: Record<string, string>;
}

export type MatchingInput =
  { kind: 'pair'; leftId: string; rightId: string } | { kind: 'unpair'; leftId: string };

export interface MatchingDetail {
  /** Je linkem Element, ob sein Paar stimmt */
  correct: Record<string, boolean>;
  correctCount: number;
  total: number;
}

/**
 * Zuordnen: erst links wählen, dann rechts. Ein Element rechts gehört zu
 * höchstens einem Paar. Abgeben lässt sich, wenn jedes Element links ein
 * Paar hat.
 */
export const matchingModule: FormatModule<
  MatchingGame,
  MatchingState,
  MatchingInput,
  MatchingDetail
> = {
  format: 'matching',
  maxAttempts: 3,
  groupDecision: false,
  start: () => ({ pairs: {} }),
  input: (game, state, input) => {
    const pairs = { ...state.pairs };
    if (input.kind === 'unpair') {
      delete pairs[input.leftId];
      return { pairs };
    }
    const knownLeft = game.left.some((entry) => entry.id === input.leftId);
    const knownRight = game.right.some((entry) => entry.id === input.rightId);
    if (!knownLeft || !knownRight) return state;
    for (const [left, right] of Object.entries(pairs)) {
      if (right === input.rightId) delete pairs[left];
    }
    pairs[input.leftId] = input.rightId;
    return { pairs };
  },
  approach: () => 'select',
  canSubmit: (game, state) => game.left.every((entry) => Boolean(state.pairs[entry.id])),
  evaluate: (game, state) => {
    const solution = new Map(game.pairs);
    const correct = Object.fromEntries(
      game.left.map((entry) => [entry.id, state.pairs[entry.id] === solution.get(entry.id)]),
    );
    const correctCount = Object.values(correct).filter(Boolean).length;
    return {
      correct: correctCount === game.left.length,
      detail: { correct, correctCount, total: game.left.length },
    };
  },
};
