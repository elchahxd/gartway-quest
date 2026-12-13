import { z } from 'zod';
import { brokenLanguageMarkup, hasLanguageMarkup, unmarkedSorbian } from './language.ts';
import {
  allMinigames,
  contentPackage,
  FORMAT_NAMES,
  FORMATS,
  type ContentPackage,
  type Text,
} from './schema.ts';

export interface Finding {
  path: string;
  message: string;
}

export interface ValidationOptions {
  /** Bekannte Bildstellen aus dem Illustrations-Manifest. Ohne Angabe wird nicht geprüft. */
  knownSlots?: ReadonlySet<string>;
}

/** Zeichen, die in Texten nicht vorkommen sollen (Sprachregeln der Inhalte). */
const FORBIDDEN_PUNCTUATION: Array<[RegExp, string]> = [
  [/;/, 'Semikolon'],
  [/\s[–—]\s/, 'Gedankenstrich'],
  [/\s-\s/, 'Bindestrich als Gedankenstrich'],
];

/**
 * Lagewörter in der Beschreibung eines Puzzleteils. Eine Lage im Bild verriete
 * mit Screenreader die Lösung, die Sehende erst durch Hinsehen finden.
 */
const PIECE_POSITION = /\b(oben|unten|links|rechts|mitte)\b/i;

/**
 * Texte, in denen eine Sprachauszeichnung stehen darf. Die App zeigt sie als
 * Fließtext mit `<span lang>`. Titel, Namen, Lernziele, Einheiten und
 * Alternativtexte erscheinen auch in Namen von Schaltflächen, in Attributen oder
 * im Lehrkräftebereich, dort ginge die Sprache verloren.
 */
const MARKUP_ALLOWED = new RegExp(
  [
    String.raw`^places\[\d+\]\.(intro|classroomVariant)$`,
    String.raw`^places\[\d+\]\.stations\[\d+\]\.intro$`,
    String.raw`\.minigames\[\d+\]\.(prompt|explanation|situation|feedback\.(success|retry)|hints\[\d+\]\.text)$`,
    String.raw`\.options\[\d+\]\.(consequences|encounter|perspectives\[\d+\]\.(who|view))$`,
    String.raw`^items\[\d+\]\.description$`,
  ].join('|'),
);

/** Pfade der Begriffe beim Zuordnen, deren Spalte eine eigene Sprache hat */
function labelsWithLanguage(pkg: ContentPackage): Set<string> {
  const paths = new Set<string>();
  pkg.places.forEach((p, placeIndex) =>
    p.stations.forEach((s, stationIndex) =>
      s.minigames.forEach((game, gameIndex) => {
        if (game.format !== 'matching') return;
        const base = `places[${placeIndex}].stations[${stationIndex}].minigames[${gameIndex}]`;
        for (const side of ['left', 'right'] as const) {
          const lang = side === 'left' ? game.leftLanguage : game.rightLanguage;
          if (!lang || /^de(-|$)/i.test(lang)) continue;
          game[side].forEach((_, index) => paths.add(`${base}.${side}[${index}].label`));
        }
      }),
    ),
  );
  return paths;
}

function isText(value: unknown): value is Text {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const keys = Object.keys(value).sort();
  return keys.length === 2 && keys[0] === 'plain' && keys[1] === 'standard';
}

/** Alle Texte mit ihrem Pfad im Paket. */
export function collectTexts(value: unknown, path = ''): Array<{ path: string; text: Text }> {
  if (isText(value)) return [{ path, text: value }];
  if (Array.isArray(value))
    return value.flatMap((entry, index) => collectTexts(entry, `${path}[${index}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, entry]) =>
      collectTexts(entry, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const result = new Set<string>();
  for (const id of ids) (seen.has(id) ? result : seen).add(id);
  return [...result];
}

/**
 * Prüft ein Inhaltspaket über das Schema hinaus: Vollständigkeit, Verweise,
 * Quellen, Formate je Ort, Zeitbudgets und Sprachregeln.
 */
export function validateContent(input: unknown, options: ValidationOptions = {}): Finding[] {
  const parsed = contentPackage.safeParse(input);
  if (!parsed.success) {
    return parsed.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
  }
  return checkSemantics(parsed.data, options);
}

function checkSemantics(pkg: ContentPackage, options: ValidationOptions): Finding[] {
  const findings: Finding[] = [];
  const report = (path: string, message: string) => findings.push({ path, message });
  const games = allMinigames(pkg);

  for (const [label, ids] of [
    ['Ort', pkg.places.map((p) => p.id)],
    ['Station', pkg.places.flatMap((p) => p.stations.map((s) => s.id))],
    ['Minigame', games.map(({ game }) => game.id)],
    ['Item', pkg.items.map((i) => i.id)],
    ['Sachaussage', pkg.facts.map((f) => f.id)],
    ['Quelle', pkg.sources.map((s) => s.id)],
    ['QR-Kennung', pkg.places.map((p) => p.qrId)],
  ] as const) {
    for (const id of duplicates([...ids])) report(label, `Kennung doppelt vergeben: ${id}`);
  }

  const finals = pkg.places.filter((p) => p.kind === 'final');
  if (finals.length > 1) report('places', 'Es gibt mehr als eine finale Quest.');

  for (const p of pkg.places.filter((entry) => entry.kind === 'place')) {
    const formats = p.stations.flatMap((s) => s.minigames.map((game) => game.format));
    for (const format of FORMATS) {
      const count = formats.filter((entry) => entry === format).length;
      if (count !== 1) {
        report(
          `places.${p.id}`,
          `Format ${FORMAT_NAMES[format]} kommt ${count}-mal vor, erwartet genau einmal.`,
        );
      }
    }
  }

  const items = new Map(pkg.items.map((entry) => [entry.id, entry]));
  const awarded = new Map<string, string>();
  for (const { place: p, game } of games) {
    const path = `places.${p.id}.${game.id}`;
    const reward = items.get(game.itemId);
    if (!reward) report(path, `Item ${game.itemId} fehlt in der Itemliste.`);
    else if (reward.placeId !== p.id)
      report(path, `Item ${game.itemId} gehört zu ${reward.placeId}, nicht zu ${p.id}.`);
    const earlier = awarded.get(game.itemId);
    if (earlier) report(path, `Item ${game.itemId} wird schon von ${earlier} vergeben.`);
    awarded.set(game.itemId, game.id);
  }
  for (const entry of pkg.items) {
    if (!awarded.has(entry.id)) report(`items.${entry.id}`, 'Kein Minigame vergibt dieses Item.');
    if (!pkg.places.some((p) => p.id === entry.placeId))
      report(`items.${entry.id}`, `Ort ${entry.placeId} fehlt.`);
  }

  const facts = new Map(pkg.facts.map((entry) => [entry.id, entry]));
  const sources = new Set(pkg.sources.map((entry) => entry.id));
  const usedFacts = new Set<string>();
  for (const { place: p, game } of games) {
    const path = `places.${p.id}.${game.id}`;
    const referenced = [
      ...game.factIds,
      ...(game.format === 'timeline' ? game.cards.map((c) => c.factId) : []),
    ];
    for (const factId of referenced) {
      usedFacts.add(factId);
      const found = facts.get(factId);
      if (!found) {
        report(path, `Sachaussage ${factId} fehlt.`);
        continue;
      }
      if (found.kind === 'legend') {
        for (const field of ['prompt', 'explanation'] as const) {
          for (const version of ['standard', 'plain'] as const) {
            if (!/\bSage\b/.test(game[field][version])) {
              report(
                `${path}.${field}.${version}`,
                `Die Sage ${factId} muss im Text ausdrücklich als Sage erscheinen.`,
              );
            }
          }
        }
      }
    }
  }
  for (const entry of pkg.items) {
    for (const factId of entry.factIds) {
      usedFacts.add(factId);
      if (!facts.has(factId)) report(`items.${entry.id}`, `Sachaussage ${factId} fehlt.`);
    }
  }
  const usedSources = new Set<string>();
  for (const entry of pkg.facts) {
    if (!usedFacts.has(entry.id))
      report(`facts.${entry.id}`, 'Sachaussage wird in keinem Minigame genutzt.');
    for (const sourceId of entry.sourceIds) {
      usedSources.add(sourceId);
      if (!sources.has(sourceId)) report(`facts.${entry.id}`, `Quelle ${sourceId} fehlt.`);
    }
    if (new Set(entry.sourceIds).size < 2)
      report(`facts.${entry.id}`, 'Es braucht zwei verschiedene Quellen.');
  }
  for (const entry of pkg.sources) {
    if (!usedSources.has(entry.id))
      report(`sources.${entry.id}`, 'Quelle wird von keiner Sachaussage genutzt.');
  }

  for (const budget of pkg.timeBudgets) {
    const sum = budget.schedule.reduce((total, step) => total + step.minutes, 0);
    if (sum !== budget.minutes) {
      report(
        `timeBudgets.${budget.id}`,
        `Der Ablauf ergibt ${sum} Minuten, angegeben sind ${budget.minutes}.`,
      );
    }
  }
  const lesson = pkg.timeBudgets.find((budget) => budget.id === 'lesson');
  if (lesson && lesson.minutes !== 45)
    report('timeBudgets.lesson', 'Eine Unterrichtsstunde hat 45 Minuten.');

  if (options.knownSlots) {
    const slots = [
      ...pkg.places.map((p) => ({ path: `places.${p.id}.scene`, slot: p.scene.slot })),
      ...pkg.items.map((entry) => ({ path: `items.${entry.id}.image`, slot: entry.image.slot })),
      ...games.flatMap(({ place: p, game }) =>
        game.format === 'puzzle'
          ? [{ path: `places.${p.id}.${game.id}.image`, slot: game.image.slot }]
          : [],
      ),
    ];
    for (const { path, slot } of slots) {
      if (!options.knownSlots.has(slot)) report(path, `Bildstelle ${slot} fehlt im Manifest.`);
    }
  }

  // Teilbeschreibungen eines Puzzles nennen nur den Bildinhalt, und jedes Teil
  // ist auch ohne Bild von den anderen zu unterscheiden.
  for (const { place: p, game } of games) {
    if (game.format !== 'puzzle') continue;
    const path = `places.${p.id}.${game.id}.pieces`;
    for (const version of ['standard', 'plain'] as const) {
      const texts = game.pieces.map((piece) => piece[version]);
      for (const [index, text] of texts.entries()) {
        if (PIECE_POSITION.test(text))
          report(
            `${path}.${index}.${version}`,
            `Die Beschreibung nennt eine Lage im Bild: „${text}“`,
          );
      }
      for (const text of duplicates(texts))
        report(`${path}.${version}`, `Zwei Teile haben dieselbe Beschreibung: „${text}“`);
    }
  }

  for (const { path, text } of collectTexts(pkg)) {
    for (const version of ['standard', 'plain'] as const) {
      for (const [pattern, name] of FORBIDDEN_PUNCTUATION) {
        if (pattern.test(text[version]))
          report(`${path}.${version}`, `${name} im Text: „${text[version]}“`);
      }
    }
  }

  // Sprache von Teilen (WCAG 3.1.2): obersorbische Wendungen sind ausgezeichnet
  const columns = labelsWithLanguage(pkg);
  for (const { path, text } of collectTexts(pkg)) {
    for (const version of ['standard', 'plain'] as const) {
      const value = text[version];
      const where = `${path}.${version}`;
      if (brokenLanguageMarkup(value)) {
        report(
          where,
          `Sprachauszeichnung unvollständig: „${value}“. Erwartet wird etwa „[Dobry dźeń]{lang=hsb}“.`,
        );
      }
      if (hasLanguageMarkup(value) && !MARKUP_ALLOWED.test(path)) {
        report(
          where,
          `Sprachauszeichnung ist hier nicht vorgesehen, der Text erscheint auch in Namen, Attributen oder im Lehrkräftebereich: „${value}“`,
        );
      }
      if (columns.has(path)) continue;
      const words = unmarkedSorbian(value);
      if (words.length > 0) {
        report(
          where,
          `Obersorbisch ohne Sprachauszeichnung: ${words.join(', ')}. Auszeichnen als „[Wendung]{lang=hsb}“.`,
        );
      }
    }
  }
  return findings;
}

/** Einzelne Dateien eines Inhaltspakets, wie sie in `content/<paket>/` liegen. */
export const questFile = contentPackage
  .omit({ places: true, items: true, facts: true, sources: true })
  .extend({ placeOrder: z.array(z.string()).min(1) });
export const itemsFile = z.strictObject({ items: z.array(z.unknown()) });
export const factsFile = z.strictObject({
  facts: z.array(z.unknown()),
  sources: z.array(z.unknown()),
});

/**
 * Setzt ein Paket aus seinen Dateien zusammen. Die Orte stehen in der
 * Reihenfolge aus `quest.json`. Das Ergebnis wird danach mit
 * `validateContent` geprüft.
 */
export function assemblePackage(files: {
  quest: unknown;
  items: unknown;
  facts: unknown;
  places: Record<string, unknown>;
}): { pkg: unknown; findings: Finding[] } {
  const findings: Finding[] = [];
  const quest = questFile.safeParse(files.quest);
  const items = itemsFile.safeParse(files.items);
  const facts = factsFile.safeParse(files.facts);
  for (const [name, result] of [
    ['quest.json', quest],
    ['items.json', items],
    ['facts.json', facts],
  ] as const) {
    if (!result.success) {
      for (const issue of result.error.issues)
        findings.push({ path: `${name}:${issue.path.join('.')}`, message: issue.message });
    }
  }
  if (!quest.success || !items.success || !facts.success) return { pkg: undefined, findings };
  const { placeOrder, ...meta } = quest.data;
  for (const placeId of placeOrder) {
    if (!(placeId in files.places))
      findings.push({
        path: 'quest.json:placeOrder',
        message: `Datei places/${placeId}.json fehlt.`,
      });
  }
  for (const placeId of Object.keys(files.places)) {
    if (!placeOrder.includes(placeId))
      findings.push({ path: `places/${placeId}.json`, message: 'Ort fehlt in placeOrder.' });
  }
  const pkg = {
    ...meta,
    places: placeOrder.filter((id) => id in files.places).map((id) => files.places[id]),
    items: items.data.items,
    facts: facts.data.facts,
    sources: facts.data.sources,
  };
  return { pkg, findings };
}
