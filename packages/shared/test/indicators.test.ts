import { describe, expect, it } from 'vitest';
import {
  CONTEXT_EVENT_TYPES,
  INDICATOR_EVENT_TYPES,
  INDICATORS,
  NO_OBSERVATION,
  observeContext,
  observeGroup,
  type Indicator,
  type StoredEvent,
} from '../src/dashboard/index.ts';
import { EVENT_TYPES, type EventType } from '../src/events/index.ts';

const at = { placeId: 'bastei', stationId: 'bastei-aussicht', occurredAt: '2026-11-27T09:15:00Z' };
const task = (taskId: string) => ({ ...at, taskId });

/** Je Ereignisart ein Ereignis, das einen Satz auslöst */
const SAMPLE: Record<EventType, StoredEvent[]> = {
  E1: [{ ...at, taskId: null, type: 'E1', payload: { phase: 'started' } }],
  E2: [{ ...at, taskId: null, type: 'E2', payload: { status: 'completed' } }],
  E3: [{ ...task('bastei-schaetzfrage'), type: 'E3', payload: { attempts: 2 } }],
  E4: [{ ...task('bastei-schaetzfrage'), type: 'E4', payload: { steps: ['slider', 'number'] } }],
  E5: [{ ...task('bastei-schaetzfrage'), type: 'E5', payload: { level: 'hint' } }],
  E6: [{ ...task('bastei-schaetzfrage'), type: 'E6', payload: { changed: true } }],
  E7: [
    {
      ...task('bastei-schaetzfrage'),
      type: 'E7',
      payload: { inputs: { navigation: 3, protocol: 2, research: 1 } },
    },
  ],
  E8: [{ ...task('bastei-schaetzfrage'), type: 'E8', payload: { used: true } }],
  E9: [{ ...at, taskId: null, type: 'E9', payload: { activeSeconds: 600 } }],
  E10: [
    {
      placeId: null,
      stationId: null,
      taskId: null,
      occurredAt: at.occurredAt,
      type: 'E10',
      payload: {
        offlineFrom: '2026-11-27T09:00:00Z',
        offlineUntil: '2026-11-27T09:10:00Z',
        queuedEvents: 4,
      },
    },
  ],
};

const events = (...types: EventType[]) => types.flatMap((type) => SAMPLE[type]);
const ALL = events(...EVENT_TYPES);

function area(indicators: Indicator[], id: Indicator['id']) {
  return indicators.find((entry) => entry.id === id)!;
}
const typesOf = (indicator: Indicator) =>
  [...new Set(indicator.statements.flatMap((statement) => statement.eventTypes))].sort();

describe('Zuordnung der Ereignisarten zu den drei Bereichen', () => {
  it('jede Ereignisart gehört genau einem Bereich oder dem Kontext an', () => {
    const assigned = [...Object.values(INDICATOR_EVENT_TYPES).flat(), ...CONTEXT_EVENT_TYPES];
    expect([...assigned].sort()).toEqual([...EVENT_TYPES].sort());
    expect(new Set(assigned).size).toBe(EVENT_TYPES.length);
    expect(Object.keys(INDICATOR_EVENT_TYPES)).toEqual([...INDICATORS]);
  });

  it('Teamleistung stützt sich auf E1 und E2', () => {
    const teamwork = area(observeGroup(ALL), 'teamwork');
    expect(teamwork.title).toBe('Teamleistung');
    expect(typesOf(teamwork)).toEqual(['E1', 'E2']);
    expect(teamwork.statements).toEqual([
      { text: 'Die Gruppe hat 1 Station begonnen und 1 abgeschlossen.', eventTypes: ['E1', 'E2'] },
    ]);
    // Aus den übrigen Ereignisarten entsteht hier keine Beobachtung
    const others = EVENT_TYPES.filter((type) => type !== 'E1' && type !== 'E2');
    expect(area(observeGroup(events(...others)), 'teamwork').statements).toEqual([
      { text: NO_OBSERVATION, eventTypes: [] },
    ]);
  });

  it('Problemlösung stützt sich auf E3 bis E6', () => {
    const solving = area(observeGroup(ALL), 'problem_solving');
    expect(solving.title).toBe('Problemlösung');
    expect(typesOf(solving)).toEqual(['E3', 'E4', 'E5', 'E6']);
    const others = EVENT_TYPES.filter((type) => !['E3', 'E4', 'E5', 'E6'].includes(type));
    expect(area(observeGroup(events(...others)), 'problem_solving').statements).toEqual([
      { text: NO_OBSERVATION, eventTypes: [] },
    ]);
  });

  it('Beteiligung stützt sich auf E7 und E8', () => {
    const participation = area(observeGroup(ALL), 'participation');
    expect(participation.title).toBe('Beteiligung');
    expect(typesOf(participation)).toEqual(['E7', 'E8']);
    expect(participation.statements).toEqual([
      {
        text: 'Eingaben kamen von allen drei Positionen am Gerät: Navigation 3, Protokoll 2, Recherche 1.',
        eventTypes: ['E7'],
      },
      {
        text: 'Die Gruppe hat bei 1 Aufgabe gemeinsam entschieden, etwa nach einer Abstimmung.',
        eventTypes: ['E8'],
      },
    ]);
    const others = EVENT_TYPES.filter((type) => type !== 'E7' && type !== 'E8');
    expect(area(observeGroup(events(...others)), 'participation').statements).toEqual([
      { text: NO_OBSERVATION, eventTypes: [] },
    ]);
  });

  it('E9 und E10 erscheinen nur als Hinweis zum Kontext, in keinem Bereich', () => {
    for (const indicator of observeGroup(ALL)) {
      expect(typesOf(indicator)).not.toContain('E9');
      expect(typesOf(indicator)).not.toContain('E10');
    }
    expect(observeContext(ALL)).toEqual([
      {
        text: 'Aktive Bearbeitungszeit an abgeschlossenen Stationen: zusammen 10 Minuten.',
        eventTypes: ['E9'],
      },
      { text: 'Das Gerät war 1-mal offline und hat danach abgeglichen.', eventTypes: ['E10'] },
    ]);
    // Nur Kontext: alle drei Bereiche ohne Beobachtung
    expect(
      observeGroup(events('E9', 'E10')).map((indicator) => indicator.statements),
    ).toEqual(INDICATORS.map(() => [{ text: NO_OBSERVATION, eventTypes: [] }]));
    // Ohne E9 und E10 kein Hinweis zum Kontext
    expect(observeContext(events('E1', 'E2', 'E3', 'E7', 'E8'))).toEqual([]);
  });
});
