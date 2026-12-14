import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ButtonLink, PaperCard } from '../../design/components/index.ts';
import { Header } from '../../layout/Header.tsx';
import { OPERATOR } from '../../site/operator.ts';

/** Die rechtlichen und erklärenden Seiten, auf jeder Infoseite gleich (WCAG 2.4.5) */
export function InfoLinks() {
  return (
    <nav className="info-page__links" aria-label="Weitere Seiten">
      <Link to="/ueber">Über diese Demo</Link>
      <Link to="/impressum">Impressum</Link>
      <Link to="/datenschutz">Datenschutz</Link>
      <Link to="/barrierefreiheit">Barrierefreiheit</Link>
    </nav>
  );
}

function InfoPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="info-page">
      <Header
        middle={
          <ButtonLink to="/" variant="quiet" icon="back">
            Zur Karte
          </ButtonLink>
        }
      />
      <main id="inhalt" className="info-page__main">
        <PaperCard depth={2} textured as="article" className="info-page__sheet">
          <h1>{title}</h1>
          {children}
        </PaperCard>
        <InfoLinks />
      </main>
    </div>
  );
}

function Address({ phone = false }: { phone?: boolean }) {
  return (
    <address className="info-page__address">
      {OPERATOR.name}
      <br />
      Inhaber {OPERATOR.owner}
      <br />
      {OPERATOR.street}
      <br />
      {OPERATOR.city}
      <br />
      E-Mail <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>
      {phone && (
        <>
          <br />
          Telefon <a href={`tel:${OPERATOR.phone.dial}`}>{OPERATOR.phone.label}</a>
        </>
      )}
    </address>
  );
}

export function AboutPage() {
  return (
    <InfoPage title="Über diese Demo">
      <p className="info-page__lead">
        Gartway Quest ist eine Web-App für Lern-Quests an Orten, gedacht für Schulklassen der Stufen
        4 bis 8. Gruppen besuchen die Orte in freier Reihenfolge, spielen dort kurze Spiele und
        sammeln Items. Nach der letzten Aufgabe gestalten sie aus ihren Items ein gemeinsames Bild
        für eine Galeriewand.
      </p>
      <p>
        Diese Demo zeigt die Quest „Was ist sächsisch?“ mit der Bastei, Freiberg, Bautzen und der
        Albrechtsburg Meißen. Alle Texte sind Beispielinhalte und fachlich nicht geprüft. Gebäude
        und Landschaften sind eigene, vereinfachte Zeichnungen.
      </p>
      <h2>Was die App kann</h2>
      <p>
        Ein Gerät je Gruppe tritt mit dem Klassencode bei. Die App funktioniert auch ohne Netz und
        gleicht später ab, ohne dass etwas doppelt ankommt. Lehrkräfte sehen Beobachtungen auf Ebene
        der Gruppe. Es gibt keine Noten, keine Punkte und keine Rangfolge, und es entsteht kein
        Datensatz über ein einzelnes Kind.
      </p>
      <p>
        In den Einstellungen lassen sich Schriftgröße bis 200 Prozent, einfache Sprache, hoher
        Kontrast, eine Abendstimmung, weniger Bewegung und das Tempo der Animationen einstellen.
      </p>
      <h2>Was hinter der Demo steht</h2>
      <p>
        Gartway Quest ist ein quelloffenes Produkt von Gartway. Der Code steht unter der Lizenz
        EUPL-1.2, Inhalte und Grafiken unter CC BY-SA 4.0. Die Karte beruht auf den gemeinfreien
        Daten von Natural Earth. Die Aufnahmen zum Vorlesen entstanden mit der freien Stimme
        Thorsten-Voice von Thorsten Müller. Die App lädt nichts von fremden Servern und setzt keine
        Cookies außer der Sitzung von Lehrkräften. Alle Zeichnungen nebeneinander zeigt die Seite{' '}
        <Link to="/illustrationen">Illustrationen</Link>.
      </p>
      <ul className="info-page__links info-page__licenses" aria-label="Lizenztexte">
        <li>
          <a href="/lizenzen/EUPL-1.2.txt">Lizenztext EUPL-1.2</a>
        </li>
        <li>
          <a href="/lizenzen/CC-BY-SA-4.0.txt">Lizenztext CC BY-SA 4.0</a>
        </li>
        <li>
          <a href="/lizenzen/dritte.md">Lizenzen der mitgelieferten Bibliotheken</a>
        </li>
        <li>
          <a href="/lizenzen/weitere.md">Weitere Lizenzen, etwa der Schriften</a>
        </li>
      </ul>
      <div className="info-page__actions">
        <ButtonLink to="/ausprobieren/bastei">An der Bastei ausprobieren</ButtonLink>
        <ButtonLink to="/beitreten" variant="secondary">
          Mit Klassencode beitreten
        </ButtonLink>
      </div>
    </InfoPage>
  );
}

export function ImprintPage() {
  return (
    <InfoPage title="Impressum">
      <p>Angaben nach § 5 Digitale-Dienste-Gesetz</p>
      <Address phone />
      <h2>Umsatzsteuer</h2>
      <p>Umsatzsteuer-Identifikationsnummer nach § 27a UStG: {OPERATOR.vatId}</p>
      <h2>Über diese Seite</h2>
      <p>
        Diese Seite ist eine Demo von Gartway mit Beispielinhalten. Die Inhalte der Quest sind
        fachlich nicht geprüft und dienen nur dazu, die Anwendung zu zeigen.
      </p>
    </InfoPage>
  );
}

export function PrivacyPage() {
  const { hosting, supervisoryAuthority } = OPERATOR;
  return (
    <InfoPage title="Datenschutz">
      <p className="info-page__lead">
        Diese Erklärung gilt für die öffentliche Demo von Gartway Quest. Die App ist so gebaut, dass
        möglichst wenig Daten entstehen. Es gibt keinen Datensatz über ein einzelnes Kind, keine
        Analyse- oder Zähldienste, keine Anfragen an fremde Server und kein Cookie für Gruppen.
      </p>
      <h2>Verantwortlich</h2>
      <p>Betreiber der Demo und verantwortlich für die Verarbeitung ist:</p>
      <Address phone />
      <h2>Hosting</h2>
      <p>
        Die Demo läuft auf einem Server, den Gartway bei der {hosting.name}, {hosting.address},
        mietet. Der Server steht in {hosting.location}. Oberfläche, Schnittstelle und Datenbank
        laufen dort zusammen. {hosting.short} stellt nur die Technik bereit und verarbeitet die
        Daten in unserem Auftrag nach dem <span lang="en">{hosting.agreement}</span> (Art. 28
        DSGVO).
      </p>
      <p>
        Eine Übermittlung an {hosting.transfer.recipient} {hosting.transfer.destination} ist nicht
        ausgeschlossen. Sie ist über das <span lang="en">{hosting.transfer.framework}</span> und{' '}
        {hosting.transfer.clauses} abgesichert.
      </p>
      <p>
        Schriften, Karte, Bilder und Programmteile kommen vom selben Server. Es gibt keine
        Schriften, Karten oder Dienste anderer Anbieter, nichts wird von fremden Servern
        nachgeladen.
      </p>
      <h2>Beim Aufruf der Seiten</h2>
      <p>
        Um eine Seite auszuliefern, braucht der Server die IP-Adresse eures Geräts. Sie wird nicht
        gespeichert. Der Webserver schreibt keine Zugriffsprotokolle. Antwortet der Server mit einem
        Fehler, hält er Zeitpunkt, Methode, Status und Ursache fest, ohne IP-Adresse, ohne Pfad und
        ohne Kopfzeilen. Die Schnittstelle protokolliert je Anfrage nur:
      </p>
      <ul className="info-page__list">
        <li>Zeitpunkt, Methode und Status der Anfrage und ihre Dauer,</li>
        <li>
          die Art der Adresse ohne Kennungen, etwa „/api/v1/groups/:id/events“ statt der Kennung
          einer Gruppe.
        </li>
      </ul>
      <p>
        Adressen, Kopfzeilen, Inhalte, Namen, Pseudonyme und Zugangsschlüssel stehen nicht in den
        Protokollen. Je Dienst gibt es höchstens drei Protokolldateien zu 10 MB. Ist die dritte
        voll, wird die älteste überschrieben. Wird ein Dienst neu angelegt, etwa für eine neue
        Fassung der App, sind seine bisherigen Protokolle gelöscht. Um zu viele Anfragen und neue
        Kopien von einem Anschluss zu verhindern, zählt die Schnittstelle Anfragen je IP-Adresse
        höchstens eine Stunde lang, nur im Arbeitsspeicher.
      </p>
      <h2>Cookie und Speicher im Browser</h2>
      <p>
        Die Demo setzt genau ein Cookie: „gq_lehrkraft“, nur im Lehrkräftebereich nach „Selbst
        ausprobieren“. Es hält die Sitzung der eigenen Kopie und läuft mit ihr ab, spätestens nach
        24 Stunden. Weitere Cookies gibt es nicht.
      </p>
      <p>
        Im Speicher des Browsers auf eurem Gerät liegt nur, was ihr selbst nutzt: die gewählten
        Einstellungen, für eine Gruppe Zugang, Spielstand und noch nicht abgeglichene Beobachtungen,
        dazu die Dateien für die Nutzung ohne Netz. Cookie und Speicher sind technisch notwendig für
        den Dienst, den ihr ausdrücklich aufruft, und brauchen deshalb keine Einwilligung (§ 25 Abs.
        2 Nr. 2 TDDDG). Löschen lässt sich beides jederzeit in den Einstellungen des Browsers.
      </p>
      <h2>Ausprobieren ohne Klasse</h2>
      <p>
        Wer die Demo ohne Klassencode ausprobiert, etwa an der Bastei oder im vorbereiteten
        Spielstand, hinterlässt auf dem Server nichts außer dem Abruf der Seiten. Der Spielstand
        bleibt nur in der geöffneten Seite und ist nach dem Schließen weg. Die gewählten
        Einstellungen speichert der Browser auf dem Gerät, bis ihr sie dort löscht.
      </p>
      <h2>Gruppen mit Klassencode</h2>
      <p>
        Ein Gerät tritt einer Gruppe bei, die die Lehrkraft vorher angelegt hat. Gespeichert werden
        der Name der Gruppe, eine Gruppenfigur, der Zeitpunkt des Beitritts und ein
        Zugangsschlüssel, auf dem Server nur als Prüfwert. Kinder geben keine Namen ein, schreiben
        keinen Text und laden nichts hoch. Das Gerät hält Zugang, Spielstand und noch nicht
        abgeglichene Beobachtungen im Speicher des Browsers, ohne Cookie.
      </p>
      <p>
        Nur wenn die Lehrkraft die Lerngruppe als Kernzielgruppe freigegeben und die Einwilligungen
        bestätigt hat, entstehen Beobachtungen auf Ebene der Gruppe, etwa wie viele Versuche eine
        Aufgabe brauchte oder ob eine Hilfe geöffnet wurde. Standortdaten verlassen das Gerät nie.
        Ein Bildbeitrag besteht nur aus den gewählten Items und Reglerwerten, ohne Namen. Eine
        Rückmeldung im Werkstatt-Modus wird ohne Gruppe gespeichert.
      </p>
      <p>
        Eine eigene Kopie über „Selbst ausprobieren“ übernimmt die Bestätigung der Einwilligungen
        aus der Beispielklasse, damit sich das Dashboard ausprobieren lässt. Sie steht in der
        Freigabe und lässt sich dort abwählen. Die Demo ist zum Ausprobieren für Erwachsene gedacht,
        nicht für Klassen.
      </p>
      <h2>Lehrkräfte</h2>
      <p>
        Die Demo prüft niemanden. „Selbst ausprobieren“ legt eine eigene Kopie mit einem zufälligen
        Pseudonym an. Namen oder E-Mail-Adressen fragt sie nicht ab.
      </p>
      <h2>Wie lange Daten bleiben</h2>
      <ul className="info-page__list">
        <li>
          Jede Nacht gegen 03:30 Uhr setzt sich die Demo zurück. Dabei werden alle eigenen Kopien
          gelöscht, mit allem, was Besucherinnen und Besucher darin eingegeben haben: Lerngruppen,
          Gruppen, Beobachtungen, Einordnungen, Bildbeiträge und Rückmeldungen aus dem
          Werkstatt-Modus. Die Beispielklasse mit erfundenen Daten wird neu eingespielt.
        </li>
        <li>
          Eine eigene Kopie verschwindet nach 24 Stunden, spätestens mit dem nächtlichen Reset.
          „Kopie jetzt löschen“ löscht sofort.
        </li>
        <li>
          Im Schulbetrieb bleiben Gruppendaten zwölf Wochen nach Abschluss der Quest, höchstens bis
          zum Ende des Schuljahres. Eine Lehrkraft kann eine Gruppe jederzeit sofort löschen.
        </li>
        <li>
          Auf dem Gerät entfernt die App die Daten einer Gruppe beim nächsten Öffnen nach Ablauf des
          Zugangs und beim nächsten Kontakt, nachdem die Gruppe gelöscht wurde.
        </li>
        <li>
          Ein Löschprotokoll hält nur fest, welche Art von Eintrag mit welcher Kennung wann gelöscht
          wurde, ohne Inhalte. So bleibt eine Löschung auch nach einer Wiederherstellung aus der
          Sicherung wirksam.
        </li>
      </ul>
      <h2>Rechtsgrundlage</h2>
      <p>
        Gartway verarbeitet für den Betrieb der Demo nur, was technisch nötig ist, auf Grundlage
        eines berechtigten Interesses am Betrieb einer öffentlichen Vorführung (Art. 6 Abs. 1
        Buchst. f DSGVO). Daten werden nicht an Dritte weitergegeben. Was für eine Übermittlung
        außerhalb der Europäischen Union gilt, steht oben unter „Hosting“.
      </p>
      <h2>Im Schulbetrieb</h2>
      <p>
        Setzt eine Schule die App selbst ein, ist sie für die Verarbeitung verantwortlich. Wer die
        App für eine Schule betreibt, handelt dann in ihrem Auftrag. Diese Erklärung beschreibt nur
        die Demo.
      </p>
      <h2>Eure Rechte</h2>
      <p>
        Ihr habt das Recht auf Auskunft, Berichtigung, Löschung und Einschränkung der Verarbeitung
        sowie das Recht, der Verarbeitung zu widersprechen. Schreibt dazu an{' '}
        <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>.
      </p>
      <p>
        Ihr habt außerdem das Recht, euch bei einer Aufsichtsbehörde zu beschweren. Für Gartway
        zuständig ist der {supervisoryAuthority.name} ({supervisoryAuthority.short}).
      </p>
      <p className="info-page__note">Stand: November 2026.</p>
    </InfoPage>
  );
}

export function AccessibilityPage() {
  return (
    <InfoPage title="Barrierefreiheit">
      <p className="info-page__lead">
        Entwurf einer Erklärung zur Barrierefreiheit für diese Demo. Ziel ist die Konformität mit
        WCAG 2.1 auf Stufe AA. Der Stand beruht auf einer Selbstprüfung, nicht auf einer Prüfung
        durch eine unabhängige Stelle.
      </p>
      <h2>Stand der Vereinbarkeit</h2>
      <p>
        Nach der Selbstprüfung vom Dezember 2026 erfüllt die Demo alle Erfolgskriterien der WCAG 2.1
        auf Stufe A und AA, die auf sie zutreffen. Sieben treffen nicht zu: Die Demo hat keine
        Videos, ihre Tonaufnahmen lesen nur Text vor, sie fragt keine Angaben zur Person ab und wird
        nicht über Bewegung des Geräts gesteuert. Eine Prüfung durch eine unabhängige Stelle steht
        noch aus.
      </p>
      <h2>Was eingebaut ist</h2>
      <ul className="info-page__list">
        <li>
          Einstellungen über die feste Schaltfläche oben rechts: Vorlesen, einfache Sprache,
          Schriftgröße bis 200 Prozent, hoher Kontrast, Abendstimmung, Tempo und weniger Bewegung.
          Sie gelten nur auf diesem Gerät.
        </li>
        <li>
          Vorlesen nutzt eine deutsche Stimme, die auf dem Gerät arbeitet. Texte gehen nie an einen
          Dienst im Netz. Hat das Gerät keine solche Stimme, liest die App auf dem Schnellweg und an
          der Bastei Aufnahmen einer freien Stimme vor, auch ohne Netz. Obersorbische Wendungen sind
          als eigene Sprache ausgezeichnet. Sie liest eine obersorbische Stimme auf dem Gerät. Gibt
          es keine, sagt die deutsche Stimme an ihrer Stelle „ein Wort auf Obersorbisch“ oder
          „Wörter auf Obersorbisch“, statt sie falsch auszusprechen.
        </li>
        <li>
          Jedes Spiel geht vollständig mit der Tastatur und mit Schaltern. Ziehen ist immer nur ein
          zusätzlicher Weg, Gesten mit mehreren Fingern gibt es nicht. Kein Spiel hat ein Zeitlimit.
        </li>
        <li>
          Informationen stehen nie nur in einer Farbe. Text und Hintergrund haben mindestens ein
          Kontrastverhältnis von 4,5 zu 1, maschinell geprüft für alle Themen.
        </li>
        <li>
          Gewonnene Items, Rückmeldungen und der Abgleich sind als Ansage für Screenreader
          ausgezeichnet, Puzzleteile nennen Platz und Inhalt. NVDA sagt das in Firefox und Chrome
          unter Windows an. Mit VoiceOver und TalkBack ist das noch nicht geprüft.
        </li>
        <li>
          Die laufende Übersicht der Lehrkräfte und die Galeriewand aktualisieren sich selbst und
          lassen sich anhalten.
        </li>
      </ul>
      <h2>Stand der Selbstprüfung</h2>
      <p>
        Maschinell geprüft mit axe-core in Chromium und WebKit sowie mit Tests nur über die
        Tastatur, bei 200 Prozent Schrift und hohem Kontrast. In Chromium, Firefox und WebKit
        geprüft sind außerdem die Tabulatorfolge, der sichtbare Fokus an jeder Station, der Kontrast
        jeder Textzeile, der Umbruch bei 320 Pixeln Breite und bei Zoom bis 400 Prozent sowie
        größere Textabstände. Ein grüner Lauf von axe-core ist keine Bestätigung der Konformität.
        Auf echten Geräten ist die Demo bisher nur von Hand bedient worden, im Dezember 2026 auf
        einem iPad und einem MacBook mit Safari und auf einem Google Pixel mit Chrome. Mit dem
        Screenreader NVDA unter Windows ist der Stand vom Dezember 2026 in Firefox und Chrome
        geprüft, gesteuert von einem Skript, mit dem Kontrastdesign von Windows die Darstellung in
        Edge. VoiceOver und TalkBack haben die Demo noch nicht geprüft. Die Ergebnisse je
        Erfolgskriterium stehen in der Dokumentation der Anwendung.
      </p>
      <h2>Bekannte Grenzen</h2>
      <p>
        Vorlesen hängt von den Stimmen des Geräts ab. Ohne deutsche Stimme gibt es Aufnahmen nur für
        den Schnellweg und die Bastei, Sätze mit einer selbst gewählten Zahl nur für einzelne Werte.
        Fehlen für eine Ansicht Aufnahmen, sagt die Vorleseleiste, wie viele Sätze sie überspringt.
        Die gezeichneten Szenen haben eine kurze Bildbeschreibung. Was sie zeigen, nennen außerdem
        die Einführung und die Stationen der Orte als Text. Die Kamera zum Lesen von QR-Codes lässt
        sich jederzeit durch die Klassenzimmer-Variante ersetzen. Ob ein Screenreader obersorbische
        Wendungen obersorbisch ausspricht, hängt von seinen Stimmen ab.
      </p>
      <h2>Kontakt</h2>
      <p>
        Hinweise auf Barrieren nehmen wir gern per E-Mail an{' '}
        <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a> entgegen. Wir antworten so bald
        wie möglich und nennen, bis wann eine Lösung möglich ist.
      </p>
      <p className="info-page__note">Stand dieses Entwurfs: Dezember 2026.</p>
    </InfoPage>
  );
}
