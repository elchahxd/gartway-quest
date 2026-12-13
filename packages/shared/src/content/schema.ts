import { z } from 'zod';
import { contentId } from '../events/schema.ts';

/**
 * Inhaltsformat. Ebenen: Quest, Ort, Station, Minigame, Item, Text.
 * Jeder Text hat eine Standardfassung und eine Fassung in einfacher Sprache,
 * jedes Bild einen Alternativtext in beiden Fassungen. Eine Wendung in einer
 * anderen Sprache steht im Text als `[Dobry dźeń]{lang=hsb}` (`language.ts`).
 */
export const CONTENT_FORMAT_VERSION = 1;

export const text = z
  .strictObject({
    standard: z.string().trim().min(1).describe('Standardfassung'),
    plain: z.string().trim().min(1).describe('Fassung in einfacher Sprache'),
  })
  .describe(
    'Text in zwei Sprachfassungen. Eine Wendung in einer anderen Sprache steht als „[Dobry dźeń]{lang=hsb}“ im Text, in Einführungen, Aufgaben, Rückmeldungen, Erklärungen, Hilfen, im Dilemma und in Beschreibungen von Items.',
  );
export type Text = z.infer<typeof text>;

/** Sprachkennung nach BCP 47 für Begriffe in einer anderen Sprache (WCAG 3.1.2) */
export const languageTag = z
  .string()
  .regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, 'Sprachkennung nach BCP 47, etwa „hsb“')
  .describe('Sprachkennung nach BCP 47');

export const image = z
  .strictObject({
    slot: contentId.describe('Bildstelle aus dem Illustrations-Manifest'),
    alt: text.describe('Alternativtext in beiden Fassungen'),
  })
  .describe('Bild mit Alternativtext');
export type Image = z.infer<typeof image>;

/** Stufenfolge der Kompetenzen, von „Einblick gewinnen“ bis „Gestalten“. */
export const COMPETENCE_LEVELS = [
  'insight',
  'knowledge',
  'application',
  'judgement',
  'creation',
] as const;
export type CompetenceLevel = (typeof COMPETENCE_LEVELS)[number];
export const COMPETENCE_LEVEL_NAMES: Record<CompetenceLevel, string> = {
  insight: 'Einblick gewinnen',
  knowledge: 'Kennen',
  application: 'Anwenden',
  judgement: 'Beurteilen und sich positionieren',
  creation: 'Gestalten',
};

export const learningGoal = z.strictObject({
  level: z.enum(COMPETENCE_LEVELS),
  text,
});

export const HINT_LEVELS = ['hint', 'strong_hint', 'solution_path'] as const;
export const hint = z.strictObject({ level: z.enum(HINT_LEVELS), text });

export const FORMATS = ['estimate', 'puzzle', 'dilemma', 'timeline', 'matching'] as const;
export type Format = (typeof FORMATS)[number];
export const FORMAT_NAMES: Record<Format, string> = {
  estimate: 'Schätzfrage',
  puzzle: 'Puzzle',
  dilemma: 'Dilemma-Entscheidung',
  timeline: 'Zeitstrahl',
  matching: 'Zuordnen',
};

const minigameBase = {
  id: contentId,
  title: text,
  prompt: text.describe('Aufgabe, wie die Gruppe sie liest'),
  learningGoal,
  /** Das Item, das dieses Minigame bringt. Vorher sichtbar, nie zufällig. */
  itemId: contentId,
  /** Sachaussagen, auf denen das Minigame beruht. Jede hat zwei Quellen. */
  factIds: z.array(contentId),
  feedback: z.strictObject({
    success: text.describe('Rückmeldung nach dem Lösen, ermutigend'),
    retry: text.describe('Rückmeldung nach einem Fehlversuch, nie beschämend'),
  }),
  explanation: text.describe('Erklärung bei der Auflösung'),
};

/** Gestufte Hilfen: Hinweis, starker Hinweis, Lösungsweg. */
const hints = z
  .array(hint)
  .length(3)
  .refine((list) => list.every((entry, index) => entry.level === HINT_LEVELS[index]), {
    message: 'Hilfen stehen in der Reihenfolge Hinweis, starker Hinweis, Lösungsweg.',
  });

export const estimateGame = z
  .strictObject({
    ...minigameBase,
    format: z.literal('estimate'),
    hints,
    unit: text.describe('Einheit, etwa Meter'),
    min: z.number(),
    max: z.number(),
    step: z.number().positive(),
    start: z.number().describe('Startwert des Reglers'),
    answer: z.number(),
    /** Abstand, ab dem eine Schätzung als gut gilt. */
    tolerance: z.number().nonnegative(),
  })
  .refine((g) => g.min < g.max && g.answer >= g.min && g.answer <= g.max, {
    message: 'Die Lösung liegt außerhalb des Reglers.',
  })
  .refine((g) => g.start >= g.min && g.start <= g.max, {
    message: 'Der Startwert liegt außerhalb des Reglers.',
  });

export const puzzleGame = z
  .strictObject({
    ...minigameBase,
    format: z.literal('puzzle'),
    hints,
    image,
    columns: z.int().min(2).max(4),
    rows: z.int().min(2).max(4),
    /** Beschreibung jedes Teils in der richtigen Reihenfolge, für Screenreader. */
    pieces: z.array(text),
    /** Feste Startanordnung als Liste der Teilnummern, nie zufällig. */
    startOrder: z.array(z.int().min(0)),
  })
  .refine((g) => g.pieces.length === g.columns * g.rows, {
    message: 'Die Zahl der Teile passt nicht zu Spalten und Zeilen.',
  })
  .refine(
    (g) =>
      g.startOrder.length === g.pieces.length &&
      [...g.startOrder].sort((a, b) => a - b).every((value, index) => value === index) &&
      g.startOrder.some((value, index) => value !== index),
    { message: 'Die Startanordnung muss jedes Teil genau einmal enthalten und gemischt sein.' },
  );

export const dilemmaGame = z.strictObject({
  ...minigameBase,
  format: z.literal('dilemma'),
  /** Ein Dilemma hat keine richtige Antwort, Hilfen helfen beim Abwägen. */
  hints,
  situation: text,
  options: z
    .array(
      z.strictObject({
        id: contentId,
        title: text,
        consequences: text.describe('Folgen der Wahl'),
        encounter: text.describe('Welche Begegnung diese Wahl ermöglicht'),
        perspectives: z
          .array(z.strictObject({ who: text, view: text }))
          .min(2)
          .describe('Sichtweisen verschiedener Beteiligter'),
      }),
    )
    .min(2)
    .max(3),
});

export const timelineGame = z
  .strictObject({
    ...minigameBase,
    format: z.literal('timeline'),
    hints,
    cards: z
      .array(
        z.strictObject({
          id: contentId,
          label: text,
          /** Jahr zum Sortieren, bei Erdzeitaltern negativ in Jahren. */
          year: z.int(),
          display: text.describe('Angezeigte Zeitangabe, etwa „1850/51“'),
          factId: contentId,
        }),
      )
      .min(3)
      .max(6),
    /** Feste Startanordnung als Liste der Kartenkennungen. */
    startOrder: z.array(contentId),
  })
  .refine(
    (g) =>
      g.startOrder.length === g.cards.length &&
      new Set(g.startOrder).size === g.cards.length &&
      g.startOrder.every((cardId) => g.cards.some((card) => card.id === cardId)),
    { message: 'Die Startanordnung muss jede Karte genau einmal enthalten.' },
  )
  .refine(
    (g) => {
      const sorted = [...g.cards].sort((a, b) => a.year - b.year).map((card) => card.id);
      return g.startOrder.some((cardId, index) => cardId !== sorted[index]);
    },
    { message: 'Die Startanordnung darf nicht schon die Lösung sein.' },
  )
  .refine((g) => new Set(g.cards.map((card) => card.year)).size === g.cards.length, {
    message: 'Zwei Karten haben dasselbe Jahr, die Reihenfolge wäre nicht eindeutig.',
  });

export const matchingGame = z
  .strictObject({
    ...minigameBase,
    format: z.literal('matching'),
    hints,
    leftHeading: text,
    rightHeading: text,
    leftLanguage: languageTag
      .optional()
      .describe('Sprache der linken Begriffe, wenn sie nicht Deutsch ist, etwa „hsb“'),
    rightLanguage: languageTag
      .optional()
      .describe('Sprache der rechten Begriffe, wenn sie nicht Deutsch ist, etwa „hsb“'),
    left: z
      .array(z.strictObject({ id: contentId, label: text }))
      .min(3)
      .max(6),
    right: z
      .array(z.strictObject({ id: contentId, label: text }))
      .min(3)
      .max(6),
    pairs: z.array(z.tuple([contentId, contentId])),
  })
  .refine(
    (g) =>
      g.pairs.length === g.left.length &&
      g.left.length === g.right.length &&
      new Set(g.pairs.map(([l]) => l)).size === g.left.length &&
      new Set(g.pairs.map(([, r]) => r)).size === g.right.length &&
      g.pairs.every(
        ([l, r]) =>
          g.left.some((entry) => entry.id === l) && g.right.some((entry) => entry.id === r),
      ),
    { message: 'Jedes Element links gehört zu genau einem Element rechts.' },
  );

export const minigame = z.discriminatedUnion('format', [
  estimateGame,
  puzzleGame,
  dilemmaGame,
  timelineGame,
  matchingGame,
]);
export type Minigame = z.infer<typeof minigame>;

export const station = z.strictObject({
  id: contentId,
  title: text,
  intro: text,
  minigames: z.array(minigame).min(1),
});
export type Station = z.infer<typeof station>;

export const place = z.strictObject({
  id: contentId,
  name: z.string().min(1),
  region: z.string().min(1),
  kind: z.enum(['place', 'final']),
  /** Perspektive des Sachunterrichts oder Lernbereich, etwa „Natur und Kultur“. */
  perspective: text,
  intro: text,
  scene: image,
  /** Mittelpunkt des Ortes. Die Position des Geräts verlässt das Gerät nie. */
  coordinates: z.strictObject({
    lat: z.number().min(47).max(55),
    lon: z.number().min(5).max(16),
  }),
  radiusMeters: z.int().min(20).max(5000),
  qrId: z.string().regex(/^gq-[a-z0-9-]{3,40}$/),
  classroomVariant: text.describe('So läuft der Ort im Klassenzimmer'),
  stations: z.array(station).min(1),
});
export type Place = z.infer<typeof place>;

export const item = z.strictObject({
  id: contentId,
  placeId: contentId,
  name: text,
  description: text,
  image,
  /** Sachaussagen, auf denen die Beschreibung beruht. */
  factIds: z.array(contentId).default([]),
});
export type Item = z.infer<typeof item>;

export const source = z.strictObject({
  id: contentId,
  publisher: z.string().min(1),
  title: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  accessed: z.iso.date(),
});
export type Source = z.infer<typeof source>;

export const fact = z.strictObject({
  id: contentId,
  /** `legend` kennzeichnet eine Sage. Sie erscheint nur ausdrücklich als Sage. */
  kind: z.enum(['fact', 'legend']).default('fact'),
  statement: z.string().min(1),
  sourceIds: z.array(contentId).min(2),
});
export type Fact = z.infer<typeof fact>;

export const timeBudget = z.strictObject({
  id: z.enum(['lesson', 'project_day', 'excursion']),
  title: text,
  minutes: z.int().positive(),
  description: text,
  schedule: z.array(z.strictObject({ minutes: z.int().positive(), activity: text })).min(2),
});
export type TimeBudget = z.infer<typeof timeBudget>;

export const contentPackage = z.strictObject({
  formatVersion: z.literal(CONTENT_FORMAT_VERSION),
  id: contentId,
  /** Version des Inhaltspakets, wird mit jedem Bildbeitrag gespeichert. */
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  title: text,
  guidingQuestion: text,
  sampleNotice: text.describe('Kennzeichnung im Ortsprofil'),
  places: z.array(place).min(1),
  items: z.array(item).min(1),
  facts: z.array(fact),
  sources: z.array(source),
  timeBudgets: z.array(timeBudget),
});
export type ContentPackage = z.infer<typeof contentPackage>;

/** Alle Minigames eines Pakets mit Ort und Station. */
export function allMinigames(pkg: ContentPackage) {
  return pkg.places.flatMap((p) =>
    p.stations.flatMap((s) => s.minigames.map((game) => ({ place: p, station: s, game }))),
  );
}
