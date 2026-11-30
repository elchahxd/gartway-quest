import { z } from 'zod';
import { contentId } from '../events/schema.ts';

/**
 * Klassenweg: Kinder geben den Klassencode ein, wählen ihre zugeteilte Gruppe
 * und eine Gruppenfigur. Ein Gerät je Gruppe. Es gibt kein Feld für Namen
 * von Kindern und keinen Freitext.
 */

/** Alphabet ohne leicht verwechselbare Zeichen (0, O, 1, I, L). */
export const CLASS_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CLASS_CODE_LENGTH = 6;

export const classCode = z
  .string()
  .regex(/^[A-HJKMNP-Z2-9]{6}$/)
  .describe('Klassencode aus sechs Zeichen');

/** Macht aus einer Eingabe wie „ab3 k7z“ den Code „AB3K7Z“. */
export function normalizeClassCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Gruppenfiguren aus Papier, Tiere der sächsischen Natur. Sie stehen für die Gruppe, nie für ein Kind. */
export const GROUP_FIGURES = [
  'luchs',
  'fischotter',
  'eisvogel',
  'feuersalamander',
  'wanderfalke',
  'biber',
] as const;
export type GroupFigure = (typeof GROUP_FIGURES)[number];
export const GROUP_FIGURE_NAMES: Record<GroupFigure, string> = {
  luchs: 'Luchs',
  fischotter: 'Fischotter',
  eisvogel: 'Eisvogel',
  feuersalamander: 'Feuersalamander',
  wanderfalke: 'Wanderfalke',
  biber: 'Biber',
};

/** Gespeicherte Figur, falls sie zum aktuellen Satz gehört, sonst keine. */
export function knownFigure(value: string | null): GroupFigure | null {
  return (GROUP_FIGURES as readonly string[]).includes(value ?? '') ? (value as GroupFigure) : null;
}

export const TIME_BUDGETS = ['lesson', 'project_day', 'excursion'] as const;

export const classLookup = z.strictObject({
  label: z.string().describe('Bezeichnung der Lerngruppe, etwa „Klasse 6b“'),
  groups: z.array(
    z.strictObject({
      id: z.uuid(),
      name: z.string(),
      joined: z.boolean().describe('Schon auf einem Gerät angemeldet'),
    }),
  ),
});
export type ClassLookup = z.infer<typeof classLookup>;

export const joinRequest = z.strictObject({ figure: z.enum(GROUP_FIGURES) });

export const release = z.strictObject({
  questId: contentId,
  placeId: contentId,
  classroomVariant: z.boolean(),
});

/** Was ein Gruppengerät über seine Lerngruppe wissen darf. */
export const groupSession = z.strictObject({
  groupId: z.uuid(),
  name: z.string(),
  figure: z.enum(GROUP_FIGURES).nullable(),
  classLabel: z.string(),
  accessExpiresAt: z.iso.datetime({ offset: true }),
  coreTargetGroup: z.boolean(),
  consentConfirmed: z.boolean(),
  workshopMode: z.boolean(),
  timeBudget: z.enum(TIME_BUDGETS),
  releases: z.array(release),
});
export type GroupSession = z.infer<typeof groupSession>;

export const joinResponse = z.strictObject({
  token: z.string().describe('Zugangs-Token des Gruppengeräts, nur einmal ausgegeben'),
  session: groupSession,
});
export type JoinResponse = z.infer<typeof joinResponse>;
