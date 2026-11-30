import { inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../db/client.ts';
import {
  classSession,
  deletionEntity,
  deletionLog,
  deletionReason,
  group,
  imageContribution,
  teacher,
  workspace,
} from '../db/schema.ts';

const TABLES = {
  workspace,
  class_session: classSession,
  group,
  image_contribution: imageContribution,
  teacher,
} as const;

/** Ein Eintrag des Löschprotokolls, wie er exportiert und wieder eingelesen wird */
export const deletionEntry = z.strictObject({
  id: z.uuid(),
  entity: z.enum(deletionEntity.enumValues),
  entityId: z.uuid(),
  reason: z.enum(deletionReason.enumValues),
  deletedAt: z.iso.datetime({ offset: true }),
});
export type DeletionEntry = z.infer<typeof deletionEntry>;

/**
 * Wendet alle Einträge aus `deletion_log` erneut an. Nach einer
 * Wiederherstellung aus einer Sicherung oder nach dem Neueinspielen der
 * Beispielklasse ist damit alles wieder gelöscht, was schon einmal gelöscht war.
 * Idempotent: Was fehlt, bleibt fehlend.
 */
export async function applyDeletionLog(db: Database): Promise<number> {
  const entries = await db.select().from(deletionLog);
  let removed = 0;
  for (const [entity, table] of Object.entries(TABLES)) {
    const ids = entries.filter((entry) => entry.entity === entity).map((entry) => entry.entityId);
    for (let start = 0; start < ids.length; start += 500) {
      const rows = await db
        .delete(table)
        .where(inArray(table.id, ids.slice(start, start + 500)))
        .returning({ id: table.id });
      removed += rows.length;
    }
  }
  return removed;
}

/** Alle Einträge des Löschprotokolls, eine Zeile JSON je Eintrag */
export async function exportDeletionLog(db: Database): Promise<string> {
  const entries = await db.select().from(deletionLog).orderBy(deletionLog.deletedAt);
  return entries
    .map((entry) =>
      JSON.stringify({
        id: entry.id,
        entity: entry.entity,
        entityId: entry.entityId,
        reason: entry.reason,
        deletedAt: entry.deletedAt.toISOString(),
      } satisfies DeletionEntry),
    )
    .map((line) => `${line}\n`)
    .join('');
}

/**
 * Liest exportierte Einträge ein, etwa aus der Datenbank vor einer
 * Wiederherstellung. Bekannte Einträge bleiben unverändert. Gibt die Zahl
 * der neuen Einträge zurück.
 */
export async function importDeletionLog(db: Database, text: string): Promise<number> {
  const entries = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => deletionEntry.parse(JSON.parse(line)));
  let added = 0;
  for (let start = 0; start < entries.length; start += 500) {
    const rows = await db
      .insert(deletionLog)
      .values(
        entries.slice(start, start + 500).map((entry) => ({
          ...entry,
          deletedAt: new Date(entry.deletedAt),
        })),
      )
      .onConflictDoNothing({ target: deletionLog.id })
      .returning({ id: deletionLog.id });
    added += rows.length;
  }
  return added;
}
