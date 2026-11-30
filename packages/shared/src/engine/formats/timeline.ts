import type { z } from 'zod';
import type { timelineGame } from '../../content/schema.ts';
import type { FormatModule } from '../types.ts';

export type TimelineGame = z.infer<typeof timelineGame>;

/** Wege beim Zeitstrahl: Knöpfe „nach oben“ und „nach unten“ oder ziehen. */
export const TIMELINE_APPROACHES = ['buttons', 'drag'] as const;

export interface TimelineState {
  order: string[];
}

export interface TimelineInput {
  cardId: string;
  /** Neuer Platz der Karte, 0 ist der früheste */
  to: number;
  via: (typeof TIMELINE_APPROACHES)[number];
}

export interface TimelineDetail {
  correct: boolean[];
  correctCount: number;
  total: number;
  /** Richtige Reihenfolge der Kartenkennungen */
  solution: string[];
}

export function timelineSolution(game: TimelineGame): string[] {
  return [...game.cards].sort((a, b) => a.year - b.year).map((card) => card.id);
}

/** Zeitstrahl: Karten in die richtige zeitliche Reihenfolge bringen. */
export const timelineModule: FormatModule<
  TimelineGame,
  TimelineState,
  TimelineInput,
  TimelineDetail
> = {
  format: 'timeline',
  maxAttempts: 3,
  groupDecision: false,
  start: (game) => ({ order: [...game.startOrder] }),
  input: (_game, state, input) => {
    const from = state.order.indexOf(input.cardId);
    if (from < 0) return state;
    const to = Math.max(0, Math.min(state.order.length - 1, Math.trunc(input.to)));
    if (from === to) return state;
    const order = [...state.order];
    order.splice(from, 1);
    order.splice(to, 0, input.cardId);
    return { order };
  },
  approach: (_game, input) => input.via,
  canSubmit: () => true,
  evaluate: (game, state) => {
    const solution = timelineSolution(game);
    const correct = state.order.map((id, index) => solution[index] === id);
    const correctCount = correct.filter(Boolean).length;
    return {
      correct: correctCount === solution.length,
      detail: { correct, correctCount, total: solution.length, solution },
    };
  },
};
