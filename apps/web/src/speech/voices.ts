/**
 * Vorlesen nur mit einer deutschen Stimme, die auf dem Gerät arbeitet
 * (`localService === true`). So verlässt kein Text das Gerät, und Vorlesen
 * geht auch offline. Eine Stimme aus dem Netz wird nie gewählt.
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
