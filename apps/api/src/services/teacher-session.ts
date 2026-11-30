import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { and, eq, gt } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { teacherSession, workspace } from '../db/schema.ts';

/**
 * Serverseitige Sitzung einer Lehrkraft. Das Gerät hält nur ein zufälliges
 * Token im Cookie, die Datenbank nur dessen Hash. Das CSRF-Token wird aus dem
 * Sitzungs-Token abgeleitet und bei jeder ändernden Anfrage im Kopf
 * `X-CSRF-Token` verlangt.
 */
export const SESSION_COOKIE = 'gq_lehrkraft';
export const CSRF_HEADER = 'x-csrf-token';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export function sessionIdOf(token: string): string {
  return sha256(token);
}

export function csrfTokenOf(token: string): string {
  return createHmac('sha256', token).update('csrf').digest('base64url');
}

export async function createTeacherSession(
  db: Pick<Database, 'insert'>,
  teacherId: string,
  workspaceId: string,
  expiresAt: Date,
) {
  const token = randomBytes(32).toString('base64url');
  const csrfToken = csrfTokenOf(token);
  await db.insert(teacherSession).values({
    id: sessionIdOf(token),
    teacherId,
    workspaceId,
    csrfTokenHash: sha256(csrfToken),
    expiresAt,
  });
  return { token, csrfToken };
}

export type ActiveSession = {
  id: string;
  teacherId: string;
  csrfTokenHash: string;
  expiresAt: Date;
  workspace: typeof workspace.$inferSelect;
};

/** Gültige Sitzung zum Cookie oder `null`. Abgelaufene Mandanten zählen nicht. */
export async function findTeacherSession(
  db: Database,
  token: string | undefined,
  now = new Date(),
): Promise<ActiveSession | null> {
  if (!token || !/^[A-Za-z0-9_-]{30,100}$/.test(token)) return null;
  const [found] = await db
    .select({ session: teacherSession, workspace })
    .from(teacherSession)
    .innerJoin(workspace, eq(workspace.id, teacherSession.workspaceId))
    .where(and(eq(teacherSession.id, sessionIdOf(token)), gt(teacherSession.expiresAt, now)))
    .limit(1);
  if (!found) return null;
  if (found.workspace.expiresAt && found.workspace.expiresAt.getTime() <= now.getTime()) {
    return null;
  }
  return {
    id: found.session.id,
    teacherId: found.session.teacherId,
    csrfTokenHash: found.session.csrfTokenHash,
    expiresAt: found.session.expiresAt,
    workspace: found.workspace,
  };
}

export function csrfMatches(session: ActiveSession, header: string | string[] | undefined) {
  if (typeof header !== 'string' || header.length < 20 || header.length > 200) return false;
  const given = Buffer.from(sha256(header), 'hex');
  const stored = Buffer.from(session.csrfTokenHash, 'hex');
  return given.length === stored.length && timingSafeEqual(given, stored);
}

export async function endTeacherSession(db: Database, sessionId: string) {
  await db.delete(teacherSession).where(eq(teacherSession.id, sessionId));
}
