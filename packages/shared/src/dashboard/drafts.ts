import {
  COMPETENCE_LEVELS,
  COMPETENCE_LEVEL_NAMES,
  type CompetenceLevel,
} from '../content/schema.ts';

/**
 * Formulierungsentwürfe für eine Verbaleinschätzung (F7). Ein Entwurf entsteht
 * nur aus der Stufe, die die Lehrkraft gewählt hat. Ohne Einordnung gibt es
 * keinen Entwurf, das System schlägt also weder eine Stufe noch einen Satz vor.
 * Die Sätze beschreiben, was die Gruppe gezeigt hat, und setzen es ins
 * Verhältnis zur Stufe des Lernziels. Sie werten nicht und vergleichen keine
 * Gruppen. Die Wörter der Sperrliste aus `indicators.ts` kommen nicht vor.
 */

/** Was eine Gruppe auf der jeweiligen Stufe zeigt, als Satzteil nach „hat die Gruppe“ */
const SHOWN_AT_LEVEL: Record<CompetenceLevel, string> = {
  insight: 'einen ersten Einblick gewonnen und wahrgenommen, worum es geht',
  knowledge: 'Wissen dazu benannt, geordnet und wiedergegeben',
  application: 'ihr Wissen in der Aufgabe angewandt und auf eine neue Lage übertragen',
  judgement: 'abgewogen, sich positioniert und die eigene Entscheidung begründet',
  creation: 'aus dem Gelernten etwas Eigenes gestaltet',
};

export interface DraftTask {
  goal: string;
  goalLevel: CompetenceLevel;
}

/** Lernziel ohne Schlusspunkt, damit es in Anführungszeichen in den Satz passt */
function quotedGoal(goal: string) {
  return `„${goal.trim().replace(/[.!]+$/u, '')}“`;
}

/** Lage der gewählten Stufe zur Stufe des Lernziels */
export function levelRelation(
  level: CompetenceLevel,
  goalLevel: CompetenceLevel,
): 'below' | 'equal' | 'above' {
  const difference = COMPETENCE_LEVELS.indexOf(level) - COMPETENCE_LEVELS.indexOf(goalLevel);
  if (difference === 0) return 'equal';
  return difference > 0 ? 'above' : 'below';
}

/**
 * Entwurf für eine Aufgabe. `null`, solange die Lehrkraft keine Stufe gewählt
 * hat. Der Satz ist ein Vorschlag zum Bearbeiten, nicht das Urteil.
 */
export function formulationDraft(task: DraftTask, level: CompetenceLevel | null): string | null {
  if (!level) return null;
  const opening = `Beim Lernziel ${quotedGoal(task.goal)} hat die Gruppe ${SHOWN_AT_LEVEL[level]}.`;
  const chosen = COMPETENCE_LEVEL_NAMES[level];
  const intended = COMPETENCE_LEVEL_NAMES[task.goalLevel];
  switch (levelRelation(level, task.goalLevel)) {
    case 'equal':
      return `${opening} Das entspricht der Stufe „${chosen}“, die das Lernziel vorsieht.`;
    case 'above':
      return `${opening} Damit reicht ihre Arbeit auf der Stufe „${chosen}“ über die Stufe „${intended}“ hinaus, die das Lernziel vorsieht.`;
    case 'below':
      return `${opening} Das entspricht der Stufe „${chosen}“. Das Lernziel sieht die Stufe „${intended}“ vor, daran kann die Gruppe als Nächstes weiterarbeiten.`;
  }
}
