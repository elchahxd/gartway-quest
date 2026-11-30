import { FORMAT_NAMES } from '../content/schema.ts';
import {
  WORKSHOP_DECISION_NAMES,
  WORKSHOP_QUESTION_TEXT,
  WORKSHOP_QUESTIONS,
  WORKSHOP_TAG_NAMES,
  type WorkshopDecision,
  type WorkshopTaskSummary,
} from './schema.ts';

/**
 * Änderungsbericht der Werkstatt: je Aufgabe Spielversion, Befund aus den
 * Rückmeldungen, Entscheidung, geänderter Stand und Ergebnis des Nachtests.
 * Die Sätze zählen nur, was angetippt wurde.
 */

export interface ReportRow {
  taskId: string;
  task: string;
  format: string;
  version: string;
  finding: string;
  decision: string;
  change: string;
  changedVersion: string;
  retest: string;
}

const compareVersions = (a: string, b: string) => {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let index = 0; index < 3; index += 1) {
    const difference = (pa[index] ?? 0) - (pb[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
};

const feedbackCount = (count: number) => (count === 1 ? '1 Rückmeldung' : `${count} Rückmeldungen`);

/** Befund einer Aufgabe in einem Inhaltsstand, etwa für Bericht und Auswertung */
export function findingText(summary: WorkshopTaskSummary): string {
  const parts = WORKSHOP_QUESTIONS.map((question) => {
    const { short, answers } = WORKSHOP_QUESTION_TEXT[question];
    const counts = summary[question];
    return `${short}: ${answers.map((answer, index) => `${counts[index]} ${answer.toLocaleLowerCase('de')}`).join(', ')}`;
  });
  const tags =
    summary.tags.length > 0
      ? ` Stichworte: ${summary.tags.map((entry) => `${WORKSHOP_TAG_NAMES[entry.tag]} (${entry.count})`).join(', ')}.`
      : ' Keine Stichworte.';
  return `${feedbackCount(summary.count)}. ${parts.join('. ')}.${tags}`;
}

/** Vergleich vorher und nachher an den Antworten „Passend“ und „Ja“ */
function comparison(before: WorkshopTaskSummary | undefined, after: WorkshopTaskSummary) {
  if (!before) return '';
  const fitting = (entry: WorkshopTaskSummary) => `${entry.difficulty[1]} von ${entry.count}`;
  const clear = (entry: WorkshopTaskSummary) => `${entry.understandable[2]} von ${entry.count}`;
  return ` Schwierigkeit „passend“: vorher ${fitting(before)}, nachher ${fitting(after)}. Klar, was zu tun ist: vorher ${clear(before)}, nachher ${clear(after)}.`;
}

export function changeReport(
  summaries: readonly WorkshopTaskSummary[],
  decisions: readonly WorkshopDecision[],
): ReportRow[] {
  const byTask = new Map<string, WorkshopTaskSummary[]>();
  for (const summary of summaries) {
    const list = byTask.get(summary.taskId) ?? [];
    list.push(summary);
    byTask.set(summary.taskId, list);
  }
  for (const list of byTask.values())
    list.sort((a, b) => compareVersions(a.contentVersion, b.contentVersion));
  const decided = new Map(decisions.map((entry) => [entry.taskId, entry]));
  return [...byTask.keys()].map((taskId) => {
    const list = byTask.get(taskId)!;
    const decision = decided.get(taskId);
    const changed = decision?.changedVersion ?? null;
    const before = changed
      ? [...list].reverse().find((entry) => compareVersions(entry.contentVersion, changed) < 0)
      : list.at(-1);
    const after = changed ? list.find((entry) => entry.contentVersion === changed) : undefined;
    const reference = before ?? list[0]!;
    let retest = 'Kein Nachtest vorgesehen.';
    if (changed) {
      retest = after
        ? `${findingText(after)}${comparison(before, after)}`
        : `Noch nicht nachgetestet. Der Stand ${changed} hat noch keine Rückmeldung.`;
    }
    return {
      taskId,
      task: `${reference.placeName}, ${reference.title}`,
      format: FORMAT_NAMES[reference.format],
      version: before?.contentVersion ?? reference.contentVersion,
      finding: before ? findingText(before) : 'Keine Rückmeldung vor der Änderung.',
      decision: decision
        ? WORKSHOP_DECISION_NAMES[decision.decision]
        : WORKSHOP_DECISION_NAMES.open,
      change: decision?.change || '–',
      changedVersion: changed ?? '–',
      retest,
    };
  });
}

const markdownCell = (text: string) => text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

export function reportMarkdown(
  rows: readonly ReportRow[],
  meta: { questTitle: string; createdOn: string },
) {
  const lines = [
    `# Änderungsbericht der Werkstatt`,
    '',
    `Quest: ${meta.questTitle}. Erstellt am ${meta.createdOn}.`,
    '',
    'Befund und Nachtest zählen die angetippten Antworten der Gruppen (Spaß, Schwierigkeit, verständlich) und die Stichworte aus der festen Liste. Rückmeldungen sind ohne Gruppe, Rolle und Sitzung gespeichert.',
    '',
  ];
  if (rows.length === 0) {
    lines.push('Noch keine Rückmeldung aus dem Werkstatt-Modus.');
    return `${lines.join('\n')}\n`;
  }
  lines.push(
    '| Spielversion | Aufgabe | Format | Befund | Entscheidung | Änderung | Geänderter Stand | Ergebnis des Nachtests |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map(
      (row) =>
        `| ${[row.version, row.task, row.format, row.finding, row.decision, row.change, row.changedVersion, row.retest].map(markdownCell).join(' | ')} |`,
    ),
  );
  return `${lines.join('\n')}\n`;
}

const CSV_HEADER = [
  'Spielversion',
  'Aufgabe',
  'Kennung der Aufgabe',
  'Format',
  'Befund',
  'Entscheidung',
  'Änderung',
  'Geänderter Stand',
  'Ergebnis des Nachtests',
];

const csvCell = (text: string) => (/[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);

/** CSV nach RFC 4180: Komma, doppelte Anführungszeichen, CRLF, UTF-8 */
export function reportCsv(rows: readonly ReportRow[]) {
  const lines = [
    CSV_HEADER,
    ...rows.map((row) => [
      row.version,
      row.task,
      row.taskId,
      row.format,
      row.finding,
      row.decision,
      row.change,
      row.changedVersion,
      row.retest,
    ]),
  ];
  return `${lines.map((line) => line.map(csvCell).join(',')).join('\r\n')}\r\n`;
}
