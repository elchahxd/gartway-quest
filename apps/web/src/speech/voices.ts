/**
 * Vorlesen nur mit einer deutschen Stimme, die auf dem Gerät arbeitet
 * (`localService === true`). So verlässt kein Text das Gerät, und Vorlesen
 * geht auch offline. Eine Stimme aus dem Netz wird nie gewählt. Wendungen in
 * einer anderen Sprache liest eine Stimme dieser Sprache auf dem Gerät.
 */
export interface VoiceLike {
  name: string;
  lang: string;
  localService: boolean;
  default?: boolean;
}

export function isGerman(voice: Pick<VoiceLike, 'lang'>): boolean {
  return /^de([-_]|$)/i.test(voice.lang);
}

export function pickGermanLocalVoice<V extends VoiceLike>(voices: readonly V[]): V | undefined {
  const candidates = voices.filter((voice) => voice.localService === true && isGerman(voice));
  const rank = (voice: V) => (/^de[-_]DE$/i.test(voice.lang) ? 0 : 2) + (voice.default ? 0 : 1);
  return [...candidates].sort((a, b) => rank(a) - rank(b))[0];
}

const primary = (lang: string) => lang.split(/[-_]/)[0]!.toLowerCase();

/**
 * Eine Stimme auf dem Gerät für eine andere Sprache, etwa `hsb` für
 * Obersorbisch. Auch hier nie eine Stimme aus dem Netz, und keine Stimme einer
 * verwandten Sprache: Eine tschechische Stimme spräche Obersorbisch falsch aus.
 */
export function pickLocalVoice<V extends VoiceLike>(
  voices: readonly V[],
  lang: string,
): V | undefined {
  const wanted = lang.replace('_', '-').toLowerCase();
  const candidates = voices.filter(
    (voice) => voice.localService === true && primary(voice.lang) === primary(lang),
  );
  const rank = (voice: V) =>
    (voice.lang.replace('_', '-').toLowerCase() === wanted ? 0 : 2) + (voice.default ? 0 : 1);
  return [...candidates].sort((a, b) => rank(a) - rank(b))[0];
}

/** Namen der Sprachen, die in Inhalten vorkommen können. Sonst fragt die App den Browser. */
const LANGUAGE_NAMES: Record<string, string> = {
  hsb: 'Obersorbisch',
  dsb: 'Niedersorbisch',
  pl: 'Polnisch',
  cs: 'Tschechisch',
  en: 'Englisch',
};

function languageName(lang: string): string | undefined {
  const code = primary(lang);
  if (LANGUAGE_NAMES[code]) return LANGUAGE_NAMES[code];
  try {
    const name = new Intl.DisplayNames(['de'], { type: 'language' }).of(code);
    return name && name.toLowerCase() !== code ? name : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Was die deutsche Stimme statt einer Wendung sagt, für die das Gerät keine
 * Stimme hat: „ein Wort auf Obersorbisch“, bei mehreren Wörtern „Wörter auf
 * Obersorbisch“. Die Wendung selbst steht in der Leiste und ist hervorgehoben.
 */
export function standIn(text: string, lang: string): string {
  const several = text.trim().split(/\s+/).length > 1;
  const name = languageName(lang);
  if (!name)
    return several ? 'Wörter in einer anderen Sprache' : 'ein Wort in einer anderen Sprache';
  return several ? `Wörter auf ${name}` : `ein Wort auf ${name}`;
}

/**
 * Wie ein Satz gesprochen wird: Deutsch mit der deutschen Stimme, eine Wendung
 * in einer anderen Sprache mit einer Stimme dieser Sprache auf dem Gerät. Gibt
 * es keine, spricht die deutsche Stimme die Wendung nicht aus, sondern sagt, in
 * welcher Sprache sie steht (`standIn`). Teile mit derselben Stimme werden
 * zusammengefasst, Teile nur aus Satzzeichen fallen weg.
 */
export function speechPlan<V extends VoiceLike>(
  parts: ReadonlyArray<{ text: string; lang?: string }>,
  german: V,
  voices: readonly V[],
): Array<{ text: string; voice: V }> {
  const plan: Array<{ text: string; voice: V }> = [];
  const add = (text: string, voice: V) => {
    const last = plan.at(-1);
    if (last && last.voice === voice) last.text += text;
    else plan.push({ text, voice });
  };
  for (const part of parts) {
    if (!part.lang || isGerman({ lang: part.lang })) {
      add(part.text, german);
      continue;
    }
    const own = pickLocalVoice(voices, part.lang);
    if (own) add(part.text, own);
    else add(standIn(part.text, part.lang), german);
  }
  return plan
    .map((entry) => ({ text: entry.text.replace(/\s+/g, ' ').trim(), voice: entry.voice }))
    .filter((entry) => /[\p{L}\p{N}]/u.test(entry.text));
}

/**
 * Zerlegt einen Text in Sätze, mit Lage im Text für die Hervorhebung. Ein Satz
 * endet an Punkt, Frage- oder Ausrufezeichen, wenn danach der Text endet oder
 * nach Leerraum etwas anderes als ein Kleinbuchstabe folgt. So bleibt
 * „Tippt in „Was ist das?“ das passende Wort an.“ ein Satz.
 */
export function sentences(text: string): Array<{ text: string; start: number; end: number }> {
  const result: Array<{ text: string; start: number; end: number }> = [];
  const push = (from: number, to: number) => {
    const raw = text.slice(from, to);
    const trimmed = raw.trim();
    if (!trimmed) return;
    const start = from + raw.length - raw.trimStart().length;
    result.push({ text: trimmed, start, end: start + trimmed.length });
  };
  let from = 0;
  for (const match of text.matchAll(/[.!?…]+["“”»«]?(?=\s+[^\s\p{Ll}]|\s*$)/gu)) {
    const stop = (match.index ?? 0) + match[0].length;
    push(from, stop);
    from = stop;
  }
  push(from, text.length);
  return result;
}

export const RATE: Record<'calm' | 'normal' | 'brisk', number> = {
  calm: 0.85,
  normal: 1,
  brisk: 1.15,
};
