import { createContext, useContext, type ReactNode } from 'react';
import type { RecordingScope, StationContext } from '@gartway-quest/shared/engine';
import type { GroupEvent } from '@gartway-quest/shared/events';

/** Abschluss eines Minigames auf Ebene der Gruppe. */
export interface Completion {
  questId: string;
  placeId: string;
  stationId: string;
  gameId: string;
  itemId: string;
  solved: boolean;
  completedAt: string;
}

/**
 * Wohin Fortschritt und Ereignisse gehen. Ohne beigetretene Gruppe gilt
 * „Ausprobieren ohne Klasse“: Es entsteht kein Ereignis, keine Warteschlange
 * und kein gespeicherter Fortschritt.
 */
export interface Recording {
  scope: RecordingScope;
  /** Abgeschlossene Minigames der Gruppe, als Kennungen */
  completed: ReadonlySet<string>;
  /** Sichert Ereignisse und, falls vorhanden, einen Abschluss gemeinsam. */
  record: (events: GroupEvent[], completion?: Completion) => void;
  /** Eine Aufgabe dieser Station ist offen. Beim ersten Mal entsteht E1. */
  enterStation: (context: StationContext) => void;
  leaveStation: () => void;
  /** Aktive Zeit an einer Station in Sekunden für E9 */
  activeSeconds: (context: StationContext) => number;
}

const NONE = new Set<string>();

const TRIAL: Recording = {
  scope: { kind: 'trial' },
  completed: NONE,
  record: () => undefined,
  enterStation: () => undefined,
  leaveStation: () => undefined,
  activeSeconds: () => 0,
};

const RecordingContext = createContext<Recording>(TRIAL);

export function RecordingProvider({ value, children }: { value: Recording; children: ReactNode }) {
  return <RecordingContext.Provider value={value}>{children}</RecordingContext.Provider>;
}

/** Ausprobieren ohne Klasse, auch innerhalb einer Gruppe, etwa im Schnellweg. */
export function TrialRecording({ children }: { children: ReactNode }) {
  return <RecordingContext.Provider value={TRIAL}>{children}</RecordingContext.Provider>;
}

export function useRecording(): Recording {
  return useContext(RecordingContext);
}
