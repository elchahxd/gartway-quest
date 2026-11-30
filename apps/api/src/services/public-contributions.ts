import { and, asc, eq, gt, isNull, ne, or } from 'drizzle-orm';
import { strToU8, zipSync, type Zippable } from 'fflate';
import { describeCollage } from '@gartway-quest/shared/collage';
import type { Database } from '../db/client.ts';
import { classSession, imageContribution, workspace } from '../db/schema.ts';
import type { CollageImages } from './collage-image.ts';
import { inputOf, latestDecisions } from './contributions.ts';

/**
 * Öffentliche Sicht auf Bildbeiträge. Sichtbar ist nur, was eine Lehrkraft
 * freigegeben und nicht widerrufen hat. Ohne Galerieschlüssel erscheinen die
 * Beispielklasse und Schulen, Besucherkopien nur über ihren eigenen Schlüssel.
 */
export interface ReleasedContribution {
  row: typeof imageContribution.$inferSelect;
  releasedAt: Date;
  /** Art des Mandanten, aus dem der Beitrag stammt */
  kind: (typeof workspace.$inferSelect)['kind'];
}

function activeWorkspace(now: Date) {
  return or(isNull(workspace.expiresAt), gt(workspace.expiresAt, now));
}

export async function releasedContributions(
  db: Database,
  galleryKey: string | undefined,
  now = new Date(),
): Promise<ReleasedContribution[]> {
  const rows = await db
    .select({ row: imageContribution, kind: workspace.kind })
    .from(imageContribution)
    .innerJoin(classSession, eq(classSession.id, imageContribution.classSessionId))
    .innerJoin(workspace, eq(workspace.id, classSession.workspaceId))
    .where(
      and(
        activeWorkspace(now),
        galleryKey ? eq(workspace.galleryKey, galleryKey) : ne(workspace.kind, 'visitor'),
      ),
    )
    .orderBy(asc(imageContribution.createdAt), asc(imageContribution.id));
  const latest = await latestDecisions(
    db,
    rows.map(({ row }) => row.id),
  );
  return rows
    .map(({ row, kind }) => ({ row, kind, decision: latest.get(row.id) }))
    .filter((entry) => entry.decision?.decision === 'released')
    .map((entry) => ({ row: entry.row, kind: entry.kind, releasedAt: entry.decision!.decidedAt }))
    .sort(
      (a, b) => a.releasedAt.getTime() - b.releasedAt.getTime() || a.row.id.localeCompare(b.row.id),
    );
}

export async function releasedContribution(
  db: Database,
  id: string,
  now = new Date(),
): Promise<ReleasedContribution | null> {
  const [found] = await db
    .select({ row: imageContribution, kind: workspace.kind })
    .from(imageContribution)
    .innerJoin(classSession, eq(classSession.id, imageContribution.classSessionId))
    .innerJoin(workspace, eq(workspace.id, classSession.workspaceId))
    .where(and(eq(imageContribution.id, id), activeWorkspace(now)))
    .limit(1);
  if (!found) return null;
  const latest = (await latestDecisions(db, [id])).get(id);
  if (latest?.decision !== 'released') return null;
  return { row: found.row, kind: found.kind, releasedAt: latest.decidedAt };
}

export function metadataOf(entry: ReleasedContribution) {
  return describeCollage(inputOf(entry.row), entry.row.id, entry.row.createdAt);
}

const LICENSE_NOTE = `Bildbeiträge aus Gartway Quest

Jedes Bild ist eine Item-Collage, erzeugt aus den Items und Reglerwerten in der
gleichnamigen JSON-Datei. Die Bilder enthalten keine Namen und keine
Gruppenbezeichnungen.

Lizenz: Creative Commons Namensnennung, Weitergabe unter gleichen Bedingungen
4.0 International (CC BY-SA 4.0), https://creativecommons.org/licenses/by-sa/4.0/
Namensnennung: Gartway Quest, Chahid El Aaouadi, Gartway
`;

/** ZIP mit PNG und JSON je freigegebenem Beitrag, bei jedem Abruf neu erzeugt. */
export async function exportArchive(
  entries: ReleasedContribution[],
  images: CollageImages,
): Promise<Uint8Array> {
  const files: Zippable = { 'LIZENZ.txt': strToU8(LICENSE_NOTE) };
  for (const entry of entries) {
    const png = await images.get(inputOf(entry.row), 'png');
    files[`${entry.row.id}.png`] = [new Uint8Array(png), { level: 0 }];
    files[`${entry.row.id}.json`] = strToU8(`${JSON.stringify(metadataOf(entry), null, 2)}\n`);
  }
  return zipSync(files, { mtime: new Date('2026-01-01T00:00:00Z') });
}
