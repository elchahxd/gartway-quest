import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { EVENT_TYPES } from '@gartway-quest/shared/events';
import { COMPETENCE_LEVELS } from '@gartway-quest/shared/content';

/*
 * Datenmodell. Es gibt keine Tabelle und keine Spalte für einzelne Kinder.
 * Die kleinste Einheit ist die Gruppe. Lehrkräfte erscheinen nur als Pseudonym.
 */

const id = () =>
  uuid('id')
    .primaryKey()
    .$defaultFn(() => uuidv7());
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const at = (name: string) => timestamp(name, { withTimezone: true });

export const workspaceKind = pgEnum('workspace_kind', ['sample', 'visitor', 'school']);
export const timeBudget = pgEnum('time_budget', ['lesson', 'project_day', 'excursion']);
export const eventType = pgEnum('event_type', EVENT_TYPES);
export const releaseDecisionKind = pgEnum('release_decision_kind', [
  'released',
  'rejected',
  'revoked',
]);
export const competenceLevel = pgEnum('competence_level', COMPETENCE_LEVELS);
export const deletionEntity = pgEnum('deletion_entity', [
  'workspace',
  'class_session',
  'group',
  'image_contribution',
  'teacher',
]);
export const deletionReason = pgEnum('deletion_reason', [
  'teacher_request',
  'expiry',
  'demo_reset',
  /** Löschregel: zwölf Wochen nach Abschluss der Quest oder Schuljahresende */
  'retention',
]);

/** Lehrkraft, nur mit dem Pseudonym des Identitätsanbieters. Kein Name, keine E-Mail. */
export const teacher = pgTable(
  'teacher',
  {
    id: id(),
    provider: text('provider').notNull(),
    subject: text('subject').notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('teacher_provider_subject_key').on(t.provider, t.subject)],
);

/** Mandant. Trennt die schreibgeschützte Beispielklasse, Besucherkopien und Schulen. */
export const workspace = pgTable(
  'workspace',
  {
    id: id(),
    kind: workspaceKind('kind').notNull(),
    readOnly: boolean('read_only').notNull().default(false),
    ownerId: uuid('owner_id').references(() => teacher.id, { onDelete: 'set null' }),
    /** Schlüssel der eigenen Galeriewand. Besucherkopien erscheinen nur über ihn. */
    galleryKey: text('gallery_key')
      .notNull()
      .default(sql`replace(gen_random_uuid()::text, '-', '')`),
    createdAt: createdAt(),
    expiresAt: at('expires_at'),
  },
  (t) => [
    uniqueIndex('workspace_gallery_key_key').on(t.galleryKey),
    index('workspace_kind_idx').on(t.kind),
  ],
);

/** Lerngruppe einer Lehrkraft mit Klassencode und den Angaben der Questfreigabe. */
export const classSession = pgTable(
  'class_session',
  {
    id: id(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    teacherId: uuid('teacher_id').references(() => teacher.id, { onDelete: 'set null' }),
    label: text('label').notNull(),
    coreTargetGroup: boolean('core_target_group').notNull(),
    consentConfirmedAt: at('consent_confirmed_at'),
    classCode: text('class_code').notNull(),
    workshopMode: boolean('workshop_mode').notNull().default(false),
    timeBudget: timeBudget('time_budget').notNull().default('lesson'),
    createdAt: createdAt(),
    expiresAt: at('expires_at').notNull(),
  },
  (t) => [
    uniqueIndex('class_session_class_code_key').on(t.classCode),
    index('class_session_workspace_idx').on(t.workspaceId),
  ],
);

/**
 * Gruppe einer Lerngruppe. Die Lehrkraft legt sie vorab an. Beim Beitritt
 * erhält ein Gerät ein Zugangs-Token, gespeichert wird nur sein Hash.
 */
export const group = pgTable(
  'group',
  {
    id: id(),
    classSessionId: uuid('class_session_id')
      .notNull()
      .references(() => classSession.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    freeName: boolean('free_name').notNull().default(false),
    figure: text('figure'),
    accessTokenHash: text('access_token_hash'),
    joinedAt: at('joined_at'),
    accessExpiresAt: at('access_expires_at').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('group_class_session_idx').on(t.classSessionId),
    uniqueIndex('group_access_token_hash_key').on(t.accessTokenHash),
  ],
);

/** Freigabe eines Ortes einer Quest für eine Lerngruppe. */
export const questRelease = pgTable(
  'quest_release',
  {
    id: id(),
    classSessionId: uuid('class_session_id')
      .notNull()
      .references(() => classSession.id, { onDelete: 'cascade' }),
    questId: text('quest_id').notNull(),
    placeId: text('place_id').notNull(),
    classroomVariant: boolean('classroom_variant').notNull().default(false),
    releasedAt: at('released_at').notNull().defaultNow(),
    revokedAt: at('revoked_at'),
  },
  (t) => [
    uniqueIndex('quest_release_session_place_key').on(t.classSessionId, t.questId, t.placeId),
  ],
);

/** Ereignisse E1 bis E10. Die Kennung erzeugt das Gerät (UUIDv7), Dubletten entstehen nie. */
export const groupEvent = pgTable(
  'group_event',
  {
    id: uuid('id').primaryKey(),
    groupId: uuid('group_id')
      .notNull()
      .references(() => group.id, { onDelete: 'cascade' }),
    classSessionId: uuid('class_session_id')
      .notNull()
      .references(() => classSession.id, { onDelete: 'cascade' }),
    type: eventType('type').notNull(),
    questId: text('quest_id').notNull(),
    placeId: text('place_id'),
    stationId: text('station_id'),
    taskId: text('task_id'),
    payload: jsonb('payload').notNull(),
    occurredAt: at('occurred_at').notNull(),
    receivedAt: at('received_at').notNull().defaultNow(),
  },
  (t) => [
    index('group_event_group_idx').on(t.groupId, t.occurredAt),
    index('group_event_session_idx').on(t.classSessionId, t.occurredAt),
  ],
);

/**
 * Bildbeitrag einer Gruppe. Gespeichert werden nur kanonische Parameter und
 * Versionen, keine Bilddatei. Das Bild entsteht daraus jederzeit gleich.
 */
export const imageContribution = pgTable(
  'image_contribution',
  {
    id: id(),
    groupId: uuid('group_id')
      .notNull()
      .references(() => group.id, { onDelete: 'cascade' }),
    classSessionId: uuid('class_session_id')
      .notNull()
      .references(() => classSession.id, { onDelete: 'cascade' }),
    questId: text('quest_id').notNull(),
    itemIds: text('item_ids').array().notNull(),
    params: jsonb('params').notNull(),
    contentVersion: text('content_version').notNull(),
    graphicsVersion: integer('graphics_version').notNull(),
    rendererVersion: integer('renderer_version').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('image_contribution_session_idx').on(t.classSessionId)],
);

/** Freigabe, Ablehnung und Widerruf eines Bildbeitrags. Es gilt die jüngste Entscheidung. */
export const releaseDecision = pgTable(
  'release_decision',
  {
    id: id(),
    contributionId: uuid('contribution_id')
      .notNull()
      .references(() => imageContribution.id, { onDelete: 'cascade' }),
    decision: releaseDecisionKind('decision').notNull(),
    teacherId: uuid('teacher_id').references(() => teacher.id, { onDelete: 'set null' }),
    decidedAt: at('decided_at').notNull().defaultNow(),
  },
  (t) => [index('release_decision_contribution_idx').on(t.contributionId, t.decidedAt)],
);

/**
 * Rückmeldung im Werkstatt-Modus je Aufgabe. Ohne Gruppen-, Rollen- oder
 * Sitzungskennung und nur mit dem Tag, nicht mit der Uhrzeit.
 */
export const workshopFeedback = pgTable(
  'workshop_feedback',
  {
    id: id(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    questId: text('quest_id').notNull(),
    taskId: text('task_id').notNull(),
    format: text('format').notNull(),
    contentVersion: text('content_version').notNull(),
    fun: smallint('fun').notNull(),
    difficulty: smallint('difficulty').notNull(),
    understandable: smallint('understandable').notNull(),
    tags: text('tags')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    recordedOn: date('recorded_on').notNull().defaultNow(),
  },
  (t) => [
    index('workshop_feedback_task_idx').on(t.workspaceId, t.taskId),
    check('workshop_feedback_fun_range', sql`${t.fun} between 1 and 3`),
    check('workshop_feedback_difficulty_range', sql`${t.difficulty} between 1 and 3`),
    check('workshop_feedback_understandable_range', sql`${t.understandable} between 1 and 3`),
  ],
);

export const workshopDecisionKind = pgEnum('workshop_decision_kind', [
  'keep',
  'change',
  'drop',
  'open',
]);

/**
 * Gemeinsame Entscheidung zu einer Aufgabe im Workshop, je Mandant. Sie betrifft
 * das Spiel, nicht die Gruppen. Grundlage des Änderungsberichts.
 */
export const workshopDecision = pgTable(
  'workshop_decision',
  {
    id: id(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    taskId: text('task_id').notNull(),
    decision: workshopDecisionKind('decision').notNull(),
    change: text('change').notNull().default(''),
    changedVersion: text('changed_version'),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('workshop_decision_workspace_task_key').on(t.workspaceId, t.taskId),
    check('workshop_decision_change_length', sql`char_length(${t.change}) <= 300`),
  ],
);

/**
 * Protokoll der Löschungen, nur mit Art und Kennung. Nach einer
 * Wiederherstellung aus der Sicherung werden alle Einträge erneut angewandt.
 */
export const deletionLog = pgTable(
  'deletion_log',
  {
    id: id(),
    entity: deletionEntity('entity').notNull(),
    entityId: uuid('entity_id').notNull(),
    reason: deletionReason('reason').notNull(),
    deletedAt: at('deleted_at').notNull().defaultNow(),
  },
  (t) => [index('deletion_log_deleted_at_idx').on(t.deletedAt)],
);

/** Serverseitige Sitzung einer Lehrkraft. Gespeichert wird nur der Hash des Sitzungs-Tokens. */
export const teacherSession = pgTable(
  'teacher_session',
  {
    id: text('id').primaryKey(),
    teacherId: uuid('teacher_id')
      .notNull()
      .references(() => teacher.id, { onDelete: 'cascade' }),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    csrfTokenHash: text('csrf_token_hash').notNull(),
    createdAt: createdAt(),
    expiresAt: at('expires_at').notNull(),
  },
  (t) => [index('teacher_session_expires_idx').on(t.expiresAt)],
);

/**
 * Einordnung durch die Lehrkraft im Kompetenzraster: je Gruppe und Aufgabe
 * eine Stufe, die die Lehrkraft selbst wählt. Das System schlägt keine vor.
 * Wird mit der Gruppe gelöscht.
 */
export const groupAssessment = pgTable(
  'group_assessment',
  {
    id: id(),
    groupId: uuid('group_id')
      .notNull()
      .references(() => group.id, { onDelete: 'cascade' }),
    taskId: text('task_id').notNull(),
    level: competenceLevel('level').notNull(),
    teacherId: uuid('teacher_id').references(() => teacher.id, { onDelete: 'set null' }),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('group_assessment_group_task_key').on(t.groupId, t.taskId)],
);
