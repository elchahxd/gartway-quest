/**
 * Schreibt einen Satz so um, wie ihn die Sprachsynthese aussprechen soll. Die
 * Synthese liest Jahreszahlen sonst als Tausender („eintausendachthunderteinundfünfzig“).
 * Der angezeigte Text bleibt unverändert, nur die Aufnahme folgt dieser Form.
 */

const ONES = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];
const TEENS = [
  'zehn',
  'elf',
  'zwölf',
  'dreizehn',
  'vierzehn',
  'fünfzehn',
  'sechzehn',
  'siebzehn',
  'achtzehn',
  'neunzehn',
];
const TENS = [
  '',
  '',
  'zwanzig',
  'dreißig',
  'vierzig',
  'fünfzig',
  'sechzig',
  'siebzig',
  'achtzig',
  'neunzig',
];

/** Zahlwort für 1 bis 99, wie es am Ende einer Zahl steht („eins“, nicht „ein“) */
export function numberWord(value: number): string {
  if (!Number.isInteger(value) || value < 1 || value > 99) {
    throw new RangeError(`${value} liegt nicht zwischen 1 und 99`);
  }
  if (value === 1) return 'eins';
  if (value < 10) return ONES[value]!;
  if (value < 20) return TEENS[value - 10]!;
  const tens = TENS[Math.floor(value / 10)]!;
  const ones = value % 10;
  return ones === 0 ? tens : `${ONES[ones]}und${tens}`;
}

/** Jahreszahl von 1100 bis 1999 als Wort: 1851 wird „achtzehnhunderteinundfünfzig“. */
export function yearWord(year: number): string {
  if (!Number.isInteger(year) || year < 1100 || year > 1999) {
    throw new RangeError(`${year} ist keine Jahreszahl von 1100 bis 1999`);
  }
  const rest = year % 100;
  return `${numberWord(Math.floor(year / 100))}hundert${rest === 0 ? '' : numberWord(rest)}`;
}

/**
 * Schreibweisen nur für die Aussprache. Die Synthese betont „Basteibrücke“ auf
 * „Bas“, zieht in „Fernglas“ n und g zu „ng“ zusammen und liest englische
 * Lehnwörter deutsch. Gefunden mit einer Spracherkennung über alle Aufnahmen.
 */
const RESPELLINGS: Array<[RegExp, (match: string, ...groups: string[]) => string]> = [
  [
    /(?<!\p{L})Bastei(\p{Ll}+)/gu,
    (_, rest) => `Bastei-${rest!.charAt(0).toUpperCase()}${rest!.slice(1)}`,
  ],
  [/(?<!\p{L})Fernglas/gu, () => 'Fern-Glas'],
  [/(?<!\p{L})Schwibbogen/gu, () => 'Schwipp-Bogen'],
  [/(?<!\p{L})Elbsandsteingebirge/gu, () => 'Elbsandstein-Gebirge'],
  [/(?<!\p{L})Items(?!\p{L})/gu, () => 'Eitäms'],
  [/(?<!\p{L})Item(?!\p{L})/gu, () => 'Eitem'],
  [/(?<!\p{L})Minigames(?!\p{L})/gu, () => 'Mini-Gehms'],
  [/(?<!\p{L})Minigame(?!\p{L})/gu, () => 'Mini-Gehm'],
];

/** Wörter nach einer Zahl, die zeigen, dass sie keine Jahreszahl ist */
const QUANTITY = /^\s*(?:Meter|Kilometer|Zentimeter|Stufen|Menschen|Tonnen|Kilogramm|Euro|Jahre)\b/;

export function spokenForm(text: string): string {
  const cleaned = text
    .replace(/\u00ad/g, '')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const years = cleaned.replace(
    /(?<![\d.,])(1[1-9]\d{2})(?!\d)(?![.,]\d)/g,
    (match, year: string, offset: number) => {
      const after = cleaned.slice(offset + match.length);
      return QUANTITY.test(after) ? match : yearWord(Number(year));
    },
  );
  return RESPELLINGS.reduce(
    (result, [pattern, replace]) => result.replace(pattern, replace),
    years,
  );
}
