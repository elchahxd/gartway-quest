# Änderungen

Das Format folgt „Keep a Changelog“, die Fassungen folgen Semantic Versioning.

## Unveröffentlicht

### Prüfung

- Bedienung von Hand am 7. Dezember 2026 auf iPad (10. Generation) mit Safari, MacBook mit M1 mit Safari und Google Pixel mit Chrome, ohne Auffälligkeiten. Festgehalten in `docs/erprobung.md`, dort auch, was offen ist: Offline-Ablauf mit Flugmodus, Vorlesen offline, Screenreader und Systemversionen. README, `docs/barrierefreiheit.md`, `docs/leistung.md` und `docs/tests.md` verweisen darauf.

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
