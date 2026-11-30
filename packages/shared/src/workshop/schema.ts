import { z } from 'zod';
import { FORMATS } from '../content/schema.ts';
import { contentId } from '../events/schema.ts';

/**
 * Werkstatt-Modus (Co-Entwicklung). Nach jedem Minigame kann eine Gruppe
 * freiwillig und gemeinsam zurückmelden, wie es war. Es gibt nur Antworten
 * zum Antippen und Stichworte aus einer festen Liste, keinen Freitext.
 * Gespeichert wird je Aufgabe, ohne Gruppe, Rolle oder Sitzung.
 */

export const WORKSHOP_QUESTIONS = ['fun', 'difficulty', 'understandable'] as const;
export type WorkshopQuestion = (typeof WORKSHOP_QUESTIONS)[number];

/** Frage und die drei Antworten zum Antippen, Wert 1 bis 3 */
export const WORKSHOP_QUESTION_TEXT: Record<
  WorkshopQuestion,
  { title: string; short: string; answers: readonly [string, string, string] }
> = {
  fun: {
    title: 'Wie viel Spaß hat es gemacht?',
    short: 'Spaß',
    answers: ['Wenig', 'Etwas', 'Viel'],
  },
  difficulty: {
    title: 'Wie schwer war es?',
    short: 'Schwierigkeit',
    answers: ['Zu leicht', 'Passend', 'Zu schwer'],
  },
  understandable: {
    title: 'War klar, was zu tun ist?',
    short: 'Verständlich',
    answers: ['Nein', 'Teils', 'Ja'],
  },
};

export const WORKSHOP_TAGS = [
  'task-unclear',
  'too-much-text',
  'controls-awkward',
  'needed-help',
  'too-short',
  'too-long',
  'picture-helps',
  'play-again',
] as const;
export type WorkshopTag = (typeof WORKSHOP_TAGS)[number];

export const WORKSHOP_TAG_NAMES: Record<WorkshopTag, string> = {
  'task-unclear': 'Aufgabe unklar',
  'too-much-text': 'Zu viel Text',
  'controls-awkward': 'Bedienung hakt',
  'needed-help': 'Hilfe gebraucht',
  'too-short': 'Zu kurz',
  'too-long': 'Zu lang',
  'picture-helps': 'Bild hilft',
  'play-again': 'Gern noch mal',
};

const rating = z.int().min(1).max(3);
const version = z.string().regex(/^\d+\.\d+\.\d+$/);

/**
 * Rückmeldung eines Geräts. Die Kennung ist eine zufällige UUID nur gegen
 * doppeltes Senden, sie trägt weder Zeit noch Gruppe.
 */
export const workshopFeedbackSubmission = z.strictObject({
  id: z.uuid({ version: 'v4' }),
  questId: contentId,
  taskId: contentId,
  contentVersion: version,
  fun: rating,
  difficulty: rating,
  understandable: rating,
  tags: z
    .array(z.enum(WORKSHOP_TAGS))
    .max(WORKSHOP_TAGS.length)
    .refine((tags) => new Set(tags).size === tags.length, 'Jedes Stichwort nur einmal')
    .default([]),
});
export type WorkshopFeedbackSubmission = z.infer<typeof workshopFeedbackSubmission>;

export const workshopFeedbackResult = z.strictObject({
  outcome: z.enum(['created', 'known']),
});

/** Verteilung der drei Antworten einer Frage, [Wert 1, Wert 2, Wert 3] */
export const answerCounts = z.tuple([z.int().min(0), z.int().min(0), z.int().min(0)]);
export type AnswerCounts = z.infer<typeof answerCounts>;

/** Auswertung einer Aufgabe in einem Inhaltsstand */
export const workshopTaskSummary = z.strictObject({
  taskId: contentId,
  placeName: z.string(),
  title: z.string(),
  format: z.enum(FORMATS),
  contentVersion: version,
  count: z.int().min(1),
  fun: answerCounts,
  difficulty: answerCounts,
  understandable: answerCounts,
  tags: z.array(z.strictObject({ tag: z.enum(WORKSHOP_TAGS), count: z.int().min(1) })),
});
export type WorkshopTaskSummary = z.infer<typeof workshopTaskSummary>;

export const WORKSHOP_DECISIONS = ['keep', 'change', 'drop', 'open'] as const;
export type WorkshopDecisionKind = (typeof WORKSHOP_DECISIONS)[number];
export const WORKSHOP_DECISION_NAMES: Record<WorkshopDecisionKind, string> = {
  keep: 'Beibehalten',
  change: 'Ändern',
  drop: 'Streichen',
  open: 'Noch offen',
};

/** Gemeinsame Entscheidung zu einer Aufgabe im Workshop */
export const workshopDecision = z.strictObject({
  taskId: contentId,
  decision: z.enum(WORKSHOP_DECISIONS),
  /** Was geändert wird, kurz. Über das Spiel, nie über Kinder. */
  change: z.string().trim().max(300).default(''),
  /** Inhaltsstand, in dem die Änderung steckt */
  changedVersion: version.nullable().default(null),
});
export type WorkshopDecision = z.infer<typeof workshopDecision>;

export const workshopOverview = z.strictObject({
  /** Inhaltsstand, der gerade ausgeliefert wird */
  currentVersion: version,
  tasks: z.array(workshopTaskSummary),
  decisions: z.array(workshopDecision),
});
export type WorkshopOverview = z.infer<typeof workshopOverview>;
