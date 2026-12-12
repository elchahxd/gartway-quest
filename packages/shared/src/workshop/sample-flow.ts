import type { WorkshopDecision, WorkshopTaskSummary } from './schema.ts';

/**
 * Musterablauf für den Versionsvergleich, bis eine Erprobung echte Ergebnisse liefert. Die beiden Texte sind echte
 * Stände des Inhaltspakets: 1.0.0 und 1.1.0 der Rückmeldung im Zeitstrahl an
 * der Bastei. Neuer Stand und zweiter Versuch tragen die Version des aktuellen
 * Pakets, in dem der Text von 1.1.0 unverändert gilt, denn der Bericht sucht den
 * Nachtest genau im geänderten Stand. Die Zahlen der Rückmeldungen sind erfunden und tragen deshalb
 * sichtbar die Kennzeichnung „Musterablauf“, bis echte Ergebnisse vorliegen.
 */

const task = {
  taskId: 'bastei-zeitstrahl',
  placeName: 'Bastei',
  title: 'Vom Meeresgrund zum Nationalpark',
  format: 'timeline',
} as const;

export const SAMPLE_FLOW = {
  label: 'Musterablauf',
  notice:
    'Musterablauf mit erfundenen Zahlen. Die beiden Texte sind echte Stände des Inhaltspakets. Echte Ergebnisse aus Workshops liegen noch nicht vor.',
  field: 'Rückmeldung, wenn die Reihenfolge noch nicht stimmt',
  before: {
    version: '1.0.0',
    text: 'Ein paar Teile liegen noch nicht richtig. Tauscht sie und versucht es noch einmal.',
    summary: {
      ...task,
      contentVersion: '1.0.0',
      count: 8,
      fun: [1, 4, 3],
      difficulty: [0, 5, 3],
      understandable: [3, 3, 2],
      tags: [
        { tag: 'task-unclear', count: 5 },
        { tag: 'controls-awkward', count: 3 },
      ],
    } satisfies WorkshopTaskSummary,
  },
  decision: {
    taskId: task.taskId,
    decision: 'change',
    change:
      'Auf dem Bildschirm liegen Karten, die man verschiebt. Der Text sagt jetzt „Karten“ statt „Teile“ und „Verschiebt“ statt „Tauscht“.',
    changedVersion: '1.1.1',
  } satisfies WorkshopDecision,
  after: {
    version: '1.1.1',
    text: 'Ein paar Karten stehen noch nicht an der richtigen Stelle. Verschiebt sie und versucht es noch einmal.',
    summary: {
      ...task,
      contentVersion: '1.1.1',
      count: 7,
      fun: [0, 4, 3],
      difficulty: [0, 6, 1],
      understandable: [0, 1, 6],
      tags: [{ tag: 'play-again', count: 2 }],
    } satisfies WorkshopTaskSummary,
  },
} as const;
