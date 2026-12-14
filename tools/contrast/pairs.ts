/**
 * Festgelegte Farbpaare. Text braucht 4,5 zu 1, große Schrift,
 * Bedienelemente und Ränder von Bedienelementen 3 zu 1.
 */
export interface Pair {
  front: string;
  back: string;
  minimum: 4.5 | 3;
  purpose: string;
  /** Nur in diesem Thema genutzt, sonst in allen */
  only?: 'Tag' | 'Abend';
}

/** Grund von „Bereit für unterwegs“ */
const READY = 'color-mix(in srgb, var(--success) 20%, var(--paper))';

export const PAIRS: Pair[] = [
  { front: '--text', back: '--paper', minimum: 4.5, purpose: 'Fließtext auf Lesefläche' },
  { front: '--text', back: '--paper-2', minimum: 4.5, purpose: 'Fließtext auf zweiter Fläche' },
  { front: '--text', back: '--paper-warm', minimum: 4.5, purpose: 'Text auf Sandsteinfläche' },
  { front: '--text', back: '--bg', minimum: 4.5, purpose: 'Text auf Seitengrund' },
  { front: '--text', back: '--reward-soft', minimum: 4.5, purpose: 'Text auf Gewinnfläche' },
  { front: '--text-muted', back: '--paper', minimum: 4.5, purpose: 'Nebentext auf Lesefläche' },
  {
    front: '--text-muted',
    back: '--paper-2',
    minimum: 4.5,
    purpose: 'Nebentext auf zweiter Fläche',
  },
  {
    front: '--text-muted',
    back: '--reward-soft',
    minimum: 4.5,
    purpose: 'Nebentext auf Gewinnfläche',
  },
  {
    front: '--text-muted',
    back: '--paper-warm',
    minimum: 4.5,
    purpose: 'Nebentext auf Sandsteinfläche',
  },
  { front: '--on-action', back: '--action', minimum: 4.5, purpose: 'Beschriftung der Hauptaktion' },
  {
    front: '--on-action',
    back: '--action-deep',
    minimum: 4.5,
    purpose: 'Hauptaktion beim Überfahren',
  },
  { front: '--on-reward', back: '--reward', minimum: 4.5, purpose: 'Beschriftung der Belohnung' },
  { front: '--success-text', back: '--paper', minimum: 4.5, purpose: 'Erfolgstext' },
  {
    front: '--hint-text',
    back: '--reward-soft',
    minimum: 4.5,
    purpose: 'Hinweissymbol und Hinweistext',
  },
  { front: '--text', back: '--hint-soft', minimum: 4.5, purpose: 'Text auf Hinweisfläche' },
  {
    front: '--text-muted',
    back: '--hint-soft',
    minimum: 4.5,
    purpose: 'Nebentext auf Hinweisfläche',
  },
  { front: '--hint-text', back: '--hint-soft', minimum: 3, purpose: 'Hinweissymbol' },
  {
    front: '--control-edge',
    back: '--paper',
    minimum: 3,
    purpose: 'Rand von Wahlfeldern, Karten und Schildern',
  },
  { front: '--control-edge', back: '--paper-2', minimum: 3, purpose: 'Rand auf zweiter Fläche' },
  { front: '--action', back: '--bg', minimum: 3, purpose: 'Hauptaktion auf Seitengrund' },
  { front: '--action', back: '--paper', minimum: 3, purpose: 'Hauptaktion auf Lesefläche' },
  {
    front: '--border',
    back: '--paper',
    minimum: 3,
    purpose: 'Rand von Eingabefeldern und Umschaltern',
  },
  { front: '--border', back: '--paper-2', minimum: 3, purpose: 'Rand auf zweiter Fläche' },
  { front: '--success', back: '--paper-2', minimum: 3, purpose: 'Gefüllte Fortschrittskerbe' },
  {
    front: '--border',
    back: '--paper-warm',
    minimum: 3,
    purpose: 'Rand der Puzzleteile auf der Fläche des Puzzles',
  },
  {
    front: '--success',
    back: '--paper-warm',
    minimum: 3,
    purpose: 'Streifen des Bands „gut geschätzt“ auf der Skala',
  },
  { front: '--focus', back: '--focus-ring', minimum: 3, purpose: 'Fokusring gegen seinen Rand' },
  {
    front: '--text',
    back: '--action-soft',
    minimum: 4.5,
    purpose: 'Text auf gewählter Fläche, Hinweis in der Übersicht',
  },
  {
    front: '--hint-text',
    back: '--paper',
    minimum: 4.5,
    purpose: 'Fehlermeldung im Hinweis oben im Lehrkräftebereich',
  },
  {
    front: '--on-reward',
    back: '--reward-soft',
    minimum: 4.5,
    purpose: 'Abzeichen Kerze',
    only: 'Tag',
  },
  { front: '--porcelain', back: '--night-800', minimum: 4.5, purpose: 'Text auf der Nachtkarte' },
  {
    front: '--success-text',
    back: READY,
    minimum: 4.5,
    purpose: 'Bereit für unterwegs',
    only: 'Tag',
  },
  { front: '--text', back: READY, minimum: 4.5, purpose: 'Bereit für unterwegs', only: 'Abend' },
  {
    front: '--action',
    back: '--action-soft',
    minimum: 4.5,
    purpose: 'Neben- und leise Aktion beim Überfahren',
    only: 'Tag',
  },
  {
    front: '--action-light',
    back: '--action-soft',
    minimum: 4.5,
    purpose: 'Leise Aktion beim Überfahren',
    only: 'Abend',
  },
  {
    front: '--on-action',
    back: '--action-light',
    minimum: 4.5,
    purpose: 'Hauptaktion beim Überfahren',
    only: 'Abend',
  },
];

/**
 * Gründe, auf denen Bedienelemente mit Fokus stehen. Gegen jeden misst die
 * Prüfung das Gelb des Fokus allein. Wo es 3 zu 1 nicht erreicht, muss der
 * dunkle Rand (`--focus-ring`) 3 zu 1 gegen den Grund haben (`focusOnGround`).
 * Dass der Rand zur Laufzeit an jeder Station gezeichnet wird, prüft
 * `e2e/fokus.spec.ts`.
 */
export const FOCUS_GROUNDS: Array<{ ground: string; purpose: string }> = [
  { ground: '--bg', purpose: 'Seitengrund' },
  { ground: '--bg-deep', purpose: 'tiefer Seitengrund' },
  { ground: '--paper', purpose: 'Lesefläche' },
  { ground: '--paper-2', purpose: 'zweite Fläche' },
  { ground: '--paper-warm', purpose: 'Sandsteinfläche' },
  { ground: '--reward-soft', purpose: 'Gewinnfläche' },
  { ground: '--hint-soft', purpose: 'Hinweisfläche' },
  { ground: '--action-soft', purpose: 'gewählte Fläche' },
  { ground: '--sky-top', purpose: 'Himmel oben' },
  { ground: '--sky-bottom', purpose: 'Himmel unten' },
  { ground: '--land', purpose: 'Land der Karte' },
  { ground: '--neighbor', purpose: 'Nachbarland der Karte' },
  { ground: '--river', purpose: 'Elbe auf der Karte' },
];

/** Link- und Nebenaktionsfarbe: im Abend gilt die helle Aktionsfarbe. */
export const LINK_PAIRS: Pair[] = [
  { front: '--link', back: '--paper', minimum: 4.5, purpose: 'Links und Nebenaktionen' },
  { front: '--link', back: '--paper-2', minimum: 4.5, purpose: 'Links auf zweiter Fläche' },
];
