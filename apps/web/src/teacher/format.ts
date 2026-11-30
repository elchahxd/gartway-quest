/** Datum und Uhrzeit für den Lehrkräftebereich, etwa „Sa 28.11., 09:12 Uhr“. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  });
  const time = date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return `${day}, ${time} Uhr`;
}

/** Datum für Fristen, etwa „20. Februar 2027“. */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('de-DE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Berlin',
  });
}

export const TIME_BUDGET_NAMES = {
  lesson: 'Unterrichtsstunde',
  project_day: 'Projekttag',
  excursion: 'Ausflug',
} as const;

export const STATE_NAMES = {
  pending: 'Wartet auf Entscheidung',
  released: 'Freigegeben',
  rejected: 'Nicht freigegeben',
  revoked: 'Widerrufen',
} as const;

/** „1 Gruppe“, „3 Gruppen“ */
export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}
