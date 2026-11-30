// Spitzenlast: viele Klassen starten innerhalb weniger Minuten und spielen 45 Minuten lang.
// Voreinstellung 400 gleichzeitige Sitzungen nach 5 Minuten Anstieg. Umgebungsvariablen in
// common.js, Aufruf in docs/leistung.md.

import { deviceIteration, prepare, scenario, teacherIteration } from './common.js';

const run = scenario({ sessions: 400, duration: '45m', rampUp: '5m' });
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
