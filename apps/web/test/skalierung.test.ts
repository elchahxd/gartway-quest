/**
 * Skalierungstest: Das rein technische Paket mit 15 Orten und 75 Aufgaben läuft
 * durch denselben Bau der Inhaltspakete, dasselbe Laden für unterwegs und denselben
 * Motor mit den fünf Formatmodulen wie die Beispielinhalte.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ContentPackage, Minigame } from '@gartway-quest/shared/content';
import {
  dilemmaModule,
  estimateModule,
  matchingModule,
  puzzleModule,
  reduceSession,
  startSession,
  timelineModule,
  timelineSolution,
  type FormatModule,
  type SessionAction,
  type TaskEventDraft,
} from '@gartway-quest/shared/engine';
import { writeScalePackage } from './support/scale-package-dir.ts';
import { buildPackages } from '../plugins/content-packages.ts';
import { findMinigame, loadQuestPackage } from '../src/content/packages.ts';
import { downloadPackage, QUEST_BUDGET_BYTES, verifyCached } from '../src/offline/travelPack.ts';

const [built] = buildPackages(writeScalePackage());
if (!built) throw new Error('Das Skalierungspaket wurde nicht gebaut.');
const files = {
  '/pakete/index.json': JSON.stringify({ packages: [built.entry] }),
  [`/${built.entry.file}`]: built.body,
};

const fakeFetch = (async (input: string | URL | Request) => {
  const body = files[String(input)];
  return body === undefined ? new Response('', { status: 404 }) : new Response(body);
}) as typeof fetch;

/** Cache-Speicher im Arbeitsspeicher, wie ihn der Browser für das Laden bereitstellt */
function memoryCaches() {
  const stores = new Map<string, Map<string, string>>();
  return {
    open: async (name: string) => {
      const store = stores.get(name) ?? new Map<string, string>();
      stores.set(name, store);
      return {
        put: async (url: string, response: Response) => {
          store.set(url, await response.text());
        },
        match: async (url: string) => {
          const body = store.get(url);
          return body === undefined ? undefined : new Response(body);
        },
      };
    },
  };
}

function play<G extends Minigame, S, I, D>(
  module: FormatModule<G, S, I, D>,
  game: G,
  actions: SessionAction<I>[],
) {
  let state = startSession(module, game, { recording: true });
  const events: TaskEventDraft[] = [];
  for (const action of actions) {
    const step = reduceSession(module, game, state, action);
    state = step.state;
    events.push(...step.events);
  }
  return { state, events };
}

/** Spielt eine Aufgabe mit der richtigen Lösung im ersten Versuch. */
function solve(game: Minigame) {
  switch (game.format) {
    case 'estimate':
      return play(estimateModule, game, [
        { type: 'input', input: { value: game.answer, via: 'number' } },
        { type: 'submit' },
      ]);
    case 'puzzle': {
      const order = [...game.startOrder];
      const swaps: SessionAction<{ from: number; to: number; via: 'select' }>[] = [];
      for (let place = 0; place < order.length; place += 1) {
        const at = order.indexOf(place);
        if (at === place) continue;
        swaps.push({ type: 'input', input: { from: place, to: at, via: 'select' } });
        [order[place], order[at]] = [order[at]!, order[place]!];
      }
      return play(puzzleModule, game, [...swaps, { type: 'submit' }]);
    }
    case 'timeline':
      return play(timelineModule, game, [
        ...timelineSolution(game).map((cardId, to) => ({
          type: 'input' as const,
          input: { cardId, to, via: 'buttons' as const },
        })),
        { type: 'submit' },
      ]);
    case 'matching':
      return play(matchingModule, game, [
        ...game.pairs.map(([leftId, rightId]) => ({
          type: 'input' as const,
          input: { kind: 'pair' as const, leftId, rightId },
        })),
        { type: 'submit' },
      ]);
    case 'dilemma':
      return play(dilemmaModule, game, [
        { type: 'input', input: { kind: 'vote', optionId: game.options[0]!.id } },
        { type: 'input', input: { kind: 'choose', optionId: game.options[0]!.id } },
        { type: 'submit' },
      ]);
  }
}

describe('Skalierungspaket mit 15 Orten und 75 Aufgaben', () => {
  const original = globalThis.caches;
  beforeEach(() => {
    globalThis.caches = memoryCaches() as unknown as CacheStorage;
  });
  afterEach(() => {
    globalThis.caches = original;
  });

  it('wird gebaut, liegt weit unter dem Budget und lässt sich für unterwegs laden', async () => {
    expect(built.entry.bytes).toBeLessThan(QUEST_BUDGET_BYTES / 10);
    const progress: number[] = [];
    const entry = await downloadPackage('skalierung', (loaded) => progress.push(loaded), fakeFetch);
    expect(entry.sha256).toBe(built.entry.sha256);
    expect(progress.at(-1)).toBe(built.entry.bytes);
    expect(await verifyCached('skalierung')).toEqual(entry);
  });

  it('findet nach dem Laden jede der 75 Aufgaben mit Item und Platz im Ort', async () => {
    const { pkg } = await loadQuestPackage('skalierung', fakeFetch);
    expect(pkg.places).toHaveLength(15);
    let found = 0;
    for (const place of pkg.places) {
      const games = place.stations.flatMap((station) => station.minigames);
      expect(games.map((game) => game.format).sort()).toEqual([
        'dilemma',
        'estimate',
        'matching',
        'puzzle',
        'timeline',
      ]);
      games.forEach((game, index) => {
        const result = findMinigame(pkg as ContentPackage, place.id, game.id);
        expect(result?.item.id).toBe(game.itemId);
        expect(result?.position).toBe(index + 1);
        expect(result?.total).toBe(5);
        found += 1;
      });
    }
    expect(found).toBe(75);
  });

  it('spielt jede der 75 Aufgaben mit dem Motor bis zur Lösung', async () => {
    const { pkg } = await loadQuestPackage('skalierung', fakeFetch);
    const games = pkg.places.flatMap((place) =>
      place.stations.flatMap((station) => station.minigames),
    );
    expect(games).toHaveLength(75);
    for (const game of games) {
      const { state, events } = solve(game);
      expect({ id: game.id, phase: state.phase, solved: state.solved }).toEqual({
        id: game.id,
        phase: 'resolved',
        solved: true,
      });
      expect(events).toContainEqual({ type: 'E3', attempts: 1 });
    }
  });
});
