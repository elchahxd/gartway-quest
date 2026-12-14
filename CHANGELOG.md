# Änderungen

Das Format folgt „Keep a Changelog“, die Fassungen folgen Semantic Versioning.

## 0.1.2 · 2026-12-14

Barrierefreiheit nach WCAG 2.1 auf Stufe AA, Fehlerwege der Schnittstelle und Import des Übergabepakets. Die Selbstprüfung mit Prüfskripten, dem Screenreader NVDA und dem Kontrastdesign von Windows steht in `docs/barrierefreiheit.md`.

### Behoben

- Kontrast im Abendthema: Hauptknöpfe, die als Link gebaut sind, die Marke „Eure Entscheidung“ und Überschriften auf Verläufen erreichen 4,5 : 1. Vorher lag der Text auf den Hauptknöpfen bei 1,14 : 1.
- Fokus: Ein dunkler Rand neben dem gelben Ring zeigt den Fokus an jedem Bedienelement in allen vier Themen mit mindestens 3 : 1. Vorher lag er im Thema Tag an mehr als einem Viertel der Tabstopps darunter.
- Nach Speichern, Anlegen, Löschen, Einreichen, „Weiter versuchen“, „Vorlesen starten“ und nach jedem Seitenwechsel steht der Fokus auf einem festen Ziel statt auf der Seite.
- Statusmeldungen gehen über stehende Ansageregionen. Screenreader sagen „Freigabe gespeichert.“, „Euer Bild ist eingereicht …“ und „Bereit für unterwegs.“ an. Eine Meldung kommt als ein Stück, Absätze trennt ein Leerzeichen. Die laufende Übersicht sagt sich nicht mehr bei jeder Aktualisierung an.
- Die Einordnung im Kompetenzraster speichert erst mit dem Knopf, nicht schon beim Wählen mit den Pfeiltasten.
- „Neues Gerät“ und „Kopie jetzt löschen“ fragen vorher nach. Ein abgemeldetes Gerät meldet „Neu anmelden“ und behält seine noch nicht gesendeten Ereignisse.
- Darstellung bei 200 und 400 Prozent Zoom: Die Galeriewand scrollt, statt Text abzuschneiden. Die Ortsmarken nennen ihren Stand als Text, „Dresden“ bleibt sichtbar, die Tabellen der Lehrkräfte stapeln früher, und der Gewinntext eines Spiels bleibt sichtbar.
- Obersorbische Wendungen tragen ihre Sprache, auch in Ansagen. Das Vorlesen spricht sie nicht mit der deutschen Stimme. Das Inhaltsformat kennt dafür `[Wendung]{lang=hsb}`, `content:check` meldet fehlende Auszeichnungen (Inhaltspaket 1.1.2).
- Sprunglink auch auf der Galeriewand, eindeutige Kennungen in den Puzzlezeichnungen, Überschriften statt fett gesetzter Absätze, Orte des QR-Druckbogens als Text, sichtbare Legende der Kürzel zur Herkunft, Beitrittslink „Beitrittsseite öffnen“.
- Zustände nicht nur über Farbe: Der gewählte Begriff, das Band „gut geschätzt“, das Ziehziel und das Finale haben Rahmen, Streifen oder Legende. Puzzleteile haben einen sichtbaren Rand.
- Die Vorleseleiste liest im Zuordnen jeden Begriff und im Puzzle jedes Teil, die Hervorhebung hebt sich mit Kontrast ab, die Pause hält auch am Satzende. Ohne Stimme auf dem Gerät nennt die Leiste, für wie viele Sätze es eine Aufnahme gibt. 27 neue Aufnahmen.
- Bildbeschreibungen: Collagen sind überall gleich beschrieben, die Namen der Puzzleteile verraten die Lösung nicht, Illustrationen und Sammelkiste folgen der einfachen Sprache.
- Dilemma: Nach 40 Stimmen nennt die Ansage die Grenze statt „Stimme gezählt“.
- Wortabstände, die der Screenreader in Chrome zusammenzog: im Knopf eines Paars beim Zuordnen, im Itemdialog und im Ablauf der Freigabe.
- Felder mit Fehler tragen `aria-invalid` und die Meldung als Beschreibung.
- Fällt das Netz während eines Abgleichs weg, legt das Gerät keine zusätzliche Offline-Phase (E10) von null Sekunden mehr an. Die Offline-Phase endet erst mit einem Abgleich, der nach ihrem Beginn startet.

### Sicherheit und Datenschutz

- Bei Fehlern ab Status 500, in der Löschregel und im Demo-Dienst protokolliert die Schnittstelle nur Fehlercode, Routenmuster und eine feste Meldung. Meldung, SQL und Parameter eines Datenbankfehlers gelangen nicht mehr ins Protokoll.
- Eine abgebrochene Datenbankverbindung, etwa beim Neustart der Datenbank, beendet Schnittstelle und Demo-Dienst nicht mehr. Beide schreiben eine JSON-Zeile mit Fehlercode und bauen die Verbindung neu auf. Der Demo-Dienst schreibt sein Protokoll wie die Schnittstelle als JSON-Zeilen.
- Der Import des Übergabepakets lässt nur Pfade innerhalb des Ziels zu, prüft und rendert alles, bevor er schreibt, und legt Inhalte erst in ein temporäres Verzeichnis. Der Export nennt die Prüfsumme von `SHA256SUMS` für die getrennte Übermittlung, der Import vergleicht sie mit `--pruefsumme`.

### Geändert

- `verweise:check` und `tests:bericht` laufen unter Windows wie unter Linux. `verweise:check` prüft auch genannte Testdateien und Testnamen, `contrast:check` jedes Farbpaar der Stylesheets.
- Doku, README und Erklärung zur Barrierefreiheit nach der Selbstprüfung berichtigt. Die Erklärung nennt den Stand der Vereinbarkeit vom Dezember 2026 und dass eine Prüfung durch eine unabhängige Stelle aussteht.

### Prüfung

- Bedienung von Hand am 7. Dezember 2026 auf iPad (10. Generation) mit Safari, MacBook mit M1 mit Safari und Google Pixel mit Chrome, ohne Auffälligkeiten. Festgehalten in `docs/erprobung.md`, dort auch, was offen ist: Offline-Ablauf mit Flugmodus, Vorlesen offline, Screenreader und Systemversionen. README, `docs/barrierefreiheit.md`, `docs/leistung.md` und `docs/tests.md` verweisen darauf.
- Selbstprüfung im Dezember 2026 mit Prüfskripten in fünf Engines, NVDA mit Firefox und Chrome und dem Kontrastdesign „Kontrast Weiß“ in Edge: Die Demo erfüllt alle Erfolgskriterien der WCAG 2.1 auf Stufe A und AA, die auf sie zutreffen. VoiceOver, TalkBack und eine unabhängige Prüfung stehen aus.
- Neue Tests unter anderem für Fokus in allen Themen, Fokus nach Aktionen, Ansagen, Gerätewechsel, Darstellung bei Zoom, Sprache von Teilen, Nicht-Text-Kontrast, Vorleseleiste, Protokolle bei Datenbankfehlern, Pfade im Übergabepaket und den Abgleich bei wegfallendem Netz. Der Köder-Test im Container prüft auch einen Fehler mit Status 500 und eine abgebrochene Datenbankverbindung. Zahlen in `docs/tests.md`.

## 0.1.1 · 2026-12-01

### Geändert

- Gruppenansicht und Gruppenbericht ordnen die Ereignisse neu zu: Teamleistung aus E1 und E2 (Stationen begonnen und abgeschlossen), Problemlösung aus E3 bis E6, Beteiligung aus E7 und E8 (Eingaben je Position, gemeinsame Entscheidungen). Vorher stützte sich Teamleistung auf E7 und E8 und Beteiligung auf E1, E2, E9 und E10.
- Bearbeitungszeit (E9) und Offline-Phasen (E10) stehen getrennt unter „Hinweise zum Kontext“ und zählen zu keinem der drei Bereiche. Die Schnittstelle liefert sie im neuen Feld `context`.
- Co-Entwicklung mit festem Tagesplan von sechs Stunden in der Unterrichtszeit und vier Workshops mit Arbeitsstand und Leitfrage.
- Ortsschilder auf der Karte richten sich nach der Textbreite, Überschriften ohne Silbentrennung.
- „Für unterwegs“ zeigt Umfang und Stand ohne Entwicklerangaben, „Weitergeben“ nennt die nächste Rolle am Gerät.
- Szenenbilder bleiben auf breiten Flächen oben verankert.
- Vorlesen überspringt Text in zugeklappten Details, Aufnahmen für „Bereit für unterwegs“ und „Jetzt am Gerät“.
- Betrieb der Demo bei Google Cloud in Frankfurt am Main, beschrieben in `docs/betrieb.md`, Impressum und Datenschutzhinweise mit dem Anbieter.

### Behoben

- Der Hinweis „Eine neue Fassung der App ist bereit.“ erscheint nur noch, wenn neben der laufenden Fassung eine neue wartet. Beim ersten Öffnen konnte er erscheinen, obwohl es keine ältere Fassung gab, und lag dann über der Hauptaktion unten auf der Seite.

### Prüfung

- Einheitentest je Bereich mit den Ereignisarten, Schnittstellentest und End-to-End-Test der Gruppenansicht für die neue Zuordnung. Bildschirmfotos der Gruppenansicht neu erzeugt.

## 0.1.0 · 2026-11-29

Erste Fassung als Demo mit Beispielinhalten.

### Spielbereich

- Sachsen-Karte als Pop-up-Buch mit vier Orten und Liste der Orte als zweite Ansicht.
- Schnellweg ohne Klasse: Schätzfrage an der Bastei, gewonnenes Item, vorbereitetes Studio.
- Fünf Formate: Schätzfrage, Puzzle, Zeitstrahl, Zuordnen und Dilemma, je mit Hinweisen, drei Versuchen und Auflösung, vollständig mit Tastatur und Schaltern bedienbar.
- Quest „Was ist sächsisch?“ mit Bastei, Freiberg, Bautzen und der finalen Quest an der Albrechtsburg Meißen.
- Beitreten mit Klassencode, Gruppenwahl und Gruppenfigur, Sammelkiste mit Fortschritt.
- Ortsbestätigung über QR-Code, Standort oder Klassenzimmer-Variante.
- Offline spielen nach „Für unterwegs laden“, Abgleich ohne doppelte Ereignisse, auch nach einem Neustart.
- Collage-Studio: Bild der Gruppe aus den gewonnenen Items, Vorschau im Browser, PNG vom Server.
- Installierbar als App mit Icon, Manifest und Startbildern für iPad hoch und quer.

### Lehrkräftebereich

- Lerngruppen anlegen, Orte freigeben, Gruppen verwalten, Quest abschließen.
- Beispielklasse zum Ansehen und eigene Kopie für 24 Stunden.
- Laufende Übersicht über einen Kanal ohne Neuladen, anhaltbar.
- Gruppenansicht mit Kompetenzraster, jede Aussage mit Herkunft aus den Ereignissen, Einordnung nur durch die Lehrkraft.
- Gruppenbericht zum Drucken mit Formulierungsentwürfen, Löschen einer Gruppe.
- Bildbeiträge freigeben und widerrufen, Galeriewand für Bildschirme im Raum, offene Schnittstelle für freigegebene Bilder.
- Werkstatt-Modus mit Rückmeldungen der Gruppen, Auswertung, Versionsvergleich und Bewertungsbogen.

### Betrieb und Daten

- Container mit PostgreSQL 18, Schnittstelle und Caddy, Demo-Daten über das Profil `demo`, ohne Profil eine leere Instanz als Grundlage für den Schulbetrieb, nutzbar erst mit einem Identitätsanbieter über OIDC oder SAML.
- Löschfristen im Prozess der Schnittstelle mit Protokoll ohne Inhalte.
- Verschlüsselte Sicherung, Übergabepaket an eine andere Stelle mit Prüfsummen.
- Betriebshandbuch, Übergabe, Datenschutz-Architektur, Sicherheit, Abhängigkeiten mit Alternativen.

### Barrierefreiheit

- Einstellungen für Vorlesen, einfache Sprache, Schrift bis 200 Prozent, hohen Kontrast, Abendstimmung, Tempo und weniger Bewegung.
- Vorlesen mit Stimmen des Geräts, ohne solche Stimme mit Aufnahmen für Schnellweg und Bastei.
- Selbstprüfung nach WCAG 2.1 AA mit Tabelle je Erfolgskriterium in `docs/barrierefreiheit.md`.

### Prüfung

- `pnpm check` mit Einheitentests, Abdeckung der Kernmodule, End-to-End-Tests in Chromium, Firefox und WebKit und Hauptweg gegen den Container. Zahlen in `docs/tests.md`.
