/**
 * Angaben zum Betreiber dieser Demo für Impressum und Datenschutz.
 * Wer die Anwendung übernimmt, ersetzt diese Datei durch die eigenen Angaben.
 */
export const OPERATOR = {
  name: 'Gartway',
  owner: 'Chahid El Aaouadi',
  street: 'Launhardtstraße 11',
  city: '60314 Frankfurt am Main',
  email: 'kontakt@gartway.de',
  /** Anzeige und Wählnummer ohne Leerzeichen für den Link */
  phone: { label: '+49 176 40421193', dial: '+4917640421193' },
  vatId: 'DE466664967',
  /** Zuständige Aufsichtsbehörde für den Datenschutz am Sitz des Betreibers */
  supervisoryAuthority: {
    name: 'Hessische Beauftragte für Datenschutz und Informationsfreiheit',
    short: 'HBDI',
  },
  /** Hosting der Demo, mit Vertrag zur Auftragsverarbeitung */
  hosting: {
    name: 'Google Cloud EMEA Limited',
    address: 'Velasco, Clanwilliam Place, Dublin 2, Irland',
    location: 'Frankfurt am Main (Deutschland)',
    /** Kurzname im Fließtext */
    short: 'Google',
    /** Vertrag zur Auftragsverarbeitung nach Art. 28 DSGVO, englischer Name */
    agreement: 'Cloud Data Processing Addendum',
    /** Mögliche Übermittlung in ein Drittland und ihre Absicherung */
    transfer: {
      recipient: 'Google LLC',
      destination: 'in die USA',
      /** Englischer Name, die Seite zeichnet ihn als Englisch aus */
      framework: 'EU-US Data Privacy Framework',
      clauses: 'Standardvertragsklauseln',
    },
  },
} as const;
