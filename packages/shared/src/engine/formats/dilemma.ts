import type { z } from 'zod';
import type { dilemmaGame } from '../../content/schema.ts';
import type { FormatModule } from '../types.ts';

export type DilemmaGame = z.infer<typeof dilemmaGame>;

/**
 * Zustand der Abstimmung. Die Stimmen liegen nur im Speicher der offenen
 * Seite. Sie werden nie gespeichert oder gesendet und mit der Auflösung
 * verworfen, übrig bleibt nur die gemeinsame Entscheidung.
 */
export interface DilemmaState {
  votes: Record<string, number>;
  chosen: string | null;
}

export type DilemmaInput =
  | { kind: 'vote'; optionId: string }
  | { kind: 'unvote'; optionId: string }
  | { kind: 'choose'; optionId: string };

export interface DilemmaDetail {
  chosen: string;
}

export const MAX_VOTES = 40;

/** Möglichkeiten mit den meisten Stimmen, bei Gleichstand mehrere */
export function leadingOptions(state: DilemmaState): string[] {
  const top = Math.max(0, ...Object.values(state.votes));
  if (top === 0) return [];
  return Object.entries(state.votes)
    .filter(([, count]) => count === top)
    .map(([id]) => id);
}

/**
 * Dilemma-Entscheidung ohne richtige Antwort. Die Gruppe stimmt am Gerät ab
 * und entscheidet sich dann gemeinsam. Jede Wahl gilt als gelöst, die
 * Auflösung zeigt Folgen und Sichtweisen jeder Möglichkeit. Stimmen zählen
 * nicht in E7, gespeichert wird nur E8.
 */
export const dilemmaModule: FormatModule<DilemmaGame, DilemmaState, DilemmaInput, DilemmaDetail> = {
  format: 'dilemma',
  maxAttempts: 1,
  groupDecision: true,
  start: () => ({ votes: {}, chosen: null }),
  input: (game, state, input) => {
    if (!game.options.some((option) => option.id === input.optionId)) return state;
    if (input.kind === 'choose') return { ...state, chosen: input.optionId };
    const current = state.votes[input.optionId] ?? 0;
    const total = Object.values(state.votes).reduce((sum, count) => sum + count, 0);
    if (input.kind === 'vote' && total >= MAX_VOTES) return state;
    const next = input.kind === 'vote' ? current + 1 : Math.max(0, current - 1);
    return { ...state, votes: { ...state.votes, [input.optionId]: next } };
  },
  approach: () => undefined,
  countsAsInput: (_game, input) => input.kind === 'choose',
  canSubmit: (_game, state) => state.chosen !== null,
  evaluate: (_game, state) => ({ correct: true, detail: { chosen: state.chosen ?? '' } }),
  conclude: (_game, state) => ({ votes: {}, chosen: state.chosen }),
};
