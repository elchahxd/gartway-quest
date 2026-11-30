# Gestaltung

Die Oberfläche folgt der Leitidee „Sachsen aus Papier“. Die Welt der App sieht aus wie ein Pop-up-Buch aus geschichtetem, farbigem Papier. Anklänge an Scherenschnitt, erzgebirgische Schwibbögen, Elbsandstein und das Kobaltblau sächsischen Porzellans sind gewollt, kopiert wird nichts davon.

## Feste Merkmale

| Merkmal                                          | Umsetzung                                                                                                                                  | Prüfung                                                        |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Drei Tiefenebenen je Szene                       | Baustein `PaperLayers` mit genau den Ebenen `back`, `middle`, `front`                                                                      | Bildschirmfotos                                                |
| Licht von links oben, Schatten nach rechts unten | Schatten `--shadow-1` bis `--shadow-3` und `drop-shadow` der Ebenen mit positivem Versatz                                                  | Bildschirmfotos                                                |
| Feine Papierstruktur                             | SVG-Filter `paper-noise` auf großen Flächen und eine gekachelte Rauschgrafik in `.paper-texture`, im hohen Kontrast abgeschaltet           | Bildschirmfotos                                                |
| Karte: Elbe als hellstes, glänzendes Band        | heller Fluss (`--river-bright`) mit Kante und Glanz, das Stück Meißen bis Bastei breiter darüber (`map/stretch.ts`), Glanzlauf beim Öffnen | Einheitentests in `apps/web/test/map.test.ts`, Bildschirmfotos |
| Spielansicht: Aufgabe und Item nebeneinander     | Baustein `PlayFrame`, auf schmalen Geräten steht das Item als Leiste über der Aufgabe                                                      | Bildschirmfotos                                                |
| Kontrast                                         | Text mindestens 4,5 zu 1, große Schrift, Bedienelemente und Fokus mindestens 3 zu 1                                                        | `pnpm contrast:check` (maschinell geprüft)                     |
| Trefferflächen                                   | mindestens 48 × 48 px über `--target-min`                                                                                                  | Bildschirmfotos, Code                                          |
| Fokus                                            | Kerzengelb mit dunklem Rand, auf jedem Grund sichtbar                                                                                      | `pnpm contrast:check`, Bildschirmfotos                         |
| Bewegung                                         | höchstens 600 ms, ruhige Fassung für `prefers-reduced-motion` und die Einstellung „Bewegung reduzieren“                                    | Code (`MAX_DURATION` in `design/motion/Motion.tsx`)            |

## Farben

| Name             | Wert                                       | Rolle                                                                        |
| ---------------- | ------------------------------------------ | ---------------------------------------------------------------------------- |
| Kobalt           | `#1d4aa8`                                  | Leitfarbe, Hauptaktionen, Links                                              |
| Porzellan        | `#f8fafd`                                  | ruhige, deckende Leseflächen                                                 |
| Himmelpapier     | `#dcebf2`                                  | Seitengrund                                                                  |
| Sandstein        | `#ddbf8e`                                  | Land, warme Flächen                                                          |
| Tannengrün       | `#3f7d5c`                                  | Wald, Erfolg                                                                 |
| Elbe-Türkis      | `#4fc0c6`, hell `#b5ebee`, Glanz `#f4ffff` | Fluss, auf der Karte hell                                                    |
| Kerzengelb       | `#f4be38`                                  | Belohnungen, Fokus, Griffe von Regler und Schalter, nie Hinweise oder Fehler |
| Heller Sandstein | `#f1e1c4` mit Rand `#8d6a36`               | Hinweise, Fehlversuche, Fehler, Musterabzeichen                              |
| Graublau         | `#7a879f`                                  | Ränder von Bedienelementen, mindestens 3 zu 1                                |
| Nachtblau        | `#14213f`                                  | Schrift, Abendstimmung                                                       |

Die Themen „hoher Kontrast“ und „Abend“ überschreiben nur die Bedeutungsvariablen (`--text`, `--paper`, `--action` und so weiter). Sie lassen sich auf jedes Element anwenden (`data-theme`, `data-contrast`), die Musterseite zeigt alle Themen nebeneinander.

## Schrift

- Fraunces für Überschriften und Ortsnamen, mit den Achsen `SOFT` und `WONK` für eine weiche, verspielte Form.
- Atkinson Hyperlegible Next für alles, was gelesen werden muss.
- Grundgröße 16 px auf Telefonen und 18 px ab Tablets, mal dem Schriftfaktor aus den Einstellungen (100 bis 200 Prozent).
- Der breite Aufbau der Karte hängt an einer Container-Abfrage in `rem`. Bei großer Schrift gilt deshalb automatisch der gestapelte Aufbau.

## Bausteine

Alle Bausteine liegen in `apps/web/src/design/` und kommen ohne UI-Paket aus: Schaltfläche, Papierkarte, Dialog, Seitenleiste, Fortschritt, Statusmeldung, Reiter, Schieberegler, Umschalter, Sprechblase, Abzeichen, Ladeanzeige als Papierfalte, Papierebenen, Papierboden für einfache Seiten. Die Statusmeldung kennt `info`, `success`, `hint` für Tipps und Fehlversuche und `problem` für etwas, das nicht geklappt hat. Inaktive Schaltflächen sind Papier mit gestricheltem Rand. Der Lehrkräftebereich nutzt kleine Balken (`views/teacher/MiniBar.tsx`) neben Zahlen, die Zahl bleibt als Text. Bewegungsbausteine mit Motion: Einflug, Federn, Flug in die Sammelkiste, Papierschnipsel, jeweils mit ruhiger Fassung.

Die Musterseite `/muster` zeigt alle Bausteine in allen Themen. Sie existiert nur im Entwicklungsmodus (`pnpm dev`).

## Zwei Welten

Der Spielbereich ist farbig und verspielt. Der Lehrkräftebereich nutzt dieselben Farben ruhig, mit klaren Tabellen und viel Weißraum, ohne Spielelemente.

## Bildschirmfotos

Mit `SCREENSHOT_DIR` nimmt `pnpm screenshots` jede Ansicht in drei Größen auf (iPad quer 1180 × 820, Telefon 390 × 844, Rechner 1440 × 900) und zusätzlich bei 200 Prozent Schrift, in den drei Größen jeweils mit einer axe-Prüfung. Ohne die Variable entstehen die Bilder der Dokumentation in `docs/bilder/`, dazu die Übersicht mit Alternativtexten in [`docs/bilder/README.md`](bilder/README.md) und drei Bilder mit doppelter Pixeldichte in [`docs/bilder/konzept/`](bilder/konzept/). `SCREENSHOT_VIEWS` wählt Ansichten aus. Lade-, Fehler- und leere Zustände nimmt `e2e/screenshots/zustaende.spec.ts` nur mit `SCREENSHOT_STATES_DIR` auf, damit kein Fehlerzustand in `docs/bilder/` landet.
