import { useEffect, useRef, type ReactNode } from 'react';
import type { HINT_LEVELS } from '@gartway-quest/shared/content';
import { type Text } from '@gartway-quest/shared/content';
import { ROLE_POSITIONS, type RolePosition } from '@gartway-quest/shared/events';
import { Button } from '../design/components/index.ts';
import { useRichText, useText } from '../content/text.ts';

/** Texte des Motors, die für alle Formate gleich sind, in beiden Fassungen. */
export const t = (standard: string, plain: string): Text => ({ standard, plain });

export const POSITION_NAMES: Record<RolePosition, string> = {
  navigation: 'Navigation',
  protocol: 'Protokoll',
  research: 'Recherche',
};

const HINT_NAMES: Record<(typeof HINT_LEVELS)[number], Text> = {
  hint: t('Hinweis', 'Hinweis'),
  strong_hint: t('Starker Hinweis', 'Großer Hinweis'),
  solution_path: t('Lösungsweg', 'So geht es'),
};

/**
 * Abzeichen der Position, die gerade am Gerät ist. Die Positionen stehen für
 * keine bestimmte Person. Gezählt wird nur die Summe der Eingaben je Position.
 */
export function PositionBadge({
  position,
  onHandOver,
}: {
  position: RolePosition;
  onHandOver?: () => void;
}) {
  // Weitergegeben wird in fester Reihenfolge, der Knopf nennt, wer als Nächstes dran ist
  const next =
    ROLE_POSITIONS[(ROLE_POSITIONS.indexOf(position) + 1) % ROLE_POSITIONS.length] ?? 'navigation';
  return (
    <div className="position-badge">
      <p className="position-badge__label" aria-live="polite">
        Jetzt am Gerät: <strong>{POSITION_NAMES[position]}</strong>
      </p>
      {onHandOver && (
        <Button variant="quiet" icon="handOver" onClick={onHandOver}>
          Gerät an {POSITION_NAMES[next]} weitergeben
        </Button>
      )}
    </div>
  );
}

/**
 * Gestufte Hilfen. Jede Stufe öffnet sich erst auf Wunsch der Gruppe.
 * Die Schaltfläche für die nächste Hilfe steht in einer Reihe mit den
 * Aktionen des Formats, damit die Hauptaktion ohne Scrollen sichtbar bleibt.
 */
export function HintPanel({
  hints,
  shown,
  onHint,
  disabled,
  actions,
}: {
  hints: Array<{ level: (typeof HINT_LEVELS)[number]; text: Text }>;
  shown: number;
  onHint: () => void;
  disabled?: boolean;
  actions?: ReactNode;
}) {
  const pick = useText();
  const rich = useRichText();
  const last = useRef<HTMLLIElement>(null);
  const previous = useRef(shown);
  useEffect(() => {
    if (shown > previous.current) last.current?.focus();
    previous.current = shown;
  }, [shown]);
  const next = hints[shown];
  return (
    <div className="hint-panel">
      {shown > 0 && (
        <ol className="hint-panel__list" aria-label="Geöffnete Hilfen">
          {hints.slice(0, shown).map((entry, index) => (
            <li
              key={entry.level}
              className={`hint-panel__item hint-panel__item--${entry.level}`}
              ref={index === shown - 1 ? last : undefined}
              tabIndex={-1}
            >
              <span className="hint-panel__level">{pick(HINT_NAMES[entry.level])}</span>
              <span>{rich(entry.text)}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="play-page__actions">
        {next ? (
          <Button variant="quiet" icon="hint" onClick={onHint} disabled={disabled}>
            {shown === 0 ? 'Hinweis ansehen' : `${pick(HINT_NAMES[next.level])} ansehen`}
          </Button>
        ) : (
          <span />
        )}
        {actions}
      </div>
    </div>
  );
}
