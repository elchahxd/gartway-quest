import { z } from 'zod';
import { COMPETENCE_LEVELS } from '../content/schema.ts';
import { contentId } from '../events/schema.ts';
import { GROUP_FIGURES } from '../groups/schema.ts';
import { indicator, statement, taskObservation } from './indicators.ts';

/** Stand einer Gruppe in der laufenden Übersicht (F3), ohne Niveaustufen und ohne Standort */
export const groupStatus = z.strictObject({
  groupId: z.uuid(),
  name: z.string(),
  figure: z.enum(GROUP_FIGURES).nullable(),
  joined: z.boolean(),
  current: z
    .strictObject({
      placeId: contentId,
      placeName: z.string(),
      stationId: contentId,
      stationTitle: z.string(),
      since: z.iso.datetime({ offset: true }),
    })
    .nullable(),
  completedStations: z.int().min(0),
  totalStations: z.int().min(0),
  lastActivityAt: z.iso.datetime({ offset: true }).nullable(),
});
export type GroupStatus = z.infer<typeof groupStatus>;

export const classOverview = z.strictObject({
  classId: z.uuid(),
  label: z.string(),
  generatedAt: z.iso.datetime({ offset: true }),
  groups: z.array(groupStatus),
});
export type ClassOverview = z.infer<typeof classOverview>;

export const assessedTask = taskObservation.extend({
  assessment: z.enum(COMPETENCE_LEVELS).nullable(),
});
export type AssessedTask = z.infer<typeof assessedTask>;

/** Gruppenansicht (F4) und Kompetenzraster (F5) einer Gruppe */
export const groupObservations = z.strictObject({
  group: z.strictObject({
    id: z.uuid(),
    name: z.string(),
    figure: z.enum(GROUP_FIGURES).nullable(),
    classId: z.uuid(),
    classLabel: z.string(),
  }),
  /** Quest der Lerngruppe für den Gruppenbericht (F6) */
  quest: z.strictObject({
    id: contentId,
    title: z.string(),
    version: z.string(),
    sampleNotice: z.string(),
  }),
  indicators: z.array(indicator),
  /** Hinweise zum Kontext aus E9 und E10, keine Beobachtung zu einem der drei Bereiche */
  context: z.array(statement),
  tasks: z.array(assessedTask),
});
export type GroupObservations = z.infer<typeof groupObservations>;

export const assessmentRequest = z.strictObject({
  taskId: contentId,
  level: z.enum(COMPETENCE_LEVELS).nullable(),
});
