import { groupEvent, type GroupEvent } from '../events/schema.ts';
import type { TaskContext, TaskEventDraft } from './types.ts';
import { uuidv7 } from './uuid.ts';

/**
 * Wann Ereignisse entstehen dürfen. Nur eine Gruppe einer Lerngruppe der
 * Kernzielgruppe mit bestätigter Einwilligung und Freigabe des Ortes
 * erzeugt Ereignisse. Ausprobieren ohne Klasse erzeugt nie eines.
 */
export type RecordingScope =
  | { kind: 'trial' }
  | {
      kind: 'class';
      coreTargetGroup: boolean;
      consentConfirmed: boolean;
      releases: ReadonlyArray<{ questId: string; placeId: string }>;
    };

/**
 * Ob ein Ereignis entstehen darf. Mit Ort gilt die Freigabe dieses Ortes,
 * ohne Ort (E10) genügt eine Freigabe irgendeines Ortes der Quest.
 */
export function mayRecord(scope: RecordingScope, questId: string, placeId?: string): boolean {
  if (scope.kind === 'trial') return false;
  if (!scope.coreTargetGroup || !scope.consentConfirmed) return false;
  return scope.releases.some(
    (release) =>
      release.questId === questId && (placeId === undefined || release.placeId === placeId),
  );
}

export type StationEventDraft =
  | { type: 'E1'; phase: 'started' | 'completed' }
  | { type: 'E2'; status: 'completed' | 'aborted' | 'open' }
  | { type: 'E9'; activeSeconds: number };

export type StationContext = Omit<TaskContext, 'taskId'>;

/** Macht aus einem Entwurf ein vollständiges, geprüftes Ereignis. */
export function createTaskEvent(
  draft: TaskEventDraft,
  context: TaskContext,
  now: Date = new Date(),
): GroupEvent {
  return groupEvent.parse({
    id: uuidv7(now.getTime()),
    occurredAt: now.toISOString(),
    ...context,
    ...draft,
  });
}

export function createStationEvent(
  draft: StationEventDraft,
  context: StationContext,
  now: Date = new Date(),
): GroupEvent {
  return groupEvent.parse({
    id: uuidv7(now.getTime()),
    occurredAt: now.toISOString(),
    ...context,
    ...draft,
  });
}

/** Offline-Phase und Zeitpunkt der Synchronisation (E10), je Quest. */
export function createConnectivityEvent(
  questId: string,
  phase: { offlineFrom: Date; offlineUntil: Date; queuedEvents: number },
  now: Date = new Date(),
): GroupEvent {
  return groupEvent.parse({
    id: uuidv7(now.getTime()),
    occurredAt: now.toISOString(),
    questId,
    type: 'E10',
    offlineFrom: phase.offlineFrom.toISOString(),
    offlineUntil: phase.offlineUntil.toISOString(),
    queuedEvents: phase.queuedEvents,
  });
}
