import type { z } from 'zod';
import type { estimateGame } from '../../content/schema.ts';
import type { FormatModule } from '../types.ts';

export type EstimateGame = z.infer<typeof estimateGame>;

/** Eingabewege der Schätzfrage. Sie sind gleichwertig und erscheinen in E4. */
export const ESTIMATE_APPROACHES = ['slider', 'number'] as const;
export type EstimateApproach = (typeof ESTIMATE_APPROACHES)[number];

export interface EstimateState {
  value: number;
}

export interface EstimateInput {
  value: number;
  via: EstimateApproach;
}

export interface EstimateDetail {
  value: number;
  answer: number;
  /** Abstand zur Lösung, immer positiv */
  distance: number;
  /** In welche Richtung die Lösung liegt, von der Schätzung aus gesehen */
  direction: 'higher' | 'lower' | 'exact';
}

/** Rundet auf das Raster des Reglers und hält den Wert im erlaubten Bereich. */
export function snapEstimate(game: EstimateGame, value: number): number {
  if (!Number.isFinite(value)) return game.start;
  const clamped = Math.min(game.max, Math.max(game.min, value));
  const steps = Math.round((clamped - game.min) / game.step);
  const snapped = game.min + steps * game.step;
  return Number(Math.min(game.max, snapped).toFixed(6));
}

/**
 * Schätzfrage: Die Gruppe stellt mit Regler oder Zahlenfeld einen Wert ein
 * und einigt sich vor der Abgabe. Liegt die Schätzung innerhalb der Toleranz,
 * ist sie gelungen. Nach jedem Fehlversuch erfährt die Gruppe die Richtung,
 * nach drei Versuchen folgt die Auflösung.
 */
export const estimateModule: FormatModule<
  EstimateGame,
  EstimateState,
  EstimateInput,
  EstimateDetail
> = {
  format: 'estimate',
  maxAttempts: 3,
  groupDecision: true,
  start: (game) => ({ value: snapEstimate(game, game.start) }),
  input: (game, _state, input) => ({ value: snapEstimate(game, input.value) }),
  approach: (_game, input) => input.via,
  canSubmit: () => true,
  evaluate: (game, state) => {
    const distance = Math.abs(state.value - game.answer);
    const direction =
      state.value === game.answer ? 'exact' : state.value < game.answer ? 'higher' : 'lower';
    return {
      correct: distance <= game.tolerance,
      detail: {
        value: state.value,
        answer: game.answer,
        distance: Number(distance.toFixed(6)),
        direction,
      },
    };
  },
};
