import { describe, expect, it } from 'vitest';
import { eventBatch, eventColumns, groupEvent, MAX_BATCH_SIZE } from '../src/events/index.ts';

const base = {
  id: '01938a6c-8f2a-7c41-9b3e-2f4d5e6a7b8c',
  occurredAt: '2026-11-27T09:15:00.000Z',
  questId: 'was-ist-saechsisch',
  placeId: 'bastei',
  stationId: 'bastei-aussicht',
  taskId: 'bastei-schaetzfrage',
};

describe('Ereignisse E1 bis E10', () => {
  it('nimmt jede Ereignisart in gültiger Form an', () => {
    const { taskId: _task, ...station } = base;
    const valid = [
      { ...station, type: 'E1', phase: 'started' },
      { ...station, type: 'E2', status: 'completed' },
      { ...base, type: 'E3', attempts: 2 },
      { ...base, type: 'E4', steps: ['schaetzen', 'hinweis'] },
      { ...base, type: 'E5', level: 'hint' },
      { ...base, type: 'E6', changed: true },
      { ...base, type: 'E7', inputs: { navigation: 3, protocol: 1, research: 0 } },
      { ...base, type: 'E8', used: true },
      { ...station, type: 'E9', activeSeconds: 240 },
      {
        id: base.id,
        occurredAt: base.occurredAt,
        questId: base.questId,
        type: 'E10',
        offlineFrom: '2026-11-27T09:00:00.000Z',
        offlineUntil: '2026-11-27T09:14:00.000Z',
        queuedEvents: 7,
      },
    ];
    for (const event of valid) expect(groupEvent.safeParse(event).success, event.type).toBe(true);
  });

  it.each([
    ['name', { name: 'Luchs' }],
    ['lat', { lat: 50.96 }],
    ['vote', { vote: 'a' }],
  ])('weist ein zusätzliches Feld %s ab', (_field, extra) => {
    expect(groupEvent.safeParse({ ...base, type: 'E8', used: true, ...extra }).success).toBe(false);
  });

  it('weist zusätzliche Felder in verschachtelten Summen ab', () => {
    const event = {
      ...base,
      type: 'E7',
      inputs: { navigation: 1, protocol: 1, research: 1, kind: 1 },
    };
    expect(groupEvent.safeParse(event).success).toBe(false);
  });

  it('verlangt eine UUIDv7 als Kennung', () => {
    const v4 = { ...base, id: '3b241101-e2bb-4255-8caf-4136c566a962', type: 'E8', used: true };
    expect(groupEvent.safeParse(v4).success).toBe(false);
  });

  it('kennt keine Ereignisart außerhalb von E1 bis E10', () => {
    expect(groupEvent.safeParse({ ...base, type: 'E11', used: true }).success).toBe(false);
  });

  it('nimmt bei E8 nur die Nutzung an, nie eine Ablehnung oder ein Ergebnis', () => {
    expect(groupEvent.safeParse({ ...base, type: 'E8', used: false }).success).toBe(false);
  });

  it('begrenzt die Größe eines Stapels', () => {
    const event = { ...base, type: 'E8', used: true };
    expect(eventBatch.safeParse({ events: [] }).success).toBe(false);
    expect(eventBatch.safeParse({ events: Array(MAX_BATCH_SIZE + 1).fill(event) }).success).toBe(
      false,
    );
    expect(eventBatch.safeParse({ events: [event], group: 'x' }).success).toBe(false);
  });

  it('trennt Spalten und Nutzdaten', () => {
    const parsed = groupEvent.parse({ ...base, type: 'E5', level: 'strong_hint' });
    expect(eventColumns(parsed)).toEqual({
      id: base.id,
      type: 'E5',
      occurredAt: base.occurredAt,
      questId: base.questId,
      placeId: 'bastei',
      stationId: 'bastei-aussicht',
      taskId: 'bastei-schaetzfrage',
      payload: { level: 'strong_hint' },
    });
  });
});
