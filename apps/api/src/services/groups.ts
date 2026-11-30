import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import { knownFigure, type GroupFigure, type GroupSession } from '@gartway-quest/shared/groups';
import type { Database } from '../db/client.ts';
import { classSession, group, questRelease, workspace } from '../db/schema.ts';
import { createAccessToken, hashToken, tokenMatches } from './group-access.ts';

/** Gilt, solange weder Gruppenzugang noch Lerngruppe noch Mandant abgelaufen sind. */
function active(dates: Array<Date | null>, now: Date) {
  return dates.every((date) => date === null || date.getTime() > now.getTime());
}

/** Frühestes Ende aus Gruppenzugang, Lerngruppe und Mandant */
function earliest(dates: Array<Date | null>): Date {
  const known = dates.filter((date): date is Date => date !== null);
  return new Date(Math.min(...known.map((date) => date.getTime())));
}

async function findClass(db: Database, code: string, now: Date) {
  const [found] = await db
    .select({ session: classSession, workspaceExpiresAt: workspace.expiresAt })
    .from(classSession)
    .innerJoin(workspace, eq(workspace.id, classSession.workspaceId))
    // Der schreibgeschützten Beispielklasse lässt sich nicht beitreten.
    .where(and(eq(classSession.classCode, code), eq(workspace.readOnly, false)))
    .limit(1);
  if (!found || !active([found.session.expiresAt, found.workspaceExpiresAt], now)) return null;
  return found;
}

/** Lerngruppe zum Klassencode mit ihren vorab angelegten Gruppen. */
export async function lookupClass(db: Database, code: string, now = new Date()) {
  const found = await findClass(db, code, now);
  if (!found) return null;
  const { session } = found;
  const groups = await db
    .select({ id: group.id, name: group.name, joinedAt: group.joinedAt })
    .from(group)
    .where(and(eq(group.classSessionId, session.id), gt(group.accessExpiresAt, now)))
    .orderBy(asc(group.createdAt), asc(group.name));
  return {
    label: session.label,
    groups: groups.map((entry) => ({
      id: entry.id,
      name: entry.name,
      joined: entry.joinedAt !== null,
    })),
  };
}

/**
 * Sicht des Gruppengeräts auf seine Lerngruppe. `accessExpiresAt` ist das
 * tatsächliche Ende des Zugangs: das früheste aus Gruppe, Lerngruppe und
 * Mandant. Danach entfernt das Gerät beim nächsten Öffnen seine Daten.
 */
async function sessionView(
  db: Database,
  groupRow: typeof group.$inferSelect,
  session: typeof classSession.$inferSelect,
  workspaceExpiresAt: Date | null,
): Promise<GroupSession> {
  const releases = await db
    .select({
      questId: questRelease.questId,
      placeId: questRelease.placeId,
      classroomVariant: questRelease.classroomVariant,
    })
    .from(questRelease)
    .where(and(eq(questRelease.classSessionId, session.id), isNull(questRelease.revokedAt)))
    .orderBy(asc(questRelease.releasedAt), asc(questRelease.placeId));
  return {
    groupId: groupRow.id,
    name: groupRow.name,
    figure: knownFigure(groupRow.figure),
    classLabel: session.label,
    accessExpiresAt: earliest([
      groupRow.accessExpiresAt,
      session.expiresAt,
      workspaceExpiresAt,
    ]).toISOString(),
    coreTargetGroup: session.coreTargetGroup,
    consentConfirmed: session.consentConfirmedAt !== null,
    workshopMode: session.workshopMode,
    timeBudget: session.timeBudget,
    releases,
  };
}

export type JoinOutcome =
  | { status: 'ok'; token: string; session: GroupSession; classSessionId: string }
  | { status: 'not_found' }
  | { status: 'taken' };

/**
 * Meldet ein Gerät für eine Gruppe an. Die Anmeldung gelingt nur einmal je
 * Gruppe: Die Bedingung „noch kein Token“ steht in derselben Anweisung wie
 * das Schreiben, sodass zwei gleichzeitige Versuche nicht beide gelingen.
 */
export async function joinGroup(
  db: Database,
  code: string,
  groupId: string,
  figure: GroupFigure,
  now = new Date(),
): Promise<JoinOutcome> {
  const found = await findClass(db, code, now);
  if (!found) return { status: 'not_found' };
  const { session } = found;
  const token = createAccessToken();
  const [joined] = await db
    .update(group)
    .set({ accessTokenHash: hashToken(token), joinedAt: now, figure })
    .where(
      and(
        eq(group.id, groupId),
        eq(group.classSessionId, session.id),
        isNull(group.accessTokenHash),
        gt(group.accessExpiresAt, now),
      ),
    )
    .returning();
  if (joined) {
    return {
      status: 'ok',
      token,
      session: await sessionView(db, joined, session, found.workspaceExpiresAt),
      classSessionId: session.id,
    };
  }
  const [exists] = await db
    .select({ id: group.id })
    .from(group)
    .where(
      and(
        eq(group.id, groupId),
        eq(group.classSessionId, session.id),
        gt(group.accessExpiresAt, now),
      ),
    )
    .limit(1);
  return exists ? { status: 'taken' } : { status: 'not_found' };
}

export type SessionOutcome =
  { status: 'ok'; session: GroupSession } | { status: 'unauthorized' } | { status: 'gone' };

export type AuthorizedGroup =
  | {
      status: 'ok';
      group: typeof group.$inferSelect;
      session: typeof classSession.$inferSelect;
      workspaceExpiresAt: Date | null;
    }
  | { status: 'unauthorized' }
  | { status: 'gone' };

/** Prüft Token und Laufzeit eines Gruppengeräts. */
export async function authorizeGroup(
  db: Database,
  groupId: string,
  token: string,
  now = new Date(),
): Promise<AuthorizedGroup> {
  const [found] = await db
    .select({ group, session: classSession, workspaceExpiresAt: workspace.expiresAt })
    .from(group)
    .innerJoin(classSession, eq(classSession.id, group.classSessionId))
    .innerJoin(workspace, eq(workspace.id, classSession.workspaceId))
    .where(eq(group.id, groupId))
    .limit(1);
  if (!found) return { status: 'gone' };
  if (!tokenMatches(token, found.group.accessTokenHash)) return { status: 'unauthorized' };
  if (
    !active([found.group.accessExpiresAt, found.session.expiresAt, found.workspaceExpiresAt], now)
  ) {
    return { status: 'gone' };
  }
  return {
    status: 'ok',
    group: found.group,
    session: found.session,
    workspaceExpiresAt: found.workspaceExpiresAt,
  };
}

/** Aktueller Stand der Lerngruppe für ein angemeldetes Gruppengerät. */
export async function groupSessionFor(
  db: Database,
  groupId: string,
  token: string,
  now = new Date(),
): Promise<SessionOutcome> {
  const authorized = await authorizeGroup(db, groupId, token, now);
  if (authorized.status !== 'ok') return authorized;
  return {
    status: 'ok',
    session: await sessionView(
      db,
      authorized.group,
      authorized.session,
      authorized.workspaceExpiresAt,
    ),
  };
}

/** Gibt eine Gruppe für ein neues Gerät frei, etwa wenn ein Tablet getauscht wird. */
export async function releaseDevice(db: Database, groupId: string) {
  await db
    .update(group)
    .set({ accessTokenHash: null, joinedAt: null })
    .where(eq(group.id, groupId));
}
