/**
 * Sprachauszeichnung in Texten des Inhaltsformats (WCAG 3.1.2). Eine Wendung in
 * einer anderen Sprache steht im Text als `[Dobry dźeń]{lang=hsb}`, nach dem
 * Vorbild der Spannen in Pandoc. Die App zeigt sie als `<span lang="hsb">`,
 * die Vorleseleiste liest sie mit einer Stimme dieser Sprache.
 */

export interface TextPart {
  text: string;
  /** Sprachkennung nach BCP 47, fehlt für den deutschen Text drumherum */
  lang?: string;
}

const TAG = '[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*';
const SPAN = new RegExp(`\\[([^\\[\\]{}]+)\\]\\{lang=(${TAG})\\}`, 'gu');

/** Zerlegt einen Text in deutsche Teile und ausgezeichnete Wendungen. */
export function languageParts(value: string): TextPart[] {
  const parts: TextPart[] = [];
  let from = 0;
  for (const match of value.matchAll(SPAN)) {
    const index = match.index ?? 0;
    if (index > from) parts.push({ text: value.slice(from, index) });
    parts.push({ text: match[1]!, lang: match[2]! });
    from = index + match[0].length;
  }
  if (from < value.length) parts.push({ text: value.slice(from) });
  return parts;
}

/** Der Text ohne Auszeichnung, für Attribute, Namen und Vergleiche. */
export function withoutLanguageMarkup(value: string): string {
  return value.replace(SPAN, '$1');
}

/** Hat der Text eine Auszeichnung? */
export function hasLanguageMarkup(value: string): boolean {
  return languageParts(value).some((part) => part.lang);
}

/**
 * Klammern, die zu keiner vollständigen Auszeichnung gehören, etwa `[Budyšin]`
 * ohne Sprache oder `{lang=Obersorbisch}`.
 */
export function brokenLanguageMarkup(value: string): boolean {
  return /[[\]{}]/.test(value.replace(SPAN, ''));
}

/**
 * Buchstaben des obersorbischen Alphabets, die im Deutschen nicht vorkommen.
 * Steht einer davon außerhalb einer Auszeichnung, fehlt sie vermutlich.
 */
export const SORBIAN_LETTERS = /[čćěłńóřšžźČĆĚŁŃÓŘŠŽŹ]/u;

/**
 * Eigennamen, die WCAG 3.1.2 von der Auszeichnung ausnimmt und die einen dieser
 * Buchstaben tragen. Namen, die ein Spiel als Wort einer anderen Sprache lehrt,
 * wie „Budyšin“, gehören nicht hierher, sie werden ausgezeichnet.
 */
export const NAMES_WITHOUT_MARKUP = ['Bolesław'] as const;

/** Obersorbische Buchstaben außerhalb einer Auszeichnung, ohne die ausgenommenen Namen */
export function unmarkedSorbian(value: string): string[] {
  let rest = value.replace(SPAN, ' ');
  for (const name of NAMES_WITHOUT_MARKUP) rest = rest.split(name).join(' ');
  const words = rest.split(/[\s„“”"'.,:!?()/]+/u).filter((word) => SORBIAN_LETTERS.test(word));
  return [...new Set(words)];
}
