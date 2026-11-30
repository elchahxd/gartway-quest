// Dauerlast: 180 Sitzungen gleichzeitig über zwei Stunden, mit flachem Anstieg über 10 Minuten.
// Umgebungsvariablen in common.js, Aufruf in docs/leistung.md.

import { deviceIteration, prepare, scenario, teacherIteration } from './common.js';

const run = scenario({ sessions: 180, duration: '2h', rampUp: '10m' });
export const options = run.options;

export function setup() {
  return prepare(run.sessions);
}

export function devices(data) {
  deviceIteration(data);
}

export function teachers(data) {
  teacherIteration(data);
}
