import { z } from 'zod';
import { COMPETENCE_LEVELS, type ContentPackage } from '../content/schema.ts';
import { EVENT_TYPES, ROLE_POSITIONS, type EventType } from '../events/schema.ts';

/**
 * Dashboard der Lehrkraft. Aus den Ereignissen einer Gruppe entstehen nur
 * beobachtbare Sätze, jeder mit den Ereignisarten, aus denen er stammt. Es
 * gibt keine Noten, keine Punkte, keine Gesamtprozente und keine Rangfolge.
 * Fehlt eine Beobachtung, steht das ausdrücklich da.
 */
export const NO_OBSERVATION = 'Dazu liegt keine Beobachtung vor.';

export const DASHBOARD_NOTICE =
  'Das Dashboard zeigt, was die Gruppe getan hat. Es bewertet nicht und schlägt keine Stufe vor. Die Einordnung trifft die Lehrkraft.';

export interface StoredEvent {
  type: EventType;
  placeId: string | null;
  stationId: string | null;
  taskId: string | null;
  payload: Record<string, unknown>;
  occurredAt: string;
}

export const statement = z.strictObject({
  text: z.string(),
  eventTypes: z.array(z.enum(EVENT_TYPES)),
});
export type Statement = z.infer<typeof statement>;

export const INDICATORS = ['teamwork', 'problem_solving', 'participation'] as const;
export const INDICATOR_NAMES: Record<(typeof INDICATORS)[number], string> = {
  teamwork: 'Teamleistung',
  problem_solving: 'Problemlösung',
  participation: 'Beteiligung',
};

/**
 * Aus welchen Ereignisarten jeder Bereich schöpft. Teamleistung aus Beginn und
 * Abschluss der Stationen, Problemlösung aus Versuchen, Lösungswegen, Hilfen
 * und Wechseln des Vorgehens, Beteiligung aus den Eingaben je Position und den
 * Gruppenentscheidungen.
 */
export const INDICATOR_EVENT_TYPES = {
  teamwork: ['E1', 'E2'],
  problem_solving: ['E3', 'E4', 'E5', 'E6'],
  participation: ['E7', 'E8'],
} as const satisfies Record<(typeof INDICATORS)[number], readonly EventType[]>;

/**
 * Bearbeitungszeit (E9) und Offline-Phasen (E10) gehören zu keinem der drei
 * Bereiche. Die Gruppenansicht nennt sie getrennt als Hinweis zum Kontext.
 */
export const CONTEXT_EVENT_TYPES = ['E9', 'E10'] as const satisfies readonly EventType[];

export const CONTEXT_NOTICE =
  'Diese Angaben beschreiben die Umstände der Arbeit. Sie sind keine Beobachtung zu Teamleistung, Problemlösung oder Beteiligung.';

export const indicator = z.strictObject({
  id: z.enum(INDICATORS),
  title: z.string(),
  statements: z.array(statement),
});
export type Indicator = z.infer<typeof indicator>;

export const taskObservation = z.strictObject({
  taskId: z.string(),
  placeName: z.string(),
  title: z.string(),
  goalLevel: z.enum(COMPETENCE_LEVELS),
  goal: z.string(),
  observation: statement,
});
export type TaskObservation = z.infer<typeof taskObservation>;

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

function byTask(events: readonly StoredEvent[], type: EventType) {
  const map = new Map<string, StoredEvent[]>();
  for (const event of events) {
    if (event.type !== type || !event.taskId) continue;
    map.set(event.taskId, [...(map.get(event.taskId) ?? []), event]);
  }
  return map;
}

function teamwork(events: readonly StoredEvent[]): Statement[] {
  const result: Statement[] = [];
  const started = new Set(
    events.filter((e) => e.type === 'E1' && e.payload.phase === 'started').map((e) => e.stationId),
  ).size;
  const completed = new Set(
    events
      .filter((e) => e.type === 'E2' && e.payload.status === 'completed')
      .map((e) => e.stationId),
  ).size;
  if (started > 0 || completed > 0) {
    result.push({
      text: `Die Gruppe hat ${plural(started, 'Station', 'Stationen')} begonnen und ${completed} abgeschlossen.`,
      eventTypes: ['E1', 'E2'],
    });
  }
  return result;
}

function problemSolving(events: readonly StoredEvent[]): Statement[] {
  const result: Statement[] = [];
  const attempts = [...byTask(events, 'E3').values()].map((list) =>
    Number(list.at(-1)!.payload.attempts),
  );
  if (attempts.length > 0) {
    const first = attempts.filter((value) => value === 1).length;
    result.push({
      text: `Die Gruppe hat ${plural(attempts.length, 'Aufgabe', 'Aufgaben')} abgeschlossen, davon ${first} im ersten Versuch und ${attempts.length - first} nach mehreren Versuchen.`,
      eventTypes: ['E3'],
    });
  }
  const hints = events.filter((event) => event.type === 'E5');
  if (attempts.length > 0 || hints.length > 0) {
    const count = (level: string) => hints.filter((event) => event.payload.level === level).length;
    const kinds = [
      [count('hint'), 'Hinweis', 'Hinweise'],
      [count('strong_hint'), 'starken Hinweis', 'starke Hinweise'],
      [count('solution_path'), 'Lösungsweg', 'Lösungswege'],
    ] as const;
    const listed = kinds
      .filter(([value]) => value > 0)
      .map(([value, one, many]) => plural(value, one, many))
      .join(', ');
    result.push({
      text:
        hints.length === 0
          ? 'Die Gruppe hat keine Hilfe geöffnet.'
          : `Die Gruppe hat ${plural(hints.length, 'Hilfe', 'Hilfen')} geöffnet: ${listed}.`,
      eventTypes: ['E5'],
    });
  }
  const changes = events.filter((event) => event.type === 'E6');
  if (changes.length > 0) {
    const changed = changes.filter((event) => event.payload.changed === true).length;
    result.push({
      text: `Nach ${plural(changes.length, 'Fehlversuch', 'Fehlversuchen')} hat die Gruppe ${changed}-mal ihr Vorgehen gewechselt.`,
      eventTypes: ['E6'],
    });
  }
  const ways = [...byTask(events, 'E4').values()].filter(
    (list) => ((list.at(-1)!.payload.steps as string[] | undefined) ?? []).length > 1,
  ).length;
  if (ways > 0) {
    result.push({
      text: `Bei ${plural(ways, 'Aufgabe', 'Aufgaben')} hat die Gruppe mehr als einen Lösungsweg genutzt.`,
      eventTypes: ['E4'],
    });
  }
  return result;
}

function participation(events: readonly StoredEvent[]): Statement[] {
  const result: Statement[] = [];
  const inputs = events.filter((event) => event.type === 'E7');
  if (inputs.length > 0) {
    const sums = Object.fromEntries(ROLE_POSITIONS.map((position) => [position, 0])) as Record<
      (typeof ROLE_POSITIONS)[number],
      number
    >;
    for (const event of inputs) {
      const values = (event.payload.inputs ?? {}) as Record<string, number>;
      for (const position of ROLE_POSITIONS) sums[position] += Number(values[position] ?? 0);
    }
    const active = ROLE_POSITIONS.filter((position) => sums[position] > 0).length;
    const from = ['keiner', 'einer', 'zwei', 'allen drei'][active]!;
    result.push({
      text: `Eingaben kamen von ${from}${active < 3 ? ' der drei' : ''} Positionen am Gerät: Navigation ${sums.navigation}, Protokoll ${sums.protocol}, Recherche ${sums.research}.`,
      eventTypes: ['E7'],
    });
  }
  const decisions = byTask(events, 'E8').size;
  if (decisions > 0) {
    result.push({
      text: `Die Gruppe hat bei ${plural(decisions, 'Aufgabe', 'Aufgaben')} gemeinsam entschieden, etwa nach einer Abstimmung.`,
      eventTypes: ['E8'],
    });
  }
  return result;
}

/**
 * Hinweise zum Kontext (E9, E10), getrennt von den drei Bereichen. Ohne
 * Ereignisse dieser Arten gibt es keinen Hinweis und keinen Ersatzsatz.
 */
export function observeContext(events: readonly StoredEvent[]): Statement[] {
  const result: Statement[] = [];
  const seconds = events
    .filter((event) => event.type === 'E9')
    .reduce((sum, event) => sum + Number(event.payload.activeSeconds ?? 0), 0);
  if (seconds > 0) {
    result.push({
      text: `Aktive Bearbeitungszeit an abgeschlossenen Stationen: zusammen ${plural(Math.max(1, Math.round(seconds / 60)), 'Minute', 'Minuten')}.`,
      eventTypes: ['E9'],
    });
  }
  const offline = events.filter((event) => event.type === 'E10').length;
  if (offline > 0) {
    result.push({
      text: `Das Gerät war ${offline}-mal offline und hat danach abgeglichen.`,
      eventTypes: ['E10'],
    });
  }
  return result;
}

/** Indikatoren der Gruppenansicht (F4). Ohne Beobachtung ein ausdrücklicher Satz. */
export function observeGroup(events: readonly StoredEvent[]): Indicator[] {
  const build = (id: Indicator['id'], statements: Statement[]): Indicator => ({
    id,
    title: INDICATOR_NAMES[id],
    statements: statements.length > 0 ? statements : [{ text: NO_OBSERVATION, eventTypes: [] }],
  });
  return [
    build('teamwork', teamwork(events)),
    build('problem_solving', problemSolving(events)),
    build('participation', participation(events)),
  ];
}

/** Zeilen des Kompetenzrasters (F5): Lernziel und Beobachtung je Aufgabe, ohne Einordnung. */
export function observeTasks(
  events: readonly StoredEvent[],
  pkg: ContentPackage,
): TaskObservation[] {
  const attempts = byTask(events, 'E3');
  const hints = byTask(events, 'E5');
  const decisions = byTask(events, 'E8');
  return pkg.places.flatMap((place) =>
    place.stations.flatMap((station) =>
      station.minigames.map((game) => {
        const tried = attempts.get(game.id)?.at(-1);
        const opened = hints.get(game.id)?.length ?? 0;
        let observation: Statement;
        if (!tried) {
          observation = { text: NO_OBSERVATION, eventTypes: [] };
        } else {
          const count = Number(tried.payload.attempts);
          const parts = [`Abgeschlossen mit ${plural(count, 'Versuch', 'Versuchen')}`];
          parts.push(opened === 0 ? 'ohne Hilfe' : `${plural(opened, 'Hilfe', 'Hilfen')} geöffnet`);
          if (decisions.has(game.id)) parts.push('gemeinsam entschieden');
          observation = {
            text: `${parts.join(', ')}.`,
            eventTypes: ['E3', 'E5', ...(decisions.has(game.id) ? (['E8'] as const) : [])],
          };
        }
        return {
          taskId: game.id,
          placeName: place.name,
          title: game.title.standard,
          goalLevel: game.learningGoal.level,
          goal: game.learningGoal.text.standard,
          observation,
        };
      }),
    ),
  );
}

/** Wörter, die in keinem erzeugten Satz vorkommen dürfen, weil sie werten oder vergleichen */
export const JUDGING_WORDS = [
  'gut',
  'schlecht',
  'schwach',
  'stark',
  'schnell',
  'langsam',
  'faul',
  'fleißig',
  'besser',
  'schlechter',
  'beste',
  'toll',
  'super',
  'vorbildlich',
  'mangelhaft',
  'ausreichend',
  'befriedigend',
  'leider',
  'kaum',
  'nur',
  'note',
  'noten',
  'punkte',
  'prozent',
  'rang',
  'platz',
  'sieger',
  'versagt',
  'unfähig',
  'erfolgreich',
];
