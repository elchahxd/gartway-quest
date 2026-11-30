/**
 * Festgelegte Farbpaare. Text braucht 4,5 zu 1, große Schrift,
 * Bedienelemente und Ränder von Bedienelementen 3 zu 1.
 */
export interface Pair {
  /** Mehrere Namen: Es genügt, wenn einer davon den Wert erreicht (Fokus aus Ring und Rand). */
  front: string | string[];
  back: string;
  minimum: 4.5 | 3;
  purpose: string;
}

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
    front: ['--focus', '--focus-ring'],
    back: '--paper',
    minimum: 3,
    purpose: 'Fokusanzeige auf Lesefläche',
  },
  {
    front: ['--focus', '--focus-ring'],
    back: '--paper-2',
    minimum: 3,
    purpose: 'Fokusanzeige auf zweiter Fläche',
  },
  {
    front: ['--focus', '--focus-ring'],
    back: '--bg',
    minimum: 3,
    purpose: 'Fokusanzeige auf Seitengrund',
  },
  { front: '--focus', back: '--focus-ring', minimum: 3, purpose: 'Fokusring gegen seinen Rand' },
];

/** Link- und Nebenaktionsfarbe: im Abend gilt die helle Aktionsfarbe. */
export const LINK_PAIRS: Pair[] = [
  { front: '--link', back: '--paper', minimum: 4.5, purpose: 'Links und Nebenaktionen' },
  { front: '--link', back: '--paper-2', minimum: 4.5, purpose: 'Links auf zweiter Fläche' },
];
