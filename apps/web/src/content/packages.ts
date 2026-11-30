import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { contentPackage, type ContentPackage } from '@gartway-quest/shared/content';

/** Die Demo hat ein Inhaltspaket, die Oberfläche kann aber mehrere laden. */
export const DEFAULT_QUEST_ID = 'was-ist-saechsisch';
export const PACKAGE_INDEX_URL = '/pakete/index.json';

const packageEntry = z.strictObject({
  id: z.string(),
  version: z.string(),
  file: z.string().regex(/^pakete\/[a-z0-9.-]+\.json$/),
  bytes: z.int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});
export type PackageEntry = z.infer<typeof packageEntry>;
export const packageIndex = z.strictObject({ packages: z.array(packageEntry) });

export class PackageError extends Error {}

export async function sha256Hex(text: string): Promise<string | undefined> {
  if (!globalThis.crypto?.subtle) return undefined;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function fetchText(url: string, fetcher: typeof fetch): Promise<string> {
  // Ohne eigene Kopfzeilen, damit der Browser die Vorab-Anfrage aus index.html verwendet
  const response = await fetcher(url);
  if (!response.ok) throw new PackageError(`${url} antwortet mit ${response.status}.`);
  return response.text();
}

/** Lädt ein Inhaltspaket, prüft Größe, Prüfsumme und Schema. */
export async function loadQuestPackage(
  id: string,
  fetcher: typeof fetch = fetch,
): Promise<{ entry: PackageEntry; pkg: ContentPackage }> {
  const index = packageIndex.parse(JSON.parse(await fetchText(PACKAGE_INDEX_URL, fetcher)));
  const entry = index.packages.find((candidate) => candidate.id === id);
  if (!entry) throw new PackageError(`Das Inhaltspaket ${id} fehlt.`);
  const body = await fetchText(`/${entry.file}`, fetcher);
  if (new TextEncoder().encode(body).length !== entry.bytes) {
    throw new PackageError(`Das Inhaltspaket ${id} ist unvollständig.`);
  }
  const digest = await sha256Hex(body);
  if (digest !== undefined && digest !== entry.sha256) {
    throw new PackageError(`Die Prüfsumme des Inhaltspakets ${id} stimmt nicht.`);
  }
  return { entry, pkg: contentPackage.parse(JSON.parse(body)) };
}

export function useQuestPackage(id: string = DEFAULT_QUEST_ID) {
  return useQuery({
    queryKey: ['quest-package', id],
    queryFn: () => loadQuestPackage(id),
    staleTime: Number.POSITIVE_INFINITY,
    retry: 2,
  });
}

/** Sucht ein Minigame mit Ort, Station und Position im Ort. */
export function findMinigame(pkg: ContentPackage, placeId: string, gameId: string) {
  const place = pkg.places.find((entry) => entry.id === placeId);
  if (!place) return undefined;
  const games = place.stations.flatMap((station) =>
    station.minigames.map((game) => ({ station, game })),
  );
  const index = games.findIndex((entry) => entry.game.id === gameId);
  const found = games[index];
  if (!found) return undefined;
  const item = pkg.items.find((entry) => entry.id === found.game.itemId);
  if (!item) return undefined;
  return {
    place,
    station: found.station,
    game: found.game,
    item,
    position: index + 1,
    total: games.length,
  };
}
