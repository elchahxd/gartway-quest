import { z } from 'zod';
import { CONTRIBUTION_STATES, collageInput } from '../collage/params.ts';
import { contentId } from '../events/schema.ts';
import { GROUP_FIGURES, TIME_BUDGETS, classCode } from '../groups/schema.ts';

/**
 * Lehrkräftebereich. Lehrkräfte erscheinen nur mit dem Pseudonym ihres
 * Identitätsanbieters, Gruppen nur mit ihrer Bezeichnung. Es gibt kein Feld
 * für Namen von Kindern.
 */

/** Vorschlagsliste neutraler Gruppennamen. Andere Namen gelten als frei gewählt. */
export const GROUP_NAME_SUGGESTIONS = {
  Tiere: [
    'Luchs',
    'Fischotter',
    'Eisvogel',
    'Feuersalamander',
    'Wanderfalke',
    'Biber',
    'Dachs',
    'Igel',
    'Specht',
    'Uhu',
    'Laubfrosch',
    'Hirschkäfer',
  ],
  Farben: ['Kobalt', 'Tannengrün', 'Sandgelb', 'Elbtürkis', 'Kerzengelb', 'Nachtblau', 'Ziegelrot'],
  Dinge: ['Kompass', 'Laterne', 'Fernglas', 'Wegweiser', 'Glocke', 'Anker', 'Schlägel'],
} as const;

export const SUGGESTED_GROUP_NAMES: readonly string[] =
  Object.values(GROUP_NAME_SUGGESTIONS).flat();

/** Ob ein Name aus der Vorschlagsliste stammt. Groß- und Kleinschreibung zählen nicht. */
export function isSuggestedGroupName(name: string): boolean {
  const wanted = name.trim().toLocaleLowerCase('de');
  return SUGGESTED_GROUP_NAMES.some((entry) => entry.toLocaleLowerCase('de') === wanted);
}

export const groupName = z
  .string()
  .trim()
  .min(2)
  .max(32)
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u, 'Nur Buchstaben, Ziffern, Leerzeichen und Bindestrich')
  .describe('Bezeichnung der Gruppe');

export const groupNameRequest = z.strictObject({
  name: groupName,
  /** Bestätigt den Hinweis vor dem Speichern eines frei gewählten Namens. */
  freeNameConfirmed: z.boolean().default(false),
});
export type GroupNameRequest = z.infer<typeof groupNameRequest>;

export const TEACHER_ROLES = ['viewer', 'teacher'] as const;
export type TeacherRole = (typeof TEACHER_ROLES)[number];

export const providerInfo = z.strictObject({
  id: z.string(),
  name: z.string(),
  /** `demo` heißt: keine echte Prüfung der Person, nur ein zufälliges Pseudonym. */
  verification: z.enum(['demo', 'school']),
  notice: z.string(),
});
export type ProviderInfo = z.infer<typeof providerInfo>;

export const WORKSPACE_KINDS = ['sample', 'visitor', 'school'] as const;

export const teacherSessionView = z.strictObject({
  signedIn: z.boolean(),
  role: z.enum(TEACHER_ROLES),
  workspace: z.strictObject({
    id: z.uuid(),
    kind: z.enum(WORKSPACE_KINDS),
    readOnly: z.boolean(),
    expiresAt: z.iso.datetime({ offset: true }).nullable(),
    galleryKey: z.string(),
  }),
  provider: providerInfo,
  /** Nur mit Anmeldung. Wird bei jeder ändernden Anfrage als `X-CSRF-Token` mitgeschickt. */
  csrfToken: z.string().nullable(),
});
export type TeacherSessionView = z.infer<typeof teacherSessionView>;

export const teacherGroup = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  freeName: z.boolean(),
  figure: z.enum(GROUP_FIGURES).nullable(),
  joined: z.boolean(),
});
export type TeacherGroup = z.infer<typeof teacherGroup>;

export const teacherContribution = z.strictObject({
  id: z.uuid(),
  groupId: z.uuid(),
  createdAt: z.iso.datetime({ offset: true }),
  state: z.enum(CONTRIBUTION_STATES),
  decidedAt: z.iso.datetime({ offset: true }).nullable(),
  input: collageInput,
});
export type TeacherContribution = z.infer<typeof teacherContribution>;

export const teacherClass = z.strictObject({
  id: z.uuid(),
  label: z.string(),
  classCode,
  coreTargetGroup: z.boolean(),
  consentConfirmed: z.boolean(),
  workshopMode: z.boolean(),
  timeBudget: z.enum(TIME_BUDGETS),
  classroomVariant: z.boolean(),
  questId: contentId,
  placeIds: z.array(contentId),
  expiresAt: z.iso.datetime({ offset: true }),
  /** Quest abgeschlossen: Geräte können nichts mehr senden, die Daten bleiben bis `deletesAt`. */
  completed: z.boolean(),
  /** Spätestes Löschdatum nach Löschregel oder Ablauf der Kopie. In der Beispielklasse leer. */
  deletesAt: z.iso.datetime({ offset: true }).nullable(),
  groups: z.array(teacherGroup),
  contributions: z.array(teacherContribution),
});
export type TeacherClass = z.infer<typeof teacherClass>;

export const workspaceOverview = z.strictObject({
  session: teacherSessionView,
  classes: z.array(teacherClass),
});
export type WorkspaceOverview = z.infer<typeof workspaceOverview>;

/** Angaben der Questfreigabe (F2). Daraus entstehen Klassencode und QR-Code. */
export const classSettings = z.strictObject({
  label: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[\p{L}\p{N}][\p{L}\p{N} .()'-]*$/u)
    .describe('Bezeichnung der Lerngruppe, etwa „Klasse 6b“'),
  questId: contentId,
  placeIds: z.array(contentId).min(1).max(12),
  timeBudget: z.enum(TIME_BUDGETS),
  classroomVariant: z.boolean(),
  workshopMode: z.boolean(),
  coreTargetGroup: z.boolean(),
  consentConfirmed: z.boolean(),
});
export type ClassSettings = z.infer<typeof classSettings>;

export const DECISIONS = ['released', 'rejected', 'revoked'] as const;
export type Decision = (typeof DECISIONS)[number];

export const decisionRequest = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(100),
  decision: z.enum(DECISIONS),
});
export type DecisionRequest = z.infer<typeof decisionRequest>;

export const decisionResult = z.strictObject({
  changed: z.array(z.uuid()),
  unchanged: z.array(z.uuid()),
});

/** Öffentliche Angaben zu einem freigegebenen Bildbeitrag. Keine Gruppe, keine Namen. */
export const publicContribution = z.strictObject({
  id: z.uuid(),
  questId: contentId,
  createdAt: z.iso.datetime({ offset: true }),
  releasedAt: z.iso.datetime({ offset: true }),
  items: z.array(contentId),
  links: z.strictObject({ png: z.string(), webp: z.string(), json: z.string() }),
});
export type PublicContribution = z.infer<typeof publicContribution>;

export const publicContributionList = z.strictObject({
  contributions: z.array(publicContribution),
});
