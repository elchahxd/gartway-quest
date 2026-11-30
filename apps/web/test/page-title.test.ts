import { describe, expect, it } from 'vitest';
import { SITE_TITLE, titleOf } from '../src/layout/pageTitle.ts';

function page(html: string) {
  document.body.innerHTML = html;
  return document;
}

describe('Seitentitel', () => {
  it('nimmt die Hauptüberschrift des Inhalts', () => {
    expect(
      titleOf(page('<header><h1>Kopf</h1></header><main id="inhalt"><h1>Bastei</h1></main>')),
    ).toBe(`Bastei | ${SITE_TITLE}`);
  });

  it('fasst Zeilenumbrüche und Leerzeichen zusammen', () => {
    expect(titleOf(page('<main id="inhalt"><h1>\n  Gruppe\n  Fischotter </h1></main>'))).toBe(
      `Gruppe Fischotter | ${SITE_TITLE}`,
    );
  });

  it('bevorzugt einen ausdrücklichen Titel, etwa für den Bereich einer Lerngruppe', () => {
    expect(
      titleOf(
        page(
          '<main id="inhalt"><h1>Klasse 6b</h1><h2 data-page-title="Übersicht, Klasse 6b">Übersicht</h2></main>',
        ),
      ),
    ).toBe(`Übersicht, Klasse 6b | ${SITE_TITLE}`);
  });

  it('nennt ohne Überschrift nur den Namen der Anwendung', () => {
    expect(titleOf(page('<main id="inhalt"><p>Wird geladen</p></main>'))).toBe(SITE_TITLE);
  });
});
