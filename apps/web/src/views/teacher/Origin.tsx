import { useId } from 'react';
import { EVENT_DESCRIPTIONS, type EventType } from '@gartway-quest/shared/events';
import { CONTEXT_NOTICE, type Statement } from '@gartway-quest/shared/dashboard';

/** Herkunft einer Aussage: die Ereignisarten, aus denen sie stammt */
export function Origin({ types }: { types: readonly EventType[] }) {
  if (types.length === 0) return null;
  return (
    <span className="dashboard-origin">
      aus{' '}
      {types.map((type, index) => (
        <span key={type}>
          {index > 0 && ', '}
          <abbr title={EVENT_DESCRIPTIONS[type]}>{type}</abbr>
          <span className="visually-hidden"> ({EVENT_DESCRIPTIONS[type]})</span>
        </span>
      ))}
    </span>
  );
}

export function StatementLine({ statement }: { statement: Statement }) {
  return (
    <li className="dashboard-statement">
      <span>{statement.text}</span>
      <Origin types={statement.eventTypes} />
    </li>
  );
}

/**
 * Hinweise zum Kontext aus E9 und E10. Sie stehen unter den drei Bereichen und
 * zählen zu keinem davon. Ohne solche Ereignisse erscheint der Block nicht.
 */
export function ContextHints({ statements }: { statements: readonly Statement[] }) {
  const headingId = useId();
  if (statements.length === 0) return null;
  return (
    <div className="dashboard-context" role="group" aria-labelledby={headingId}>
      <h3 id={headingId}>Hinweise zum Kontext</h3>
      <p className="teacher-note">{CONTEXT_NOTICE}</p>
      <ul className="dashboard-statements">
        {statements.map((statement) => (
          <StatementLine key={statement.text} statement={statement} />
        ))}
      </ul>
    </div>
  );
}

