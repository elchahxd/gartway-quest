import { createHash } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { RENDERER_VERSION, type CollageParams } from '@gartway-quest/shared/collage';
import type { ContentPackage, Minigame } from '@gartway-quest/shared/content';
import { eventColumns, groupEvent as groupEventSchema } from '@gartway-quest/shared/events';
import { GRAPHICS_VERSION } from '@gartway-quest/shared/graphics';
import type { GroupFigure } from '@gartway-quest/shared/groups';
import type { ContentCatalog } from '../content/catalog.ts';
import type { Database } from '../db/client.ts';
import {
  classSession,
  group,
  groupEvent,
  imageContribution,
  questRelease,
  releaseDecision,
  teacher,
  workspace,
} from '../db/schema.ts';

/**
 * Schreibgeschützte Beispielklasse der öffentlichen Demo. Alle Daten sind
 * erfunden und bei jedem Einspielen gleich: dieselben Gruppen, dieselben
 * Spielverläufe, dieselben drei freigegebenen Bildbeiträge. Kennungen werden
 * aus festen Namen abgeleitet, damit Verweise auf Beiträge einen Reset
 * überstehen. Nur die Uhrzeiten richten sich nach dem Tag des Einspielens.
 */
export const SAMPLE_QUEST = 'was-ist-saechsisch';
export const SAMPLE_CLASS_LABEL = 'Klasse 6b (Beispiel)';
export const SAMPLE_CLASS_CODE = 'MUSTER';
export const SAMPLE_GALLERY_KEY = 'beispiel';

/** Kennung im Format UUIDv7, fest aus einem Namen abgeleitet */
export function stableUuid(name: string): string {
  const hex = createHash('sha256').update(`gartway-quest-beispiel:${name}`).digest('hex');
  const variant = ((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-7${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

interface Play {
  game: string;
  attempts: number;
  hints?: number;
  /** Wechsel des Vorgehens nach dem ersten Fehlversuch */
  changed?: boolean;
  /** Eingaben je Position Navigation, Protokoll, Recherche */
  inputs: [number, number, number];
}

interface SampleGroup {
  name: string;
  figure: GroupFigure;
  /** Minuten nach Beginn des Beispieltags */
  start: number;
  plays: Play[];
  /** Eine Offline-Phase in Minuten nach Beginn, mit nachgereichten Ereignissen */
  offline?: [number, number];
}

/** Fünf Gruppen mit unterschiedlichen, plausiblen Verläufen. */
export const SAMPLE_GROUPS: SampleGroup[] = [
  {
    name: 'Luchs',
    figure: 'luchs',
    start: 5,
    plays: [
      { game: 'bastei-schaetzfrage', attempts: 1, inputs: [3, 2, 2] },
      { game: 'bastei-zuordnen', attempts: 1, inputs: [4, 3, 3] },
      { game: 'bastei-puzzle', attempts: 2, changed: true, inputs: [6, 5, 4] },
      { game: 'bastei-zeitstrahl', attempts: 1, inputs: [5, 4, 4] },
      { game: 'bastei-dilemma', attempts: 1, inputs: [2, 3, 3] },
      { game: 'freiberg-schaetzfrage', attempts: 2, hints: 1, changed: true, inputs: [3, 3, 2] },
      { game: 'freiberg-dilemma', attempts: 1, inputs: [2, 2, 3] },
    ],
  },
  {
    name: 'Fischotter',
    figure: 'fischotter',
    start: 8,
    offline: [70, 96],
    plays: [
      { game: 'bastei-schaetzfrage', attempts: 2, changed: true, inputs: [2, 3, 2] },
      { game: 'bastei-zuordnen', attempts: 1, inputs: [3, 3, 4] },
      { game: 'bastei-puzzle', attempts: 1, inputs: [5, 4, 5] },
      { game: 'bastei-zeitstrahl', attempts: 2, hints: 1, changed: true, inputs: [4, 5, 3] },
      { game: 'bastei-dilemma', attempts: 1, inputs: [3, 2, 3] },
      { game: 'bautzen-schaetzfrage', attempts: 1, inputs: [2, 2, 2] },
      { game: 'bautzen-zeitstrahl', attempts: 1, inputs: [4, 3, 4] },
      { game: 'bautzen-zuordnen', attempts: 2, changed: false, inputs: [3, 4, 3] },
      { game: 'bautzen-puzzle', attempts: 1, inputs: [5, 5, 4] },
      { game: 'bautzen-dilemma', attempts: 1, inputs: [3, 3, 2] },
      { game: 'meissen-zeitstrahl', attempts: 1, inputs: [4, 4, 4] },
    ],
  },
  {
    name: 'Eisvogel',
    figure: 'eisvogel',
    start: 12,
    plays: [
      { game: 'bastei-schaetzfrage', attempts: 3, hints: 3, changed: true, inputs: [5, 1, 1] },
      { game: 'bastei-zuordnen', attempts: 2, hints: 2, changed: true, inputs: [6, 1, 2] },
      { game: 'bastei-puzzle', attempts: 3, hints: 2, changed: false, inputs: [9, 2, 1] },
    ],
  },
  {
    name: 'Feuersalamander',
    figure: 'feuersalamander',
    start: 10,
    offline: [24, 51],
    plays: [
      { game: 'freiberg-schaetzfrage', attempts: 1, inputs: [2, 2, 3] },
      { game: 'freiberg-dilemma', attempts: 1, inputs: [3, 3, 3] },
      { game: 'freiberg-zeitstrahl', attempts: 2, changed: true, inputs: [4, 4, 5] },
      { game: 'freiberg-zuordnen', attempts: 1, hints: 1, inputs: [3, 4, 3] },
      { game: 'freiberg-puzzle', attempts: 1, inputs: [5, 4, 5] },
      { game: 'bastei-schaetzfrage', attempts: 1, inputs: [2, 3, 2] },
      { game: 'bastei-zuordnen', attempts: 1, inputs: [3, 3, 3] },
      { game: 'bastei-puzzle', attempts: 1, inputs: [4, 5, 4] },
      { game: 'bastei-zeitstrahl', attempts: 1, inputs: [4, 4, 3] },
      { game: 'bastei-dilemma', attempts: 1, inputs: [2, 3, 3] },
      { game: 'meissen-zeitstrahl', attempts: 2, hints: 1, changed: true, inputs: [4, 4, 5] },
    ],
  },
  {
    name: 'Wanderfalke',
    figure: 'wanderfalke',
    start: 31,
    plays: [],
  },
];

/** Drei freigegebene Bildbeiträge, damit die Galeriewand nie leer ist. */
export const SAMPLE_CONTRIBUTIONS: Array<{
  name: string;
  group: string;
  items: string[];
  params: CollageParams;
}> = [
  {
    name: 'beitrag-fischotter',
    group: 'Fischotter',
    items: [
      'bastei-sandstein',
      'bastei-steinbogen',
      'bastei-kiefernzweig',
      'bautzen-turmfahne',
      'bautzen-osterei',
      'bautzen-strassenschild',
      'meissen-porzellanschale',
    ],
    params: { arrangement: 'circle', size: 3, mood: 'elbmorgen', seed: 1471 },
  },
  {
    name: 'beitrag-feuersalamander',
    group: 'Feuersalamander',
    items: [
      'freiberg-silberstufe',
      'freiberg-grubenlampe',
      'freiberg-schwibbogenkerze',
      'freiberg-bergmannshut',
      'freiberg-schlaegel-eisen',
      'bastei-fernglas',
      'meissen-porzellanschale',
    ],
    params: { arrangement: 'layers', size: 3, mood: 'erzgebirgsnacht', seed: 1765 },
  },
  {
    name: 'beitrag-feuersalamander-zwei',
    group: 'Feuersalamander',
    items: [
      'bastei-sandstein',
      'bastei-kletterseil',
      'bastei-steinbogen',
      'freiberg-silberstufe',
      'freiberg-schwibbogenkerze',
      'meissen-porzellanschale',
    ],
    params: { arrangement: 'mosaic', size: 4, mood: 'sandstein', seed: 1850 },
  },
];

const MINUTE = 60 * 1000;

/** Formate, in denen sich die Gruppe vor der Abgabe gemeinsam einigt (E8). */
const GROUP_DECISION = new Set(['estimate', 'dilemma']);
const APPROACHES: Record<Minigame['format'], string[]> = {
  estimate: ['slider', 'number'],
  puzzle: ['select', 'drag'],
  dilemma: ['vote'],
  timeline: ['buttons', 'drag'],
  matching: ['select'],
};

function gameIndex(pkg: ContentPackage) {
  const index = new Map<string, { placeId: string; stationId: string; game: Minigame }>();
  for (const place of pkg.places) {
    for (const station of place.stations) {
      for (const game of station.minigames) {
        index.set(game.id, { placeId: place.id, stationId: station.id, game });
      }
    }
  }
  return index;
}

/** Ereignisse eines Gruppenverlaufs, wie sie ein Gruppengerät erzeugt hätte. */
export function eventsFor(pkg: ContentPackage, entry: SampleGroup, dayStart: Date) {
  const index = gameIndex(pkg);
  const events: unknown[] = [];
  let minute = entry.start;
  const at = () => new Date(dayStart.getTime() + minute * MINUTE).toISOString();
  const base = (name: string) => ({
    id: stableUuid(`${entry.name}:${name}`),
    occurredAt: at(),
    questId: pkg.id,
  });
  const started = new Map<string, number>();
  const done = new Set<string>();
  for (const play of entry.plays) {
    const found = index.get(play.game);
    if (!found) throw new Error(`Unbekanntes Minigame im Beispiel: ${play.game}`);
    const { placeId, stationId, game } = found;
    const station = { placeId, stationId };
    if (!started.has(stationId)) {
      started.set(stationId, minute);
      events.push({ ...base(`${stationId}:E1:started`), ...station, type: 'E1', phase: 'started' });
    }
    const task = { ...station, taskId: game.id };
    const hintLevels = ['hint', 'strong_hint', 'solution_path'] as const;
    for (let hint = 0; hint < (play.hints ?? 0); hint += 1) {
      minute += 1;
      events.push({
        ...base(`${game.id}:E5:${hint}`),
        ...task,
        type: 'E5',
        level: hintLevels[hint],
      });
    }
    for (let attempt = 1; attempt < play.attempts; attempt += 1) {
      minute += 2;
      events.push({
        ...base(`${game.id}:E6:${attempt}`),
        ...task,
        type: 'E6',
        changed: attempt === 1 ? Boolean(play.changed) : false,
      });
    }
    minute += 3;
    const ways = APPROACHES[game.format];
    const steps = play.changed && ways.length > 1 ? [ways[0]!, ways[1]!] : [ways[0]!];
    events.push({ ...base(`${game.id}:E3`), ...task, type: 'E3', attempts: play.attempts });
    events.push({ ...base(`${game.id}:E4`), ...task, type: 'E4', steps });
    const [navigation, protocol, research] = play.inputs;
    events.push({
      ...base(`${game.id}:E7`),
      ...task,
      type: 'E7',
      inputs: { navigation, protocol, research },
    });
    if (GROUP_DECISION.has(game.format)) {
      events.push({ ...base(`${game.id}:E8`), ...task, type: 'E8', used: true });
    }
    done.add(game.id);
    const stationGames = pkg.places
      .find((place) => place.id === placeId)!
      .stations.find((s) => s.id === stationId)!.minigames;
    if (stationGames.every((g) => done.has(g.id))) {
      const seconds = (minute - started.get(stationId)!) * 60 - 45;
      events.push({ ...base(`${stationId}:E9`), ...station, type: 'E9', activeSeconds: seconds });
      events.push({ ...base(`${stationId}:E2`), ...station, type: 'E2', status: 'completed' });
      events.push({
        ...base(`${stationId}:E1:completed`),
        ...station,
        type: 'E1',
        phase: 'completed',
      });
    }
    minute += 2;
  }
  if (entry.offline) {
    const [from, until] = entry.offline;
    const queued = events.filter((event) => {
      const time = Date.parse((event as { occurredAt: string }).occurredAt);
      return (
        time >= dayStart.getTime() + from * MINUTE && time <= dayStart.getTime() + until * MINUTE
      );
    }).length;
    events.push({
      id: stableUuid(`${entry.name}:E10`),
      occurredAt: new Date(dayStart.getTime() + (until + 1) * MINUTE).toISOString(),
      questId: pkg.id,
      type: 'E10',
      offlineFrom: new Date(dayStart.getTime() + from * MINUTE).toISOString(),
      offlineUntil: new Date(dayStart.getTime() + until * MINUTE).toISOString(),
      queuedEvents: queued,
    });
  }
  return events.map((event) => groupEventSchema.parse(event));
}

/** Beginn des Beispieltags: gestern, 8 Uhr mitteleuropäischer Zeit */
export function sampleDayStart(now: Date): Date {
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1, 7));
  return day;
}

/**
 * Spielt die Beispielklasse neu ein. Ein vorhandener Stand wird vorher
 * vollständig entfernt, Besucherkopien bleiben unberührt.
 */
export async function seedSample(db: Database, catalog: ContentCatalog, now = new Date()) {
  const pkg = catalog.get(SAMPLE_QUEST);
  if (!pkg) throw new Error(`Inhaltspaket ${SAMPLE_QUEST} fehlt.`);
  const dayStart = sampleDayStart(now);
  const ids = {
    teacher: stableUuid('lehrkraft'),
    workspace: stableUuid('mandant'),
    class: stableUuid('klasse-6b'),
  };
  await db.transaction(async (tx) => {
    const old = await tx
      .select({ id: workspace.id })
      .from(workspace)
      .where(eq(workspace.kind, 'sample'));
    if (old.length > 0) {
      await tx.delete(workspace).where(
        inArray(
          workspace.id,
          old.map((row) => row.id),
        ),
      );
    }
    await tx.delete(teacher).where(eq(teacher.id, ids.teacher));
    await tx
      .insert(teacher)
      .values({ id: ids.teacher, provider: 'demo', subject: 'beispiel-lehrkraft' });
    await tx.insert(workspace).values({
      id: ids.workspace,
      kind: 'sample',
      readOnly: true,
      ownerId: ids.teacher,
      galleryKey: SAMPLE_GALLERY_KEY,
    });
    await tx.insert(classSession).values({
      id: ids.class,
      workspaceId: ids.workspace,
      teacherId: ids.teacher,
      label: SAMPLE_CLASS_LABEL,
      coreTargetGroup: true,
      consentConfirmedAt: dayStart,
      classCode: SAMPLE_CLASS_CODE,
      workshopMode: false,
      timeBudget: 'project_day',
      createdAt: new Date(dayStart.getTime() - 60 * MINUTE),
      expiresAt: new Date(now.getTime() + 365 * 24 * 60 * MINUTE),
    });
    await tx.insert(questRelease).values(
      pkg.places.map((place) => ({
        classSessionId: ids.class,
        questId: pkg.id,
        placeId: place.id,
        classroomVariant: false,
        releasedAt: dayStart,
      })),
    );
    const groupIds = new Map<string, string>();
    for (const [order, entry] of SAMPLE_GROUPS.entries()) {
      const id = stableUuid(`gruppe:${entry.name}`);
      groupIds.set(entry.name, id);
      await tx.insert(group).values({
        id,
        classSessionId: ids.class,
        name: entry.name,
        figure: entry.figure,
        // Das Beispiel zeigt Gruppen als angemeldet, ein Gerät hat es aber nie gegeben.
        accessTokenHash: createHash('sha256').update(`beispiel-ohne-geraet:${id}`).digest('hex'),
        joinedAt: new Date(dayStart.getTime() + entry.start * MINUTE),
        accessExpiresAt: new Date(now.getTime() + 365 * 24 * 60 * MINUTE),
        createdAt: new Date(dayStart.getTime() - (60 - order) * MINUTE),
      });
      const events = eventsFor(pkg, entry, dayStart);
      if (events.length > 0) {
        await tx.insert(groupEvent).values(
          events.map((event) => {
            const columns = eventColumns(event);
            return {
              ...columns,
              occurredAt: new Date(columns.occurredAt),
              groupId: id,
              classSessionId: ids.class,
              receivedAt: new Date(columns.occurredAt),
            };
          }),
        );
      }
    }
    for (const [order, entry] of SAMPLE_CONTRIBUTIONS.entries()) {
      const id = stableUuid(entry.name);
      const createdAt = new Date(dayStart.getTime() + (150 + order * 9) * MINUTE);
      await tx.insert(imageContribution).values({
        id,
        groupId: groupIds.get(entry.group)!,
        classSessionId: ids.class,
        questId: pkg.id,
        itemIds: [...entry.items].sort(),
        params: entry.params,
        contentVersion: pkg.version,
        graphicsVersion: GRAPHICS_VERSION,
        rendererVersion: RENDERER_VERSION,
        createdAt,
      });
      await tx.insert(releaseDecision).values({
        id: stableUuid(`${entry.name}:freigabe`),
        contributionId: id,
        decision: 'released',
        teacherId: ids.teacher,
        decidedAt: new Date(createdAt.getTime() + 20 * MINUTE),
      });
    }
  });
  return ids;
}
