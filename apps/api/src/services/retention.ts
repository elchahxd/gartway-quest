import { and, eq, lt, ne, or } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { classSession, deletionLog, workspace } from '../db/schema.ts';
import { errorCode } from '../logging.ts';

/**
 * Löschregeln für Gruppendaten. Eine Lerngruppe mit allen Gruppen,
 * Beobachtungen, Einordnungen und Bildbeiträgen wird gelöscht, sobald die
 * frühere von zwei Fristen erreicht ist:
 *
 * - zwölf Wochen nach Abschluss der Quest, also nach dem Ende der Lerngruppe
 *   (`class_session.expires_at`, die Lehrkraft setzt es mit „Quest abschließen“),
 * - zum Ende des Schuljahres, in dem die Lerngruppe angelegt wurde.
 *
 * Das Schuljahr endet am Tag `SCHOOL_YEAR_END` (Voreinstellung 31. Juli).
 * Gelöscht wird mit Beginn des folgenden Tages in Europe/Berlin.
 */

export const RETENTION_WEEKS = 12;
export const DEFAULT_SCHOOL_YEAR_END = '07-31';
const WEEK = 7 * 24 * 60 * 60 * 1000;

function berlinParts(instant: Date) {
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
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  return {
    year: Number(parts.year),
    monthDay: `${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

/** Mitternacht in Europe/Berlin am angegebenen Kalendertag */
function berlinMidnight(year: number, month: number, day: number): Date {
  const guess = new Date(Date.UTC(year, month - 1, day));
  const { hour, minute } = berlinParts(guess);
  return new Date(guess.getTime() - (hour * 60 + minute) * 60 * 1000);
}

/** Beginn des Tages nach dem Schuljahresende im Kalenderjahr `year` */
function boundary(year: number, schoolYearEnd: string): Date {
  const [month, day] = schoolYearEnd.split('-').map(Number) as [number, number];
  return berlinMidnight(year, month, day + 1);
}

/** Zeitpunkt, zu dem das Schuljahr endet, in dem `created` liegt */
export function schoolYearEndAfter(created: Date, schoolYearEnd = DEFAULT_SCHOOL_YEAR_END): Date {
  const { year } = berlinParts(created);
  const thisYear = boundary(year, schoolYearEnd);
  return created.getTime() < thisYear.getTime() ? thisYear : boundary(year + 1, schoolYearEnd);
}

/** Wann die Daten einer Lerngruppe gelöscht werden */
export function retentionDue(
  session: { createdAt: Date; expiresAt: Date },
  schoolYearEnd = DEFAULT_SCHOOL_YEAR_END,
): Date {
  const afterQuest = session.expiresAt.getTime() + RETENTION_WEEKS * WEEK;
  const yearEnd = schoolYearEndAfter(session.createdAt, schoolYearEnd).getTime();
  return new Date(Math.min(afterQuest, yearEnd));
}

/** Letzter Beginn eines Schuljahres vor `now`. Was davor angelegt wurde, ist fällig. */
function latestBoundary(now: Date, schoolYearEnd: string): Date {
  const { year } = berlinParts(now);
  const thisYear = boundary(year, schoolYearEnd);
  return now.getTime() >= thisYear.getTime() ? thisYear : boundary(year - 1, schoolYearEnd);
}

/**
 * Löscht alle fälligen Lerngruppen außerhalb der Beispielklasse und vermerkt
 * jede in `deletion_log`. Idempotent: Ein zweiter Lauf findet nichts mehr.
 * Mehrere Prozesse gleichzeitig schaden nicht, weil nur protokolliert wird,
 * was die eigene Anweisung tatsächlich gelöscht hat.
 */
export async function applyRetention(
  db: Database,
  now = new Date(),
  schoolYearEnd = DEFAULT_SCHOOL_YEAR_END,
): Promise<number> {
  const due = await db
    .select({ id: classSession.id })
    .from(classSession)
    .innerJoin(workspace, eq(workspace.id, classSession.workspaceId))
    .where(
      and(
        ne(workspace.kind, 'sample'),
        or(
          lt(classSession.expiresAt, new Date(now.getTime() - RETENTION_WEEKS * WEEK + 1)),
          lt(classSession.createdAt, latestBoundary(now, schoolYearEnd)),
        ),
      ),
    );
  let removed = 0;
  for (const { id } of due) {
    await db.transaction(async (tx) => {
      const [deleted] = await tx
        .delete(classSession)
        .where(eq(classSession.id, id))
        .returning({ id: classSession.id });
      if (!deleted) return;
      await tx
        .insert(deletionLog)
        .values({ entity: 'class_session', entityId: deleted.id, reason: 'retention' });
      removed += 1;
    });
  }
  return removed;
}

export interface RetentionLog {
  info: (message: string) => void;
  error: (message: string) => void;
}

/** Zeitplan im API-Prozess: sofort und danach stündlich */
export function startRetention(
  db: Database,
  log: RetentionLog,
  schoolYearEnd = DEFAULT_SCHOOL_YEAR_END,
  intervalMs = 60 * 60 * 1000,
) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const removed = await applyRetention(db, new Date(), schoolYearEnd);
      if (removed > 0) log.info(`Löschregel: ${removed} Lerngruppen gelöscht.`);
    } catch (error) {
      log.error(`Löschregel gescheitert, Fehlercode ${errorCode(error)}.`);
    } finally {
      running = false;
    }
  };
  void tick();
  const timer = setInterval(() => void tick(), intervalMs);
  timer.unref();
  return timer;
}
