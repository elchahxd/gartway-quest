import type { Format, Minigame } from '../content/schema.ts';
import type { RolePosition } from '../events/schema.ts';

/** Ergebnis eines Versuchs. Formate ohne richtige Antwort melden immer `correct: true`. */
export interface Evaluation<Detail = unknown> {
  correct: boolean;
  detail: Detail;
}

/**
 * Gemeinsame Schnittstelle aller Formate. Ein Modul ist rein: Es hält keinen
 * Zustand, kennt keine Oberfläche und erzeugt keine Ereignisse. Die Sitzung
 * in `session.ts` übernimmt Versuche, Hilfen, Positionen und Ereignisse.
 */
export interface FormatModule<Game extends Minigame, State, Input, Detail> {
  format: Format;
  /** Höchstzahl der Versuche, danach folgt die Auflösung. */
  maxAttempts: number;
  /** Die Gruppe einigt sich vor der Abgabe gemeinsam (E8). */
  groupDecision: boolean;
  start(game: Game): State;
  input(game: Game, state: State, input: Input): State;
  /** Weg, den eine Eingabe nutzt (E4, E6), etwa `slider` oder `number`. */
  approach(game: Game, input: Input): string | undefined;
  /** Ob der aktuelle Zustand abgegeben werden kann. */
  canSubmit(game: Game, state: State): boolean;
  evaluate(game: Game, state: State): Evaluation<Detail>;
  /**
   * Ob eine Eingabe in die Summe je Position (E7) eingeht. Ohne Angabe zählt
   * jede Eingabe. Stimmen beim Dilemma zählen nicht, damit aus E7 nichts über
   * eine Abstimmung folgt.
   */
  countsAsInput?(game: Game, input: Input): boolean;
  /** Zustand nach der Auflösung, etwa ohne die Stimmen einer Abstimmung. */
  conclude?(game: Game, state: State): State;
}

/** Kennungen, unter denen eine Aufgabe ihre Ereignisse meldet. */
export interface TaskContext {
  questId: string;
  placeId: string;
  stationId: string;
  taskId: string;
}

/** Ereignisentwurf ohne Kennung, Zeitpunkt und Ort. */
export type TaskEventDraft =
  | { type: 'E3'; attempts: number }
  | { type: 'E4'; steps: string[] }
  | { type: 'E5'; level: 'hint' | 'strong_hint' | 'solution_path' }
  | { type: 'E6'; changed: boolean }
  | { type: 'E7'; inputs: Record<RolePosition, number> }
  | { type: 'E8'; used: true };
