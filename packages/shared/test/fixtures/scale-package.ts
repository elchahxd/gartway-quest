/**
 * Rein technisches Inhaltspaket mit 15 Orten und 75 Aufgaben aus
 * Platzhalterdaten. Es liegt nur im Testverzeichnis und belegt, dass Format,
 * Prüfung, Karte, Motor und Vorladen mit mehr als drei Orten funktionieren.
 *
 * Die Lagen sind die echter sächsischer Städte, damit die Karte eine
 * realistische Verteilung bekommt: weit gestreut im Westen, dicht um Dresden
 * (Freital, Radebeul, Pirna) und paarweise nah (Riesa und Oschatz).
 */
const LOCATIONS = [
  { lat: 51.3397, lon: 12.3731 }, // Leipzig
  { lat: 51.5603, lon: 13.0054 }, // Torgau
  { lat: 51.3081, lon: 13.2939 }, // Riesa
  { lat: 51.3003, lon: 13.1072 }, // Oschatz
  { lat: 51.2384, lon: 12.7253 }, // Grimma
  { lat: 51.1219, lon: 13.1118 }, // Döbeln
  { lat: 50.8333, lon: 12.9167 }, // Chemnitz
  { lat: 50.7184, lon: 12.4964 }, // Zwickau
  { lat: 50.4953, lon: 12.1381 }, // Plauen
  { lat: 50.5797, lon: 13.0028 }, // Annaberg-Buchholz
  { lat: 51.0014, lon: 13.6504 }, // Freital
  { lat: 51.1065, lon: 13.6605 }, // Radebeul
  { lat: 50.9623, lon: 13.9402 }, // Pirna
  { lat: 51.4371, lon: 14.2486 }, // Hoyerswerda
  { lat: 51.1528, lon: 14.9873 }, // Görlitz
] as const;
const PLACE_COUNT = LOCATIONS.length;

const t = (value: string) => ({ standard: value, plain: value });

function hints(prefix: string) {
  return [
    { level: 'hint', text: t(`${prefix} Hinweis.`) },
    { level: 'strong_hint', text: t(`${prefix} Starker Hinweis.`) },
    { level: 'solution_path', text: t(`${prefix} Lösungsweg.`) },
  ];
}

function base(placeId: string, index: number, format: string) {
  const id = `${placeId}-${format}`;
  return {
    id,
    format,
    title: t(`Platzhalter ${format} ${index}`),
    prompt: t(`Aufgabe ${format} am Platzhalterort ${index}.`),
    learningGoal: { level: 'knowledge', text: t('Platzhalter für ein Lernziel.') },
    itemId: `${id}-item`,
    factIds: [`${placeId}-fakt`],
    feedback: { success: t('Gelöst.'), retry: t('Noch einmal versuchen.') },
    explanation: t('Platzhalter für eine Erklärung.'),
    hints: hints(id),
  };
}

function minigames(placeId: string, index: number) {
  return [
    {
      ...base(placeId, index, 'estimate'),
      unit: t('Meter'),
      min: 0,
      max: 500,
      step: 1,
      start: 100,
      answer: 100 + index * 10,
      tolerance: 20,
    },
    {
      ...base(placeId, index, 'puzzle'),
      image: { slot: `${placeId}-szene`, alt: t('Platzhalterbild.') },
      columns: 3,
      rows: 2,
      pieces: Array.from({ length: 6 }, (_, piece) => t(`Teil ${piece + 1}.`)),
      startOrder: [5, 3, 1, 0, 2, 4],
    },
    {
      ...base(placeId, index, 'dilemma'),
      situation: t('Platzhalter für eine Lage.'),
      options: ['a', 'b'].map((option) => ({
        id: `wahl-${option}`,
        title: t(`Möglichkeit ${option}`),
        consequences: t('Platzhalter für Folgen.'),
        encounter: t('Platzhalter für eine Begegnung.'),
        perspectives: [
          { who: t('Eine Seite'), view: t('Eine Sicht.') },
          { who: t('Andere Seite'), view: t('Andere Sicht.') },
        ],
      })),
    },
    {
      ...base(placeId, index, 'timeline'),
      cards: [1, 2, 3, 4].map((card) => ({
        id: `karte-${card}`,
        label: t(`Ereignis ${card}`),
        year: 1800 + card * 50,
        display: t(String(1800 + card * 50)),
        factId: `${placeId}-fakt`,
      })),
      startOrder: ['karte-3', 'karte-1', 'karte-4', 'karte-2'],
    },
    {
      ...base(placeId, index, 'matching'),
      leftHeading: t('Links'),
      rightHeading: t('Rechts'),
      left: [1, 2, 3].map((n) => ({ id: `l-${n}`, label: t(`Links ${n}`) })),
      right: [1, 2, 3].map((n) => ({ id: `r-${n}`, label: t(`Rechts ${n}`) })),
      pairs: [1, 2, 3].map((n) => [`l-${n}`, `r-${n}`]),
    },
  ];
}

/** `id` ersetzt die Kennung der Quest, etwa um das Paket einer Instanz zu ersetzen. */
export function createScalePackageFiles(id = 'skalierung') {
  const places: Record<string, unknown> = {};
  const items: unknown[] = [];
  const facts: unknown[] = [];
  for (let index = 1; index <= PLACE_COUNT; index++) {
    const id = `platzhalter-${index}`;
    const games = minigames(id, index);
    places[id] = {
      id,
      name: `Platzhalterort ${index}`,
      region: 'Platzhalterregion',
      kind: 'place',
      perspective: t('Platzhalter'),
      intro: t('Platzhalter für eine Einführung.'),
      scene: { slot: `${id}-szene`, alt: t('Platzhalterbild.') },
      coordinates: LOCATIONS[index - 1],
      radiusMeters: 150,
      qrId: `gq-${id}`,
      classroomVariant: t('Platzhalter für die Klassenzimmer-Variante.'),
      stations: [
        {
          id: `${id}-station-a`,
          title: t('Station A'),
          intro: t('Einführung A.'),
          minigames: games.slice(0, 3),
        },
        {
          id: `${id}-station-b`,
          title: t('Station B'),
          intro: t('Einführung B.'),
          minigames: games.slice(3),
        },
      ],
    };
    for (const game of games) {
      items.push({
        id: game.itemId,
        placeId: id,
        name: t(`Item ${game.id}`),
        description: t('Platzhalter-Item.'),
        image: { slot: `${game.itemId}-bild`, alt: t('Platzhalter-Item.') },
      });
    }
    facts.push({
      id: `${id}-fakt`,
      kind: 'fact',
      statement: `Platzhalteraussage ${index}.`,
      sourceIds: ['platzhalter-quelle-a', 'platzhalter-quelle-b'],
    });
  }
  return {
    quest: {
      formatVersion: 1,
      id,
      version: '0.0.1',
      title: t('Skalierungspaket'),
      guidingQuestion: t('Funktioniert alles mit 15 Orten?'),
      sampleNotice: t('Technisches Testpaket.'),
      placeOrder: Object.keys(places),
      timeBudgets: [
        {
          id: 'lesson',
          title: t('Unterrichtsstunde'),
          minutes: 45,
          description: t('Platzhalter.'),
          schedule: [
            { minutes: 35, activity: t('Spielen.') },
            { minutes: 10, activity: t('Besprechen.') },
          ],
        },
      ],
    },
    items: { items },
    facts: {
      facts,
      sources: ['a', 'b'].map((suffix) => ({
        id: `platzhalter-quelle-${suffix}`,
        publisher: 'Platzhalter',
        title: `Platzhalterquelle ${suffix}`,
        url: `https://example.org/${suffix}`,
        accessed: '2026-11-27',
      })),
    },
    places,
  };
}
