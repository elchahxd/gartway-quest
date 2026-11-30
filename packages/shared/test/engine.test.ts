import { describe, expect, it } from 'vitest';
import { estimateGame, place } from '../src/content/schema.ts';
import {
  createConnectivityEvent,
  createStationEvent,
  createTaskEvent,
  estimateModule,
  mayRecord,
  reduceSession,
  snapEstimate,
  startSession,
  uuidv7,
  type EstimateGame,
  type EstimateInput,
  type SessionAction,
  type TaskEventDraft,
} from '../src/engine/index.ts';
import { groupEvent } from '../src/events/schema.ts';
import basteiJson from '../../../content/was-ist-saechsisch/places/bastei.json' with { type: 'json' };

const bastei = place.parse(basteiJson);
const game: EstimateGame = estimateGame.parse(
  bastei.stations.flatMap((s) => s.minigames).find((g) => g.id === 'bastei-schaetzfrage'),
);
const context = {
  questId: 'was-ist-saechsisch',
  placeId: 'bastei',
  stationId: 'bastei-aussicht',
  taskId: game.id,
};

function play(actions: SessionAction<EstimateInput>[], recording = true) {
  let state = startSession(estimateModule, game, { recording });
  const events: TaskEventDraft[] = [];
  for (const action of actions) {
    const step = reduceSession(estimateModule, game, state, action);
    state = step.state;
    events.push(...step.events);
  }
  return { state, events };
}

const slide = (value: number): SessionAction<EstimateInput> => ({
  type: 'input',
  input: { value, via: 'slider' },
});
const type = (value: number): SessionAction<EstimateInput> => ({
  type: 'input',
  input: { value, via: 'number' },
});

describe('Format Schätzfrage', () => {
  it('rastet Eingaben auf den Regler ein und hält sie im Bereich', () => {
    expect(snapEstimate(game, 193.6)).toBe(194);
    expect(snapEstimate(game, -20)).toBe(game.min);
    expect(snapEstimate(game, 9999)).toBe(game.max);
    expect(snapEstimate(game, Number.NaN)).toBe(game.start);
  });

  it('wertet innerhalb der Toleranz als gelungen und nennt Abstand und Richtung', () => {
    const near = estimateModule.evaluate(game, { value: game.answer - game.tolerance });
    expect(near).toEqual({
      correct: true,
      detail: { value: 174, answer: 194, distance: 20, direction: 'higher' },
    });
    const far = estimateModule.evaluate(game, { value: 300 });
    expect(far.correct).toBe(false);
    expect(far.detail).toMatchObject({ distance: 106, direction: 'lower' });
    expect(estimateModule.evaluate(game, { value: 194 }).detail.direction).toBe('exact');
  });
});

describe('Sitzung eines Minigames', () => {
  it('löst beim ersten Treffer auf und meldet Versuche, Wege, Positionen und Gruppenentscheidung', () => {
    const { state, events } = play([slide(150), type(190), { type: 'submit' }]);
    expect(state.phase).toBe('resolved');
    expect(state.solved).toBe(true);
    expect(events).toEqual([
      { type: 'E3', attempts: 1 },
      { type: 'E4', steps: ['slider', 'number'] },
      { type: 'E7', inputs: { navigation: 3, protocol: 0, research: 0 } },
      { type: 'E8', used: true },
    ]);
  });

  it('gibt nach einem Fehlversuch die Richtung und zählt einen Wechsel des Vorgehens', () => {
    const { state, events } = play([
      slide(320),
      { type: 'submit' },
      { type: 'hint' },
      { type: 'retry' },
      slide(200),
      { type: 'submit' },
    ]);
    expect(state.solved).toBe(true);
    expect(state.attempts).toBe(2);
    expect(events).toContainEqual({ type: 'E5', level: 'hint' });
    expect(events).toContainEqual({ type: 'E6', changed: true });
    expect(events).toContainEqual({ type: 'E3', attempts: 2 });
  });

  it('meldet keinen Wechsel, wenn die Gruppe nach dem Fehlversuch denselben Weg nutzt', () => {
    const { events } = play([slide(320), { type: 'submit' }, slide(250), { type: 'submit' }]);
    expect(events).toContainEqual({ type: 'E6', changed: false });
  });

  it('löst nach drei Fehlversuchen freundlich auf, ohne Strafe', () => {
    const { state, events } = play([
      slide(10),
      { type: 'submit' },
      slide(20),
      { type: 'submit' },
      slide(30),
      { type: 'submit' },
    ]);
    expect(state.phase).toBe('resolved');
    expect(state.solved).toBe(false);
    expect(events.filter((e) => e.type === 'E3')).toEqual([{ type: 'E3', attempts: 3 }]);
  });

  it('kann nach einem Fehlversuch direkt die Auflösung zeigen', () => {
    const { state, events } = play([slide(10), { type: 'submit' }, { type: 'reveal' }]);
    expect(state.phase).toBe('resolved');
    expect(events.at(-1)).toEqual({ type: 'E8', used: true });
  });

  it('gibt die Hilfen in drei Stufen und danach keine weitere', () => {
    const { state, events } = play([
      { type: 'hint' },
      { type: 'hint' },
      { type: 'hint' },
      { type: 'hint' },
    ]);
    expect(state.hintsShown).toBe(3);
    expect(events).toEqual([
      { type: 'E5', level: 'hint' },
      { type: 'E5', level: 'strong_hint' },
      { type: 'E5', level: 'solution_path' },
    ]);
  });

  it('zählt Eingaben nur als Summe je unbenannter Position', () => {
    const { events } = play([
      slide(120),
      { type: 'handOver' },
      slide(150),
      { type: 'hint' },
      { type: 'handOver' },
      slide(190),
      { type: 'submit' },
    ]);
    expect(events).toContainEqual({
      type: 'E7',
      inputs: { navigation: 1, protocol: 2, research: 2 },
    });
  });

  it('ignoriert Aktionen nach der Auflösung', () => {
    const { state, events } = play([
      slide(194),
      { type: 'submit' },
      { type: 'hint' },
      slide(20),
      { type: 'submit' },
    ]);
    expect(state.game.value).toBe(194);
    expect(events.filter((e) => e.type === 'E5')).toEqual([]);
  });

  it('erzeugt ohne Erlaubnis kein einziges Ereignis', () => {
    const { state, events } = play(
      [slide(320), { type: 'submit' }, { type: 'hint' }, slide(194), { type: 'submit' }],
      false,
    );
    expect(state.solved).toBe(true);
    expect(events).toEqual([]);
  });
});

describe('Erlaubnis und Ereignisse', () => {
  it('erlaubt Ereignisse nur mit Kernzielgruppe, Einwilligung und Freigabe des Ortes', () => {
    const scope = {
      kind: 'class',
      coreTargetGroup: true,
      consentConfirmed: true,
      releases: [{ questId: 'was-ist-saechsisch', placeId: 'bastei' }],
    } as const;
    const quest = 'was-ist-saechsisch';
    expect(mayRecord(scope, quest, 'bastei')).toBe(true);
    expect(mayRecord(scope, quest)).toBe(true);
    expect(mayRecord(scope, quest, 'freiberg')).toBe(false);
    expect(mayRecord(scope, 'andere-quest')).toBe(false);
    expect(mayRecord({ ...scope, coreTargetGroup: false }, quest, 'bastei')).toBe(false);
    expect(mayRecord({ ...scope, consentConfirmed: false }, quest, 'bastei')).toBe(false);
    expect(mayRecord({ kind: 'trial' }, quest, 'bastei')).toBe(false);
  });

  it('macht aus Entwürfen gültige Ereignisse mit UUIDv7', () => {
    const now = new Date('2026-11-27T10:00:00.000Z');
    const task = createTaskEvent({ type: 'E5', level: 'hint' }, context, now);
    const { taskId: _task, ...station } = context;
    const timing = createStationEvent({ type: 'E1', phase: 'started' }, station, now);
    const connectivity = createConnectivityEvent(
      context.questId,
      { offlineFrom: new Date('2026-11-27T09:00:00Z'), offlineUntil: now, queuedEvents: 7 },
      now,
    );
    for (const event of [task, timing, connectivity]) {
      expect(groupEvent.safeParse(event).success).toBe(true);
    }
    expect(task.occurredAt).toBe('2026-11-27T10:00:00.000Z');
    expect(task.id.slice(0, 13)).toBe(uuidv7(now.getTime()).slice(0, 13));
  });

  it('erzeugt sortierbare UUIDv7 mit Version und Variante', () => {
    const first = uuidv7(1_000, new Uint8Array(10).fill(255));
    const second = uuidv7(2_000, new Uint8Array(10));
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(first < second).toBe(true);
  });
});
