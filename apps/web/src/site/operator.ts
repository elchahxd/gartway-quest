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
    name: 'Hetzner Online GmbH',
    address: 'Industriestr. 25, 91710 Gunzenhausen',
    location: 'Deutschland',
  },
} as const;
