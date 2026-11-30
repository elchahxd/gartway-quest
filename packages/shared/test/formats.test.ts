import { describe, expect, it } from 'vitest';
import {
  dilemmaGame,
  matchingGame,
  place,
  puzzleGame,
  timelineGame,
  type Minigame,
} from '../src/content/schema.ts';
import {
  createTaskEvent,
  dilemmaModule,
  leadingOptions,
  matchingModule,
  puzzleModule,
  reduceSession,
  startSession,
  timelineModule,
  timelineSolution,
  type FormatModule,
  type SessionAction,
  type TaskEventDraft,
} from '../src/engine/index.ts';
import { groupEvent } from '../src/events/schema.ts';
import basteiJson from '../../../content/was-ist-saechsisch/places/bastei.json' with { type: 'json' };
import bautzenJson from '../../../content/was-ist-saechsisch/places/bautzen.json' with { type: 'json' };

const games: Minigame[] = [place.parse(basteiJson), place.parse(bautzenJson)].flatMap((p) =>
  p.stations.flatMap((s) => s.minigames),
);
const find = (id: string) => games.find((g) => g.id === id)!;
const puzzle = puzzleGame.parse(find('bastei-puzzle'));
const timeline = timelineGame.parse(find('bastei-zeitstrahl'));
const matching = matchingGame.parse(find('bastei-zuordnen'));
const dilemma = dilemmaGame.parse(find('bastei-dilemma'));

function play<G extends Minigame, S, I, D>(
  module: FormatModule<G, S, I, D>,
  game: G,
  actions: SessionAction<I>[],
  recording = true,
) {
  let state = startSession(module, game, { recording });
  const events: TaskEventDraft[] = [];
  for (const action of actions) {
    const step = reduceSession(module, game, state, action);
    state = step.state;
    events.push(...step.events);
  }
  return { state, events };
}

/** Tauschfolge, die eine Anordnung Schritt für Schritt löst */
function solvingSwaps(order: number[]) {
  const current = [...order];
  const swaps: Array<{ from: number; to: number }> = [];
  for (let place = 0; place < current.length; place += 1) {
    const at = current.indexOf(place);
    if (at !== place) {
      swaps.push({ from: place, to: at });
      [current[place], current[at]] = [current[at]!, current[place]!];
    }
  }
  return swaps;
}

const context = { questId: 'was-ist-saechsisch', placeId: 'bastei', stationId: 's', taskId: 't' };
const valid = (events: TaskEventDraft[]) =>
  events.forEach((draft) =>
    expect(groupEvent.safeParse(createTaskEvent(draft, context)).success).toBe(true),
  );

describe('Puzzle', () => {
  it('startet mit der festen Anordnung aus dem Inhalt und tauscht Teile', () => {
    const start = puzzleModule.start(puzzle);
    expect(start.order).toEqual(puzzle.startOrder);
    const swapped = puzzleModule.input(puzzle, start, { from: 0, to: 1, via: 'select' });
    expect(swapped.order[0]).toBe(start.order[1]);
    expect(swapped.order[1]).toBe(start.order[0]);
    expect(puzzleModule.input(puzzle, start, { from: 0, to: 99, via: 'drag' })).toBe(start);
  });

  it('meldet nach einem Fehlversuch, welche Teile richtig liegen', () => {
    const { state, events } = play(puzzleModule, puzzle, [{ type: 'submit' }]);
    expect(state.phase).toBe('retry');
    const detail = state.evaluation!.detail;
    expect(detail.correct).toHaveLength(6);
    expect(detail.correctCount).toBe(puzzle.startOrder.filter((piece, i) => piece === i).length);
    expect(events).toEqual([]);
  });

  it('gelöst mit Wechsel des Weges: E3, E4 mit beiden Wegen, E6 und E7, kein E8', () => {
    const swaps = solvingSwaps(puzzle.startOrder);
    const actions: SessionAction<{ from: number; to: number; via: 'select' | 'drag' }>[] = [
      { type: 'input', input: { ...swaps[0]!, via: 'select' } },
      { type: 'submit' },
      { type: 'retry' },
      ...swaps
        .slice(1)
        .map((swap) => ({ type: 'input' as const, input: { ...swap, via: 'drag' as const } })),
      { type: 'submit' },
    ];
    const { state, events } = play(puzzleModule, puzzle, actions);
    expect(state.solved).toBe(true);
    expect(events.map((e) => e.type)).toEqual(['E6', 'E3', 'E4', 'E7']);
    expect(events.find((e) => e.type === 'E4')).toMatchObject({ steps: ['select', 'drag'] });
    expect(events.find((e) => e.type === 'E6')).toMatchObject({ changed: true });
    valid(events);
  });
});

describe('Zeitstrahl', () => {
  it('verschiebt Karten und bewertet die Reihenfolge nach Jahr', () => {
    const solution = timelineSolution(timeline);
    let state = timelineModule.start(timeline);
    expect(timelineModule.evaluate(timeline, state).correct).toBe(false);
    for (const [index, id] of solution.entries()) {
      state = timelineModule.input(timeline, state, { cardId: id, to: index, via: 'buttons' });
    }
    expect(state.order).toEqual(solution);
    expect(timelineModule.evaluate(timeline, state)).toMatchObject({ correct: true });
  });

  it('nach drei Fehlversuchen folgt die Auflösung, das Item gibt es trotzdem', () => {
    const { state, events } = play(timelineModule, timeline, [
      { type: 'submit' },
      { type: 'retry' },
      { type: 'submit' },
      { type: 'retry' },
      { type: 'submit' },
    ]);
    expect(state.phase).toBe('resolved');
    expect(state.solved).toBe(false);
    expect(events.filter((e) => e.type === 'E6')).toHaveLength(2);
    expect(events.find((e) => e.type === 'E3')).toMatchObject({ attempts: 3 });
    valid(events);
  });
});

describe('Zuordnen', () => {
  it('erst links, dann rechts, ein Element rechts gehört zu höchstens einem Paar', () => {
    const [a, b] = matching.left;
    const [x] = matching.right;
    let state = matchingModule.start(matching);
    state = matchingModule.input(matching, state, { kind: 'pair', leftId: a!.id, rightId: x!.id });
    state = matchingModule.input(matching, state, { kind: 'pair', leftId: b!.id, rightId: x!.id });
    expect(state.pairs).toEqual({ [b!.id]: x!.id });
    expect(matchingModule.canSubmit(matching, state)).toBe(false);
  });

  it('löst mit allen richtigen Paaren und meldet richtige Paare einzeln', () => {
    const wrong = Object.fromEntries(
      matching.pairs.map(([l], i, all) => [l, all[(i + 1) % all.length]![1]]),
    );
    const right = Object.fromEntries(matching.pairs);
    expect(matchingModule.evaluate(matching, { pairs: wrong })).toMatchObject({ correct: false });
    const result = matchingModule.evaluate(matching, { pairs: right });
    expect(result.correct).toBe(true);
    expect(Object.values(result.detail.correct).every(Boolean)).toBe(true);
  });
});

describe('Dilemma', () => {
  const [first, second] = dilemma.options;

  it('hat keine richtige Antwort: jede gemeinsame Wahl gilt als gelöst, mit E8', () => {
    const { state, events } = play(dilemmaModule, dilemma, [
      { type: 'input', input: { kind: 'vote', optionId: first!.id } },
      { type: 'input', input: { kind: 'vote', optionId: second!.id } },
      { type: 'input', input: { kind: 'vote', optionId: second!.id } },
      { type: 'input', input: { kind: 'choose', optionId: first!.id } },
      { type: 'submit' },
    ]);
    expect(state.solved).toBe(true);
    expect(events.map((e) => e.type)).toEqual(['E3', 'E7', 'E8']);
    valid(events);
  });

  it('Stimmen zählen nicht in E7 und sind nach der Auflösung verworfen', () => {
    const { state, events } = play(dilemmaModule, dilemma, [
      ...Array.from({ length: 7 }, () => ({
        type: 'input' as const,
        input: { kind: 'vote' as const, optionId: second!.id },
      })),
      { type: 'input', input: { kind: 'choose', optionId: second!.id } },
      { type: 'submit' },
    ]);
    const e7 = events.find((e) => e.type === 'E7');
    expect(e7).toMatchObject({ inputs: { navigation: 2, protocol: 0, research: 0 } });
    expect(state.game).toEqual({ votes: {}, chosen: second!.id });
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain(second!.id);
    expect(serialized).not.toContain('vote');
  });

  it('nennt bei Gleichstand alle führenden Möglichkeiten', () => {
    expect(leadingOptions({ votes: { a: 2, b: 2, c: 1 }, chosen: null }).sort()).toEqual([
      'a',
      'b',
    ]);
    expect(leadingOptions({ votes: {}, chosen: null })).toEqual([]);
  });

  it('erzeugt ohne Erlaubnis keinen einzigen Entwurf', () => {
    const { events } = play(
      dilemmaModule,
      dilemma,
      [
        { type: 'input', input: { kind: 'vote', optionId: first!.id } },
        { type: 'input', input: { kind: 'choose', optionId: first!.id } },
        { type: 'submit' },
      ],
      false,
    );
    expect(events).toEqual([]);
  });
});
