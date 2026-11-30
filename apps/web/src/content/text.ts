import { useCallback } from 'react';
import type { Text } from '@gartway-quest/shared/content';
import { useSettings } from '../settings/settings.tsx';

/** Wählt die Fassung eines Textes nach der Einstellung „Einfache Sprache“. */
export function useText(): (text: Text) => string {
  const plain = useSettings().settings.plainLanguage;
  return useCallback((text: Text) => (plain ? text.plain : text.standard), [plain]);
}

/** Zahl in deutscher Schreibweise, etwa 1,44 oder 1.500. */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(value);
}
