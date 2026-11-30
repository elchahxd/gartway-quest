import { z } from 'zod';

/**
 * Ereignisse der Gruppen. Es gibt ausschließlich E1 bis E10.
 * Jedes Schema ist streng: Ein zusätzliches Feld (etwa ein Name, eine
 * Koordinate oder eine Einzelstimme) macht das Ereignis ungültig.
 */
export const EVENT_TYPES = ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** Kurzbeschreibung je Ereignisart, wie sie Dashboard und Dokumentation nennen. */
export const EVENT_DESCRIPTIONS: Record<EventType, string> = {
  E1: 'Beginn und Abschluss einer Station mit Zeitstempel',
  E2: 'Abschlussstatus je Station',
  E3: 'Zahl der Lösungsversuche je Aufgabe',
  E4: 'Abfolge gewählter Lösungswege',
  E5: 'Abruf von Hilfen und Hinweisen',
  E6: 'Wechsel des Vorgehens nach einem Fehlversuch',
  E7: 'Summe der Eingaben je unbenannter Rollenposition',
  E8: 'Gruppenentscheidung genutzt',
  E9: 'Aktive Bearbeitungszeit je Station',
  E10: 'Offline-Phase und Zeitpunkt der Synchronisation',
};

/** Kennungen aus dem Inhaltspaket, etwa `bastei` oder `bastei-schaetzfrage`. */
export const contentId = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(64);

/** Zeitpunkt mit Zeitzone, wie ihn `Date.prototype.toISOString` liefert. */
export const timestamp = z.iso.datetime({ offset: true });

/** Unbenannte Rollenpositionen. Sie stehen nie für ein bestimmtes Kind. */
export const ROLE_POSITIONS = ['navigation', 'protocol', 'research'] as const;
export type RolePosition = (typeof ROLE_POSITIONS)[number];

const common = {
  id: z.uuidv7(),
  occurredAt: timestamp,
  questId: contentId,
};

const atPlace = { ...common, placeId: contentId, stationId: contentId };
const atTask = { ...atPlace, taskId: contentId };

const count = z.int().min(0).max(100_000);

export const stationTimingEvent = z.strictObject({
  ...atPlace,
  type: z.literal('E1'),
  phase: z.enum(['started', 'completed']),
});

export const stationStatusEvent = z.strictObject({
  ...atPlace,
  type: z.literal('E2'),
  status: z.enum(['completed', 'aborted', 'open']),
});

export const attemptsEvent = z.strictObject({
  ...atTask,
  type: z.literal('E3'),
  attempts: z.int().min(1).max(1000),
});

export const solutionPathEvent = z.strictObject({
  ...atTask,
  type: z.literal('E4'),
  steps: z.array(contentId).min(1).max(20),
});

export const helpEvent = z.strictObject({
  ...atTask,
  type: z.literal('E5'),
  level: z.enum(['hint', 'strong_hint', 'solution_path']),
});

export const approachChangeEvent = z.strictObject({
  ...atTask,
  type: z.literal('E6'),
  changed: z.boolean(),
});

export const roleInputsEvent = z.strictObject({
  ...atTask,
  type: z.literal('E7'),
  inputs: z.strictObject({ navigation: count, protocol: count, research: count }),
});

export const groupDecisionEvent = z.strictObject({
  ...atTask,
  type: z.literal('E8'),
  used: z.literal(true),
});

export const activeTimeEvent = z.strictObject({
  ...atPlace,
  type: z.literal('E9'),
  activeSeconds: z.int().min(0).max(86_400),
});

export const connectivityEvent = z
  .strictObject({
    ...common,
    type: z.literal('E10'),
    offlineFrom: timestamp,
    offlineUntil: timestamp,
    queuedEvents: count,
  })
  .refine((event) => Date.parse(event.offlineFrom) <= Date.parse(event.offlineUntil), {
    message: 'Die Offline-Phase endet vor ihrem Beginn.',
    path: ['offlineUntil'],
  });

export const groupEvent = z.discriminatedUnion('type', [
  stationTimingEvent,
  stationStatusEvent,
  attemptsEvent,
  solutionPathEvent,
  helpEvent,
  approachChangeEvent,
  roleInputsEvent,
  groupDecisionEvent,
  activeTimeEvent,
  connectivityEvent,
]);
export type GroupEvent = z.infer<typeof groupEvent>;

/** Höchstzahl der Ereignisse je Stapel. Größere Warteschlangen gehen in mehreren Stapeln. */
export const MAX_BATCH_SIZE = 200;

export const eventBatch = z.strictObject({
  events: z.array(groupEvent).min(1).max(MAX_BATCH_SIZE),
});
export type EventBatch = z.infer<typeof eventBatch>;

export const DISCARD_REASONS = ['not_core_target_group', 'consent_missing', 'no_release'] as const;
export type DiscardReason = (typeof DISCARD_REASONS)[number];

export const eventBatchResult = z.strictObject({
  accepted: z.array(z.uuid()),
  duplicates: z.array(z.uuid()),
  discarded: z.array(z.strictObject({ id: z.uuid(), reason: z.enum(DISCARD_REASONS) })),
});
export type EventBatchResult = z.infer<typeof eventBatchResult>;

/** Felder, die ein Ereignis außerhalb der Nutzdaten in eigenen Spalten trägt. */
export function eventColumns(event: GroupEvent) {
  const { id, type, occurredAt, questId, ...rest } = event;
  const placeId = 'placeId' in rest ? rest.placeId : null;
  const stationId = 'stationId' in rest ? rest.stationId : null;
  const taskId = 'taskId' in rest ? rest.taskId : null;
  const payload: Record<string, unknown> = { ...rest };
  delete payload.placeId;
  delete payload.stationId;
  delete payload.taskId;
  return { id, type, occurredAt, questId, placeId, stationId, taskId, payload };
}
