import { and, eq, isNull } from 'drizzle-orm';
import { allMinigames } from '@gartway-quest/shared/content';
import {
  WORKSHOP_QUESTIONS,
  WORKSHOP_TAGS,
  type AnswerCounts,
  type WorkshopDecision,
  type WorkshopFeedbackSubmission,
  type WorkshopOverview,
  type WorkshopTag,
  type WorkshopTaskSummary,
} from '@gartway-quest/shared/workshop';
import type { ContentCatalog } from '../content/catalog.ts';
import type { Database } from '../db/client.ts';
import { questRelease, workshopDecision, workshopFeedback } from '../db/schema.ts';
import { authorizeGroup } from './groups.ts';

export type FeedbackOutcome =
  | { status: 'created' | 'known' }
  | { status: 'unauthorized' | 'gone' | 'workshop_off' | 'not_released' | 'unknown_task' };

/**
 * Nimmt die Rückmeldung eines Gruppengeräts an. Das Token prüft, dass ein
 * angemeldetes Gerät sendet und der Werkstatt-Modus an ist. Gespeichert werden
 * nur Mandant, Aufgabe, Format, Inhaltsstand, Antworten, Stichworte und der
 * Tag, keine Gruppe, keine Rolle, keine Sitzung und keine Uhrzeit.
 */
export async function submitFeedback(
  db: Database,
  catalog: ContentCatalog,
  groupId: string,
  token: string,
  submission: WorkshopFeedbackSubmission,
  now = new Date(),
): Promise<FeedbackOutcome> {
  const authorized = await authorizeGroup(db, groupId, token, now);
  if (authorized.status !== 'ok') return authorized;
  if (!authorized.session.workshopMode) return { status: 'workshop_off' };
  const pkg = catalog.get(submission.questId);
  const game = pkg && allMinigames(pkg).find((entry) => entry.game.id === submission.taskId);
  if (!game) return { status: 'unknown_task' };
  const [released] = await db
    .select({ id: questRelease.id })
    .from(questRelease)
    .where(
      and(
        eq(questRelease.classSessionId, authorized.session.id),
        eq(questRelease.questId, submission.questId),
        eq(questRelease.placeId, game.place.id),
        isNull(questRelease.revokedAt),
      ),
    )
    .limit(1);
  if (!released) return { status: 'not_released' };
  const inserted = await db
    .insert(workshopFeedback)
    .values({
      id: submission.id,
      workspaceId: authorized.session.workspaceId,
      questId: submission.questId,
      taskId: submission.taskId,
      format: game.game.format,
      contentVersion: submission.contentVersion,
      fun: submission.fun,
      difficulty: submission.difficulty,
      understandable: submission.understandable,
      tags: [...submission.tags].sort(),
      recordedOn: now.toISOString().slice(0, 10),
    })
    .onConflictDoNothing({ target: workshopFeedback.id })
    .returning({ id: workshopFeedback.id });
  return { status: inserted.length > 0 ? 'created' : 'known' };
}

const emptyCounts = (): AnswerCounts => [0, 0, 0];

/** Auswertung je Aufgabe und Inhaltsstand, dazu die Entscheidungen des Mandanten */
export async function workshopOverviewOf(
  db: Database,
  catalog: ContentCatalog,
  workspaceId: string,
): Promise<WorkshopOverview> {
  const pkg = catalog.all()[0];
  const games = new Map(
    (pkg ? allMinigames(pkg) : []).map((entry) => [entry.game.id, entry] as const),
  );
  const rows = await db
    .select()
    .from(workshopFeedback)
    .where(eq(workshopFeedback.workspaceId, workspaceId));
  const groups = new Map<string, WorkshopTaskSummary & { tagCounts: Map<WorkshopTag, number> }>();
  for (const row of rows) {
    const found = games.get(row.taskId);
    if (!found) continue;
    const key = `${row.taskId}@${row.contentVersion}`;
    let entry = groups.get(key);
    if (!entry) {
      entry = {
        taskId: row.taskId,
        placeName: found.place.name,
        title: found.game.title.standard,
        format: found.game.format,
        contentVersion: row.contentVersion,
        count: 0,
        fun: emptyCounts(),
        difficulty: emptyCounts(),
        understandable: emptyCounts(),
        tags: [],
        tagCounts: new Map(),
      };
      groups.set(key, entry);
    }
    entry.count += 1;
    for (const question of WORKSHOP_QUESTIONS) entry[question][row[question] - 1]! += 1;
    for (const tag of row.tags) {
      if ((WORKSHOP_TAGS as readonly string[]).includes(tag)) {
        entry.tagCounts.set(tag as WorkshopTag, (entry.tagCounts.get(tag as WorkshopTag) ?? 0) + 1);
      }
    }
  }
  const order = [...games.keys()];
  const tasks = [...groups.values()]
    .map(({ tagCounts, ...summary }) => ({
      ...summary,
      tags: WORKSHOP_TAGS.filter((tag) => tagCounts.has(tag)).map((tag) => ({
        tag,
        count: tagCounts.get(tag)!,
      })),
    }))
    .sort(
      (a, b) =>
        order.indexOf(a.taskId) - order.indexOf(b.taskId) ||
        a.contentVersion.localeCompare(b.contentVersion, 'en', { numeric: true }),
    );
  const decisions = await db
    .select()
    .from(workshopDecision)
    .where(eq(workshopDecision.workspaceId, workspaceId));
  return {
    currentVersion: pkg?.version ?? '0.0.0',
    tasks,
    decisions: decisions
      .sort((a, b) => order.indexOf(a.taskId) - order.indexOf(b.taskId))
      .map((row) => ({
        taskId: row.taskId,
        decision: row.decision,
        change: row.change,
        changedVersion: row.changedVersion,
      })),
  };
}

/** Speichert die gemeinsame Entscheidung zu einer Aufgabe. `false` bei unbekannter Aufgabe. */
export async function saveDecision(
  db: Database,
  catalog: ContentCatalog,
  workspaceId: string,
  decision: WorkshopDecision,
): Promise<boolean> {
  const pkg = catalog.all()[0];
  if (!pkg || !allMinigames(pkg).some((entry) => entry.game.id === decision.taskId)) return false;
  await db
    .insert(workshopDecision)
    .values({ workspaceId, ...decision })
    .onConflictDoUpdate({
      target: [workshopDecision.workspaceId, workshopDecision.taskId],
      set: {
        decision: decision.decision,
        change: decision.change,
        changedVersion: decision.changedVersion,
        updatedAt: new Date(),
      },
    });
  return true;
}
