import { useCallback, useEffect, useRef, useState } from 'react';
import type { Minigame } from '@gartway-quest/shared/content';
import {
  createStationEvent,
  createTaskEvent,
  mayRecord,
  reduceSession,
  startSession,
  type FormatModule,
  type SessionAction,
  type SessionState,
  type TaskContext,
} from '@gartway-quest/shared/engine';
import type { GroupEvent } from '@gartway-quest/shared/events';
import { useRecording } from './recording.tsx';

export interface SessionOptions {
  /** Item, das die Gruppe mit diesem Minigame gewinnt */
  itemId: string;
  /** Alle Minigames der Station, um ihren Abschluss zu erkennen */
  stationGameIds: readonly string[];
}

/**
 * Bindet ein Formatmodul an React. Die Erlaubnis wird vor dem ersten Ereignis
 * geprüft. Ohne Erlaubnis erzeugt die Sitzung keinen einzigen Entwurf. Mit
 * der Auflösung wird der Abschluss gesichert, zusammen mit den Ereignissen.
 * Ist damit die ganze Station erledigt, kommen E1, E2 und E9 hinzu.
 */
export function useMinigameSession<Game extends Minigame, State, Input, Detail>(
  module: FormatModule<Game, State, Input, Detail>,
  game: Game,
  context: TaskContext,
  options: SessionOptions,
) {
  const recording = useRecording();
  const { scope, record, completed, enterStation, leaveStation, activeSeconds } = recording;
  const allowed = mayRecord(scope, context.questId, context.placeId);
  const [initial] = useState(() => startSession(module, game, { recording: allowed }));
  const current = useRef<SessionState<State, Detail>>(initial);
  const [state, setState] = useState(initial);
  const station = useRef({ completed, options });
  station.current = { completed, options };

  const { questId, placeId, stationId } = context;
  useEffect(() => {
    enterStation({ questId, placeId, stationId });
    return () => leaveStation();
  }, [enterStation, leaveStation, questId, placeId, stationId]);

  const dispatch = useCallback(
    (action: SessionAction<Input>) => {
      const before = current.current;
      const step = reduceSession(module, game, before, action);
      current.current = step.state;
      setState(step.state);
      const now = new Date();
      const events: GroupEvent[] = step.events.map((draft) => createTaskEvent(draft, context, now));
      const resolvedNow = before.phase !== 'resolved' && step.state.phase === 'resolved';
      if (!resolvedNow) {
        if (events.length > 0) record(events);
        return;
      }
      const { completed: done, options: opts } = station.current;
      const stationContext = { questId, placeId, stationId };
      // Nur der erste Abschluss des letzten offenen Minigames schließt die Station ab.
      const stationDone =
        !done.has(game.id) && opts.stationGameIds.every((id) => id === game.id || done.has(id));
      if (stationDone && step.state.recording) {
        events.push(
          createStationEvent({ type: 'E1', phase: 'completed' }, stationContext, now),
          createStationEvent({ type: 'E2', status: 'completed' }, stationContext, now),
          createStationEvent(
            { type: 'E9', activeSeconds: activeSeconds(stationContext) },
            stationContext,
            now,
          ),
        );
      }
      record(events, {
        questId,
        placeId,
        stationId,
        gameId: game.id,
        itemId: opts.itemId,
        solved: step.state.solved,
        completedAt: now.toISOString(),
      });
    },
    [module, game, context, record, activeSeconds, questId, placeId, stationId],
  );

  return [state, dispatch] as const;
}
