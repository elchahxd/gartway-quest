import { eq } from 'drizzle-orm';
import type { ContentCatalog } from '../content/catalog.ts';
import type { Database } from '../db/client.ts';
import { workspace } from '../db/schema.ts';
import { errorCode } from '../logging.ts';
import { applyDeletionLog } from '../services/deletion-log.ts';
import { deleteWorkspace, sampleWorkspace } from '../services/teacher-area.ts';
import { seedSample } from './sample.ts';

export { applyDeletionLog };

/** Entfernt alle Besucherkopien, die abgelaufen sind oder, mit `all`, alle. */
export async function removeVisitorCopies(db: Database, now: Date, all: boolean) {
  const copies = await db
    .select({ id: workspace.id, expiresAt: workspace.expiresAt })
    .from(workspace)
    .where(eq(workspace.kind, 'visitor'));
  const doomed = copies.filter(
    (copy) => all || (copy.expiresAt !== null && copy.expiresAt.getTime() <= now.getTime()),
  );
  for (const copy of doomed) {
    await deleteWorkspace(db, copy.id, all ? 'demo_reset' : 'expiry');
  }
  return doomed.length;
}

/**
 * Nächtlicher Reset der Demo: Besucherkopien entfernen, Beispielstand neu
 * einspielen, danach alle Einträge aus `deletion_log` erneut anwenden.
 */
export async function resetDemo(db: Database, catalog: ContentCatalog, now = new Date()) {
  const copies = await removeVisitorCopies(db, now, true);
  await seedSample(db, catalog, now);
  const reapplied = await applyDeletionLog(db);
  return { copies, reapplied };
}

/** Uhrzeit in Europe/Berlin, unabhängig von der Zeitzone des Servers */
export function berlinClock(now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

/** Der Reset ist fällig zwischen 03:30 und 03:59 Uhr, einmal je Tag. */
export function resetDue(now: Date, lastDay: string | undefined): string | undefined {
  const clock = berlinClock(now);
  if (clock.hour === 3 && clock.minute >= 30 && clock.day !== lastDay) return clock.day;
  return undefined;
}

export interface DemoServiceLog {
  info: (message: string) => void;
  error: (message: string) => void;
}

/**
 * Dienst der Demo: spielt die Beispielklasse ein, falls sie fehlt, entfernt
 * stündlich abgelaufene Besucherkopien und setzt die Demo jede Nacht um
 * 03:30 Uhr zurück.
 */
export async function startDemoService(db: Database, catalog: ContentCatalog, log: DemoServiceLog) {
  if (!(await sampleWorkspace(db))) {
    await seedSample(db, catalog);
    log.info('Beispielklasse eingespielt.');
  }
  let lastReset: string | undefined;
  let lastCleanup = 0;
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const now = new Date();
      const due = resetDue(now, lastReset);
      if (due) {
        const result = await resetDemo(db, catalog, now);
        lastReset = due;
        log.info(
          `Demo zurückgesetzt: ${result.copies} Kopien entfernt, ${result.reapplied} Löschungen erneut angewandt.`,
        );
      } else if (now.getTime() - lastCleanup > 60 * 60 * 1000) {
        const removed = await removeVisitorCopies(db, now, false);
        lastCleanup = now.getTime();
        if (removed > 0) log.info(`${removed} abgelaufene Kopien entfernt.`);
      }
    } catch (error) {
      log.error(`Demo-Dienst gescheitert, Fehlercode ${errorCode(error)}.`);
    } finally {
      running = false;
    }
  };
  await tick();
  return setInterval(tick, 30_000);
}
