import { createElement, useCallback, type ReactNode } from 'react';
import { languageParts, withoutLanguageMarkup, type Text } from '@gartway-quest/shared/content';
import { useSettings } from '../settings/settings.tsx';

/**
 * Wählt die Fassung eines Textes nach der Einstellung „Einfache Sprache“, als
 * reiner Text für Attribute, Namen und Ansagen. Eine Sprachauszeichnung wie
 * `[Budyšin]{lang=hsb}` fällt weg.
 */
export function useText(): (text: Text) => string {
  const plain = useSettings().settings.plainLanguage;
  return useCallback(
    (text: Text) => withoutLanguageMarkup(plain ? text.plain : text.standard),
    [plain],
  );
}

/** Ein Text mit seinen Wendungen in anderer Sprache als `<span lang>` (WCAG 3.1.2) */
export function languageNodes(value: string): ReactNode {
  const parts = languageParts(value);
  if (parts.every((part) => !part.lang)) return value;
  return parts.map((part, index) =>
    part.lang ? createElement('span', { key: index, lang: part.lang }, part.text) : part.text,
  );
}

/**
 * Wie `useText`, aber für Fließtext: Wendungen in einer anderen Sprache stehen
 * in einem Element mit `lang`. `content:check` erlaubt die Auszeichnung nur in
 * Texten, die so gezeigt werden.
 */
export function useRichText(): (text: Text) => ReactNode {
  const plain = useSettings().settings.plainLanguage;
  return useCallback((text: Text) => languageNodes(plain ? text.plain : text.standard), [plain]);
}

/** Zahl in deutscher Schreibweise, etwa 1,44 oder 1.500. */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(value);
}
