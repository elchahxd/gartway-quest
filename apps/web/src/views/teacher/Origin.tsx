import { EVENT_DESCRIPTIONS, type EventType } from '@gartway-quest/shared/events';
import type { Statement } from '@gartway-quest/shared/dashboard';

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
