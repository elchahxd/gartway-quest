import { HINT_LEVELS, type Minigame } from '../content/schema.ts';
import { ROLE_POSITIONS, type RolePosition } from '../events/schema.ts';
import type { Evaluation, FormatModule, TaskEventDraft } from './types.ts';

/**
 * Sitzung eines Minigames. Sie führt Versuche, Hilfen, Rollenpositionen und
 * Lösungswege für jedes Format gleich und liefert zu jeder Aktion die
 * Ereignisentwürfe E3 bis E8. Ist `recording` falsch, entsteht kein einziger
 * Entwurf (Ausprobieren ohne Klasse, keine Kernzielgruppe, keine Freigabe).
 */
export type SessionPhase = 'playing' | 'retry' | 'resolved';

export interface SessionState<State, Detail> {
  phase: SessionPhase;
  game: State;
  attempts: number;
  evaluation: Evaluation<Detail> | undefined;
  /** Gelöst innerhalb der Versuche. Bei einer Auflösung ohne Treffer falsch. */
  solved: boolean;
  /** Zahl der geöffneten Hilfen, 0 bis 3 */
  hintsShown: number;
  /** Position, die gerade am Gerät ist. Sie steht für kein bestimmtes Kind. */
  position: RolePosition;
  inputs: Record<RolePosition, number>;
  /** Abfolge der genutzten Wege, aufeinanderfolgende Wiederholungen zusammengefasst */
  steps: string[];
  /** Wege und Hilfen seit dem letzten Versuch, für E6 */
  sinceAttempt: { approaches: string[]; hints: number };
  /** Weg, mit dem der letzte Versuch abgegeben wurde */
  lastAttemptApproach: string | undefined;
  decided: boolean;
  recording: boolean;
}

export type SessionAction<Input> =
  | { type: 'input'; input: Input }
  | { type: 'submit' }
  | { type: 'hint' }
  | { type: 'handOver' }
  | { type: 'retry' }
  | { type: 'reveal' };

export interface SessionStep<State, Detail> {
  state: SessionState<State, Detail>;
  events: TaskEventDraft[];
}

const MAX_STEPS = 20;

export function startSession<Game extends Minigame, State, Input, Detail>(
  module: FormatModule<Game, State, Input, Detail>,
  game: Game,
  options: { recording: boolean },
): SessionState<State, Detail> {
  return {
    phase: 'playing',
    game: module.start(game),
    attempts: 0,
    evaluation: undefined,
    solved: false,
    hintsShown: 0,
    position: ROLE_POSITIONS[0],
    inputs: { navigation: 0, protocol: 0, research: 0 },
    steps: [],
    sinceAttempt: { approaches: [], hints: 0 },
    lastAttemptApproach: undefined,
    decided: false,
    recording: options.recording,
  };
}

function countInput<State, Detail>(
  state: SessionState<State, Detail>,
): Record<RolePosition, number> {
  return { ...state.inputs, [state.position]: state.inputs[state.position] + 1 };
}

function closingEvents<State, Detail>(state: SessionState<State, Detail>): TaskEventDraft[] {
  const events: TaskEventDraft[] = [];
  if (state.attempts > 0) events.push({ type: 'E3', attempts: state.attempts });
  if (state.steps.length > 0) events.push({ type: 'E4', steps: [...state.steps] });
  events.push({ type: 'E7', inputs: { ...state.inputs } });
  if (state.decided) events.push({ type: 'E8', used: true });
  return events;
}

export function reduceSession<Game extends Minigame, State, Input, Detail>(
  module: FormatModule<Game, State, Input, Detail>,
  game: Game,
  state: SessionState<State, Detail>,
  action: SessionAction<Input>,
): SessionStep<State, Detail> {
  const step = (
    next: SessionState<State, Detail>,
    events: TaskEventDraft[] = [],
  ): SessionStep<State, Detail> => ({
    state: next,
    events: next.recording ? events : [],
  });
  if (state.phase === 'resolved') return step(state);

  switch (action.type) {
    case 'input': {
      const approach = module.approach(game, action.input);
      const last = state.steps.at(-1);
      const steps =
        approach && approach !== last && state.steps.length < MAX_STEPS
          ? [...state.steps, approach]
          : state.steps;
      const counts = module.countsAsInput?.(game, action.input) ?? true;
      return step({
        ...state,
        phase: 'playing',
        game: module.input(game, state.game, action.input),
        inputs: counts ? countInput(state) : state.inputs,
        steps,
        sinceAttempt: {
          ...state.sinceAttempt,
          approaches: approach
            ? [...state.sinceAttempt.approaches, approach]
            : state.sinceAttempt.approaches,
        },
      });
    }
    case 'hint': {
      if (state.hintsShown >= HINT_LEVELS.length) return step(state);
      const level = HINT_LEVELS[state.hintsShown] ?? 'hint';
      return step(
        {
          ...state,
          hintsShown: state.hintsShown + 1,
          inputs: countInput(state),
          sinceAttempt: { ...state.sinceAttempt, hints: state.sinceAttempt.hints + 1 },
        },
        [{ type: 'E5', level }],
      );
    }
    case 'handOver': {
      const index = ROLE_POSITIONS.indexOf(state.position);
      return step({
        ...state,
        position: ROLE_POSITIONS[(index + 1) % ROLE_POSITIONS.length] ?? 'navigation',
      });
    }
    case 'retry':
      return step(state.phase === 'retry' ? { ...state, phase: 'playing' } : state);
    case 'reveal': {
      if (state.phase !== 'retry') return step(state);
      const resolved = {
        ...state,
        phase: 'resolved' as const,
        solved: false,
        game: module.conclude?.(game, state.game) ?? state.game,
      };
      return step(resolved, closingEvents(resolved));
    }
    case 'submit': {
      if (state.phase !== 'playing' || !module.canSubmit(game, state.game)) return step(state);
      const evaluation = module.evaluate(game, state.game);
      const approach = state.sinceAttempt.approaches.at(-1) ?? state.lastAttemptApproach;
      const events: TaskEventDraft[] = [];
      if (state.attempts > 0) {
        const changed = state.sinceAttempt.hints > 0 || approach !== state.lastAttemptApproach;
        events.push({ type: 'E6', changed });
      }
      const attempts = state.attempts + 1;
      const base = {
        ...state,
        attempts,
        evaluation,
        inputs: countInput(state),
        sinceAttempt: { approaches: [], hints: 0 },
        lastAttemptApproach: approach,
        decided: state.decided || module.groupDecision,
      };
      if (evaluation.correct || attempts >= module.maxAttempts) {
        const resolved = {
          ...base,
          phase: 'resolved' as const,
          solved: evaluation.correct,
          game: module.conclude?.(game, base.game) ?? base.game,
        };
        return step(resolved, [...events, ...closingEvents(resolved)]);
      }
      return step({ ...base, phase: 'retry' }, events);
    }
  }
}
