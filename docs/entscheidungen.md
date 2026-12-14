# Entscheidungen

Jede Entscheidung steht mit Datum, Begründung und Folgen. Neue Einträge kommen unten dazu.

## 2026-11-27 · Node.js 26 als Laufzeit

Node.js 26 ist die aktuelle Active-LTS-Linie und wird bis April 2029 mit Sicherheitsupdates versorgt. Für einen Betrieb bis 2030 ist ein Wechsel auf Node.js 28 im Jahr 2028 eingeplant (siehe Betriebshandbuch). `engines` und `.nvmrc` legen Node.js 26 fest.

## 2026-11-27 · pnpm 12

Aktuelle stabile Hauptversion. Bauskripte von Abhängigkeiten laufen nur nach ausdrücklicher Freigabe in `pnpm-workspace.yaml` (`allowBuilds`). Freigegeben ist nur `esbuild`.

## 2026-11-27 · TypeScript 6.0 statt 7.0

TypeScript 7.0.2 ist die neueste Version. `typescript-eslint` 8.74 unterstützt TypeScript aber nur bis unter 6.1. Ohne typisiertes Linting fiele eine wichtige Prüfung weg. Das Projekt nutzt daher TypeScript 6.0.3, die neueste Version der Reihe 6. Der Wechsel auf 7 folgt, sobald `typescript-eslint` ihn unterstützt.

## 2026-11-27 · PostgreSQL 18 im Container, auch für Tests

PostgreSQL 18 war auf dem Prüfrechner nicht als Systempaket installierbar. Tests, Entwicklung und Betrieb nutzen deshalb das offizielle Abbild, die Tests `postgres:18-alpine`, der Betrieb fest `postgres:18.7-alpine`. Die Tests starten bei Bedarf einen eigenen Container, sofern `TEST_DATABASE_URL` nicht gesetzt ist.

## 2026-11-27 · Lizenzregel für Werkzeuge um BlueOak-1.0.0 erweitert

Verbreitete Hilfspakete wie `glob`, `minimatch`, `lru-cache` und `sax` stehen unter der Blue Oak Model License 1.0.0. Sie kommen nur über Werkzeuge (ESLint, Workbox-Build, SVGO) ins Projekt und werden nicht ausgeliefert. Die Lizenz ist freizügig, von der OSI anerkannt und verlangt nur die Weitergabe des Lizenzhinweises. Sie ist deshalb für reine Werkzeuge zugelassen, zur Laufzeit nicht. Die Pakete werden in `THIRD_PARTY_LICENSES.md` genannt.

## 2026-11-27 · Kein `eslint-plugin-jsx-a11y`

Das Plugin unterstützt ESLint 10 noch nicht. Die Barrierefreiheit wird stattdessen zur Laufzeit mit axe-core in jedem End-to-End-Test geprüft, der eine Ansicht betritt.

## 2026-11-27 · Lizenzhinweise über `REUSE.toml`

Statt einer SPDX-Kopfzeile in jeder Datei ordnet eine zentrale `REUSE.toml` Dateien über Muster ihrer Lizenz zu. Das hält Quelltexte kurz und lässt sich mit `reuse lint` prüfen. Die Zuordnung der einzelnen Lizenzen steht im Eintrag vom 2026-11-28 „Lizenzangaben über REUSE.toml“.

## 2026-11-27 · API als Bündel mit esbuild

Die API wird für den Betrieb mit esbuild zu einer Datei gebündelt. Das gemeinsame Paket `packages/shared` liegt als TypeScript-Quelltext vor und wird beim Bündeln einbezogen. Native Module wie `@resvg/resvg-js` bleiben extern.

## 2026-11-27 · Spree nicht auf der Karte

Natural Earth 5.1.2 führt die Spree in Sachsen falsch: Die Linie beginnt bei Görlitz und läuft nicht durch Bautzen. Eine falsche Linie wäre schlimmer als keine. Die Karte zeigt deshalb nur die Elbe. Sollte eine spätere Fassung der Daten die Spree richtig führen, lässt sie sich im Kartenwerkzeug wieder aufnehmen.

## 2026-11-27 · Kartenausschnitt aus der Bühnengröße berechnet

Die Karte füllt die ganze Bühne. Der sichtbare Ausschnitt wird aus der Größe der Bühne und der Breite der Lesefläche berechnet, sodass Sachsen rechts neben der Lesefläche möglichst groß erscheint und die Lesefläche nur den äußersten Westen und Nachbarländer überdeckt. Die Ortsmarken sind HTML-Elemente über der Karte. So bleiben Fokus, Trefferflächen und Schriftgröße unabhängig vom Kartenmaßstab.

## 2026-11-27 · Themen über Attribute an beliebigen Elementen

Die Themen hängen an den Attributen `data-theme` und `data-contrast`, nicht nur am Wurzelelement. Die Musterseite zeigt so alle Themen gleichzeitig, und die Kontrastprüfung liest dieselben Blöcke aus `tokens.css`.

## 2026-11-27 · Fokusanzeige aus Ring und Rand

Der Fokus besteht aus einem kerzengelben Ring und einem dunklen Rand. Auf hellem Grund trägt der Rand den Kontrast, auf dunklem Grund der Ring. Die Kontrastprüfung verlangt, dass mindestens einer der beiden 3 zu 1 zum Grund erreicht und beide sich mit 3 zu 1 voneinander abheben.

## 2026-11-27 · Item-Grafiken im gemeinsamen Paket

Die Item-Grafiken liegen als SVG-Markup in `packages/shared/src/graphics/items.ts`. Oberfläche und Collage-Renderer nutzen dieselbe Quelle, die Grafikversion gehört zu jedem Bildbeitrag.

## 2026-11-27 · Englische Bezeichner im Code, deutsche Oberfläche

Bezeichner, Dateinamen im Quelltext, CSS-Klassen, Variablen, Umgebungsvariablen, Tabellen und Spalten sind englisch. Oberfläche, Inhalte, Dokumentation, Testbeschreibungen, Meldungen der Werkzeuge und Commit-Nachrichten sind deutsch. Die ersten beiden Arbeitsschritte hatten deutsche Bezeichner und wurden vor dem Datenmodell umgestellt, damit Schema, Schnittstelle und Oberfläche von Anfang an dieselben Namen nutzen. Die Routen der Oberfläche bleiben deutsch (`/ausprobieren/bastei`, `/lehrkraefte`), weil Menschen sie lesen und teilen.

## 2026-11-27 · Freigabe je Ort, Abgleich mit drei Ergebnislisten

Eine Questfreigabe gilt je Ort (`quest_release` mit `quest_id` und `place_id`), weil Lehrkräfte etwa nur die Bastei für eine Stunde freigeben. Der Abgleich antwortet mit den Listen `accepted`, `duplicates` und `discarded`. Verworfene Ereignisse (keine Kernzielgruppe, keine bestätigte Einwilligung, keine Freigabe) stehen mit Grund in der Antwort, damit das Gerät sie aus der Warteschlange nimmt und nicht endlos wiederholt. Ein Ereignis mit unbekanntem Feld macht den ganzen Stapel ungültig (400), weil an dieser Grenze ein Fehler im Gerät vorliegt und nichts halb gespeichert werden soll. Für gelöschte oder abgelaufene Gruppenzugänge antwortet die API mit 410, damit das Gerät seine lokalen Gruppendaten entfernen kann.

## 2026-11-27 · Werkstatt-Rückmeldungen je Mandant und Tag

`workshop_feedback` trägt keine Gruppe, keine Rolle und keine Lerngruppe. Damit Besucherkopien und Schulen getrennt bleiben, hängt jede Rückmeldung am Mandanten (`workspace`). Statt eines Zeitstempels wird nur der Tag gespeichert, damit sich Rückmeldungen nicht über die Uhrzeit einer Gruppe zuordnen lassen.

## 2026-11-27 · Testdatenbank aus Variable oder Wegwerf-Container

API-Tests und End-to-End-Läufe brauchen PostgreSQL 18. Ist `TEST_DATABASE_URL` gesetzt, legt der Testlauf auf diesem Server eine eigene Datenbank an und entfernt sie danach. Sonst startet er einen Wegwerf-Container `postgres:18-alpine` mit Daten im Arbeitsspeicher. So läuft `pnpm check` in einem frischen Klon mit Docker ohne weitere Einrichtung.

## 2026-11-27 · Zähler ohne zusätzliches Paket

`/metrics` gibt eine Handvoll Zähler im Prometheus-Textformat aus. Dafür genügt eine kleine eigene Klasse (`apps/api/src/metrics.ts`). Ein zusätzliches Paket wäre mehr Abhängigkeit als Nutzen. Labels tragen nur feste Werte wie Routenmuster und Status, nie Kennungen.

## 2026-11-27 · Quellen der Beispielinhalte über Suchergebnisse belegt

Auf dem Prüfrechner ließen sich die Seiten der Quellen nicht direkt abrufen. Die Quellen in `content/quellen.md` sind deshalb über Suchergebnisse mit Auszügen der jeweiligen Seite belegt, nicht über das Lesen der ganzen Seite. Bevorzugt wurden amtliche Stellen, Museen, Hochschulen und die Betreiber der Orte. Die Beispielinhalte tragen ohnehin den Hinweis „Beispielinhalte, fachlich nicht geprüft“. Eine fachliche Prüfung der Inhalte vor einem Einsatz mit Klassen bleibt offen.

## 2026-11-27 · Ausgelassene Aussagen

Was sich nicht mit zwei übereinstimmenden Quellen belegen ließ, steht nicht in den Inhalten.

- Die Sage von den Fuhrleuten, die in Freiberg das Silbererz gefunden haben sollen, fehlt, weil sich keine zwei Belege für ihre Erzählweise fanden.
- Das Baujahr der hölzernen Vorgängerbrücke an der Bastei und die Zahl der Bögen der Basteibrücke fehlen, weil die Quellen verschiedene Angaben machen.
- Die Gründung der Burg Meißen fehlt im Zeitstrahl, weil Quellen sie auf 928 oder 929 datieren.
- Für den Umzug der Porzellanmanufaktur ins Triebischtal nennen die Zeittafel der Albrechtsburg und die Meißen-Lese das Jahr 1863, das Deutsche Patent- und Markenamt nennt 1865. Der Zeitstrahl nutzt 1863 mit den beiden übereinstimmenden Quellen und fragt nur nach der Reihenfolge der beiden Produktionsorte, nicht nach dem Umzugsjahr.

## 2026-11-27 · Ergebnis der zweiten Inhaltsprüfung übernommen

Eine zweite Prüfung aller Sachaussagen gegen die Quellen, getrennt von der Arbeit an den Texten, hat 32 Befunde ergeben. Ihr Bericht gehört nicht zum Repository. Alle Befunde sind in die Inhalte eingearbeitet. Wo die Quellen vorsichtiger formulieren, übernehmen die Texte diese Vorsicht, etwa „für das Jahr 1002 erwähnt“, „nach der Überlieferung“ und „ab 1863“. Freiberg spricht von rund 800 Jahren Bergbau, lange vor allem auf Silber, und vom Ende des Bergbaus 1968/69, weil nach den Quellen der Silberbergbau im engeren Sinn schon 1913 endete, zuletzt vor allem andere Erze gefördert wurden und die Quellen für die Stilllegung 1968 oder 1969 nennen. Die Neigung des Reichenturms ist auf rund 1,4 Meter gerundet, weil die Quellen zwischen 1,40 und 1,44 Metern schwanken. Das Abschiedswort „Božemje“ ist entfernt, weil sich seine Bedeutung nicht eindeutig belegen ließ, das Zuordnen in Bautzen hat deshalb drei Paare. Die Falkenfeder als Fundstück ist durch ein Fernglas ersetzt, weil Federn wild lebender, besonders geschützter Vögel nicht mitgenommen werden dürfen und das Spiel kein solches Verhalten nahelegen soll. Auch Items verweisen jetzt über `factIds` auf ihre Sachaussagen und werden geprüft.

## 2026-11-27 · Finale Quest mit einem Minigame

Die finale Quest an der Albrechtsburg hat ein einziges Minigame, den Zeitstrahl zu Schloss und Porzellan. Es bringt das Finalitem, die Porzellanschale. Danach öffnet sich das Studio für den Bildbeitrag. So bleibt die finale Quest kurz, und das Gestalten des Bildes ist der eigentliche Abschluss.

## 2026-11-27 · Bildstellen nach festem Muster

Jedes Bild im Inhalt verweist auf eine Bildstelle mit festem Namen: `scene-<ort>` für Szenen, `item-<item>` für Items und `puzzle-<ort>-<motiv>` für Puzzlebilder. Die Prüfung gegen ein Illustrations-Manifest ist in `validateContent` angelegt (`knownSlots`) und wird eingeschaltet, sobald das Manifest mit den Illustrationen entsteht.

## 2026-11-27 · Schätzfrage mit drei Versuchen und Gewinn in jedem Fall

Nach einem Fehlversuch nennt die Schätzfrage die Richtung, in der der gesuchte Wert liegt. Nach drei Versuchen oder auf Wunsch der Gruppe folgt die Auflösung mit Abstand und Erklärung. Das Item kommt in jedem Fall in die Sammelkiste, auch ohne Treffer, denn Belohnungen sollen transparent sein und nicht vom Glück abhängen. So entsteht kein Druck und kein Scheitern, und die Auflösung bleibt der Moment, in dem die Gruppe etwas lernt.

## 2026-11-27 · Lösungswege und Gruppenentscheidung je Format

E4 nennt die Wege, die ein Format vorsieht, nicht die Werte. Bei der Schätzfrage sind das Regler (`slider`) und Zahlenfeld (`number`). E6 zählt einen Wechsel des Vorgehens, wenn die Gruppe nach einem Fehlversuch eine Hilfe öffnet oder den Weg wechselt. Ein anderer Wert auf demselben Weg ist kein Wechsel. E8 entsteht bei Formaten, in denen sich die Gruppe vor der Abgabe einigt. Bei der Schätzfrage ist das die Abgabe „Unsere Schätzung abgeben“ nach der Aufforderung, sich auf eine Zahl zu einigen.

## 2026-11-27 · Inhaltspakete als eigene Dateien statt im Programmcode

Die Inhalte werden nicht in das JavaScript-Bündel eingebaut, sondern als eigene, versionierte Datei mit Prüfsumme ausgeliefert. So lässt sich ein Inhaltspaket getrennt von der App für unterwegs laden, prüfen und aktualisieren, und Inhalte von außen kommen ohne Änderung am Programmcode in die App. Die Spielansicht wird erst bei Bedarf geladen, damit die Karte als erster Bildschirm schnell erscheint.

## 2026-11-27 · axe-core nicht in Firefox

Unter dem Playwright-Testläufer stürzt der Inhaltsprozess von Firefox auf der Spielansicht gelegentlich ab, während axe-core die Seite prüft (Signal 11, in etwa jedem zweiten Lauf, unabhängig von Kontrastregel, Bewegung, Szene und Papierstruktur). Außerhalb des Testläufers trat der Absturz in acht Läufen nicht auf, die Karte ist nicht betroffen, und ohne axe laufen alle Abläufe in Firefox stabil. Die Prüfung mit axe-core läuft deshalb in Chromium und WebKit, in Firefox laufen dieselben End-to-End-Abläufe ohne axe. Der Test vermerkt das als Anmerkung. Ob der Absturz auch mit einem anderen Firefox-Stand auftritt, ist offen und gehört in die Prüfung auf echten Geräten.

## 2026-11-27 · Ausprobieren ohne Klasse speichert nichts

Ohne beigetretene Gruppe bleibt der Spielstand nur im Speicher der offenen Seite und verschwindet beim Schließen. So gibt es außerhalb der Kernzielgruppe keine Warteschlange und keinen Datensatz auf dem Gerät, auch keinen über die Gruppe. Gruppen einer Lerngruppe außerhalb der Kernzielgruppe speichern ihren Fortschritt auf dem Gerät, erzeugen aber keine Ereignisse.

## 2026-11-27 · Transaktion bei Speicherfehlern ausdrücklich abbrechen

Ein Test mit erzwungenem Speicherfehler zeigte, dass IndexedDB eine Transaktion nicht von selbst abbricht, wenn ein Wert nicht gespeichert werden kann. Der Fortschritt wäre ohne seine Ereignisse gesichert worden. `saveEntry` bricht die Transaktion deshalb bei jedem Fehler ausdrücklich ab, und der Test prüft, dass danach weder Fortschritt noch Ereignisse gespeichert sind.

## 2026-11-27 · Netzrückkehr auch durch Proben erkennen

Firefox meldete in den Tests die Rückkehr des Netzes nicht über das Ereignis `online`. Auch sonst ist `navigator.onLine` kein verlässliches Signal, etwa in Netzen mit Anmeldeseite. Solange das Gerät offline scheint, fragt der Abgleich deshalb alle 10 Sekunden beim Server nach. Ist der Server nicht erreichbar, gilt das Gerät als offline, und nach der Rückkehr entsteht ein E10. Bricht die Verbindung mitten im Senden ab, kann dadurch ebenfalls ein E10 entstehen, das ist sachlich richtig.

## 2026-11-27 · Dauerhafte Speicherung anfragen, ohne zu warten

`navigator.storage.persist()` öffnet in Firefox einen Dialog, dessen Antwort lange ausbleiben kann. „Bereit für unterwegs“ hängt deshalb nicht davon ab. Die App fragt nach dem Laden an und zeigt das Ergebnis, sobald es da ist. Eine Garantie, dass Daten erhalten bleiben, behauptet sie nicht.

## 2026-11-27 · Service Worker mit `injectManifest`

Der Service Worker ist eine eigene, kleine Datei mit Workbox-Bausteinen statt einer erzeugten Konfiguration. So lässt sich genau festlegen, dass `/api` nie durch einen Cache geht, dass Inhaltspakete nur geprüft in ihren Cache kommen und dass die Seite den Service Worker fragen kann, ob alle Dateien vorhanden sind. Beim ersten Installieren übernimmt er die offene Seite sofort, eine neue Fassung wartet auf „Neu laden“.

## 2026-11-27 · Bibliotheken in eigenen Dateien

React, Motion und die Bibliotheken für Daten und Ablage liegen in eigenen Dateien. Ein Update der App lädt sie dann nicht neu, und keine Datei überschreitet 500 KB.

## 2026-11-27 · Gruppenfiguren als einfache Papierschnitte

Die sechs Gruppenfiguren (Eule, Biber, Fuchs, Igel, Reh, Dachs) entstehen als eigene, einfache SVG-Papierschnitte mit demselben Licht wie die Szenen. Sie stehen für die Gruppe, nie für ein Kind. Ausgearbeitet wurden sie zusammen mit der Sammelkiste.

## 2026-11-27 · Testklassen für End-to-End-Tests

Der Testserver legt drei Lerngruppen mit festen Codes an: eine der Kernzielgruppe, eine außerhalb der Kernzielgruppe und eine für Bildschirmfotos. Jeder Test nimmt je Browser eine eigene Gruppe, weil jede Gruppe nur einmal beitreten kann. Die Tests zählen die angekommenen Ereignisse direkt in der Testdatenbank nach.

## 2026-11-27 · Bildbeiträge als Parameter, Bilder nur abgeleitet

Ein Bildbeitrag besteht aus sortierten Items, Reglerwerten, einem festen Startwert und den Versionen von Inhalt, Grafik und Renderer. Der Server speichert keine Bilddatei. PNG (2.048 × 2.048) und WebP-Vorschau (512 × 512) entstehen bei Bedarf aus dem kanonischen SVG und liegen nur in einem kleinen Zwischenspeicher im Arbeitsspeicher. Damit gibt es keinen Upload, und ein Beitrag sieht nach einem Inhaltsupdate genau so aus wie vorher, weil jeder Grafikstand im Archiv `packages/shared/src/graphics/archive.ts` erhalten bleibt.

## 2026-11-27 · WebP mit @jsquash/webp

Für die WebP-Vorschau braucht der Server einen Kodierer. `@jsquash/webp` bringt libwebp als WebAssembly mit, steht unter Apache-2.0, braucht keine Systembibliothek und liefert bei gleicher Eingabe dieselben Bytes. `sharp` hätte libvips mit LGPL-Anteilen als vorgebaute Binärdatei mitgebracht. Das PNG erzeugt wie vorgegeben `@resvg/resvg-js`, ohne Systemschriften, weil das Bild keine Schrift enthält.

## 2026-11-27 · Einreichen nur mit Netz, höchstens drei Beiträge je Gruppe

Gestalten geht offline, der Entwurf bleibt auf dem Gerät der Gruppe. Eingereicht wird nur mit Verbindung, damit für Bildbeiträge keine zweite Warteschlange neben den Ereignissen entsteht. Die Kennung eines Beitrags erzeugt das Gerät, ein wiederholtes Senden nach verlorener Antwort legt keinen zweiten an. Je Gruppe gehen höchstens drei Beiträge, damit die Freigabe für die Lehrkraft überschaubar bleibt. Der Server prüft Token, Laufzeit, Freigabe der Quest für die Lerngruppe sowie Items und Versionen gegen das Grafikarchiv. Ob eine Gruppe ein Item wirklich erspielt hat, kann er nicht prüfen, weil es außerhalb der Kernzielgruppe bewusst keine Daten über das Spiel gibt. Die Kontrolle liegt bei der Freigabe durch die Lehrkraft.

## 2026-11-27 · Vorbereiteter Spielstand für das Studio

Unter `/ausprobieren/studio` öffnet sich das Studio mit allen Items und erledigter finaler Quest, sichtbar als „Vorbereiteter Spielstand“ gekennzeichnet. Der Sandstein der Bastei trägt dort „Gerade gewonnen“. Gespeichert, übertragen und eingereicht wird nichts. So lässt sich das Studio ohne Klasse und ohne alle Orte zeigen. Der Schnellweg führt dorthin.

## 2026-11-27 · „Neu mischen“ ohne Zufall

„Neu mischen“ berechnet den nächsten Startwert fest aus dem vorigen. Dieselbe Folge von Schritten ergibt immer dieselben Bilder, und ein eingereichter Beitrag lässt sich aus seinem Startwert genau wiederherstellen.

## 2026-11-27 · Inhaltspaket nach dem ersten Besuch im Cache

Beim ersten Besuch lädt die Seite das Inhaltspaket, bevor der Service Worker sie steuert, deshalb lag es danach nicht im Cache. Wer dann ohne Netz das Studio oder den Schnellweg öffnete, sah eine Fehlermeldung. Sobald der Service Worker übernimmt, holt die App das Paket der Demo jetzt einmal durch ihn. „Bereit für unterwegs“ erscheint weiterhin nur, wenn Paket und App-Rahmen geprüft im Cache liegen. „Für unterwegs laden“ bleibt für alle Fälle, in denen das Paket fehlt, etwa nach einem Inhaltsupdate.

## 2026-11-27 · Kartenwerkzeug unter `tools/map/`

Das Werkzeug zur Kartenaufbereitung liegt unter `tools/map/`, weil Verzeichnisse und Bezeichner im Code englisch heißen. Herkunft, Version und Prüfsummen der Daten stehen in `docs/lizenzen-daten.md`.

## 2026-11-27 · Liste der Orte als gleichwertige Ansicht

Neben der Karte gibt es eine Liste der Orte mit Name, Gegend, Themen, Zahl der Spiele und Zustand. Ein Knopf auf der Lesefläche wechselt zwischen beiden, die Wahl steht in der Adresse (`?ansicht=liste`) und bleibt beim Neuladen erhalten. Die Karte selbst ist ebenfalls eine Liste von Verweisen, die Listenansicht ist aber ohne räumliches Vorwissen lesbar und bei 200 Prozent Schrift ruhiger. Der Zustand eines Ortes (offen, begonnen, abgeschlossen) folgt aus den erledigten Spielen auf dem Gerät und steht immer als Text neben einem Symbol.

## 2026-11-27 · Zoom auf einen Ort mit View Transition

Beim Wechsel von Karte oder Liste zu einem Ort wächst die Figur des Ortes in die Szene der Ortsseite (`view-transition-name: ort-szene`, 480 ms). Browser ohne View Transitions wechseln ohne Übergang. Mit „Bewegung reduzieren“ oder `prefers-reduced-motion` gibt es keinen Zoom.

## 2026-11-27 · Flug in die Sammelkiste

Nach einer gewonnenen Aufgabe fliegt eine Kopie des Items in einem Bogen in die Kiste (520 ms), die Kiste wackelt kurz und sechs Papierschnipsel fallen heraus. Der Text „Liegt in eurer Sammelkiste“ mit der Zahl der Items steht unabhängig von der Bewegung daneben und wird angesagt. Mit reduzierter Bewegung entfällt der Flug.

## 2026-11-27 · Impressum und Datenschutz

Impressum und Datenschutz sind eigene Seiten mit den Angaben von Gartway aus `apps/web/src/site/operator.ts`. Eine Telefonnummer steht bewusst nicht darin, die E-Mail-Adresse genügt für eine schnelle Kontaktaufnahme. Die Datenschutzseite beschreibt, was die Demo tatsächlich verarbeitet. Das Datenschutzkonzept steht in `docs/datenschutz-architektur.md`.

## 2026-11-27 · Symbole wachsen mit der Schrift

Die Symbole der Oberfläche skalieren mit der eingestellten Schriftgröße. Bei 200 Prozent standen sie vorher winzig neben großem Text und waren als Hinweis kaum noch zu erkennen.

## 2026-11-27 · Besucherkopie als vollständige Kopie der Beispielklasse

„Selbst ausprobieren“ kopiert die Beispielklasse mit Gruppen, Freigaben, Ereignissen und Bildbeiträgen samt Entscheidungen in einen eigenen Mandanten. So sind Dashboard und Galeriewand der Kopie nicht leer, und Freigeben, Widerrufen und Löschen lassen sich sofort ausprobieren. Alle Kennungen sind neu, die Gruppen haben kein Gerät und lassen sich mit dem neuen Klassencode beitreten. Der Beispielklasse selbst lässt sich nicht beitreten, damit sie unverändert bleibt.

## 2026-11-27 · Eigene Galeriewand je Mandant

Jeder Mandant hat einen Schlüssel für seine Galeriewand (`workspace.gallery_key`). Ohne Schlüssel zeigen Liste und ZIP der offenen Schnittstelle die Beispielklasse und Schulen. Besucherkopien erscheinen nur über ihren eigenen Schlüssel. Sonst würde jede Freigabe einer Besucherin auf der öffentlichen Galeriewand landen, und Kopien würden sich gegenseitig sehen. Einzelabrufe über die Kennung eines freigegebenen Beitrags gelten für alle Mandanten.

## 2026-11-27 · Abmelden löscht die Besucherkopie

Eine Besucherkopie ist nach dem Abmelden nicht mehr erreichbar. Statt sie bis zum Ablauf liegen zu lassen, löscht die API sie sofort mit allen Daten und vermerkt das in `deletion_log`. Die Oberfläche nennt den Knopf deshalb „Kopie jetzt löschen“.

## 2026-11-27 · CSRF-Merkmal aus dem Sitzungs-Token abgeleitet

Das CSRF-Merkmal ist ein HMAC des Sitzungs-Tokens. Die Oberfläche bekommt es mit dem Stand des Bereichs und schickt es bei jeder ändernden Anfrage im Kopf `X-CSRF-Token`. Eine fremde Seite kann es nicht lesen, weil sie weder das Cookie noch die Antwort sieht. Die Datenbank hält nur den Hash des Merkmals. Zusammen mit `SameSite=Lax` und dem Pfad `/api` ist das ohne zusätzliches Paket ausreichend.

## 2026-11-27 · Cookie ohne Secure nur im Testserver

WebKit unter Linux speichert über `http://127.0.0.1` kein Cookie mit `Secure`. Der Testserver der End-to-End-Tests setzt das Cookie deshalb ohne dieses Attribut, damit dieselben Abläufe in allen drei Engines laufen. Die Voreinstellung der API und der Betrieb hinter Caddy mit TLS setzen `Secure`, ein Test der API prüft das.

Abgelöst am 2026-11-29 durch „Secure nach dem Protokoll der Anfrage“.

## 2026-11-27 · Übergänge der Freigabe

Freigeben geht aus jedem Stand außer „freigegeben“, nicht freigeben nur aus „wartet“, widerrufen nur aus „freigegeben“. Ein widerrufener oder abgelehnter Beitrag lässt sich wieder freigeben. Unpassende Übergänge ändern nichts und stehen in der Antwort unter `unchanged`, damit eine gesammelte Freigabe nicht an einem einzelnen Beitrag scheitert.

## 2026-11-27 · Inhaltspakete auch in der API

Die API liest die Inhaltspakete beim Start aus `CONTENT_DIR`, Voreinstellung ist `content/` neben `apps`. Sie prüft damit die Orte einer Freigabe und braucht sie später für Lernziele im Dashboard und das Übergabepaket. Ein Paket mit Befunden verhindert den Start.

## 2026-11-27 · Ablauf des Zeitbudgets neben der Freigabe

Die Ansicht „Freigabe und Beitreten“ zeigt den Ablauf des gewählten Zeitbudgets aus dem Inhaltspaket als Liste mit Minuten und als kleines Balkendiagramm, Besprechungszeiten in Kerzengelb. Bei der Unterrichtsstunde ist das der konkrete Ablauf von 45 Minuten mit zehn Minuten Besprechung.

## 2026-11-27 · Abbilder auf Debian 13 und Caddy

Die API läuft auf `node:26.13.1-trixie-slim`. Debian 13 wird bis 2030 mit Sicherheitsupdates versorgt, länger als Debian 12. Die Oberfläche liefert `caddy:2.11.9-alpine` aus, weil Caddy Zertifikate selbst holt und erneuert und dafür keine weiteren Werkzeuge braucht. Die Versionen sind fest eingetragen, ein Update geschieht bewusst über das Betriebshandbuch.

## 2026-11-27 · Demo-Betrieb als eigener Dienst

Beispielklasse, stündliches Aufräumen abgelaufener Kopien und der nächtliche Reset laufen im Dienst `demo`, der nur mit dem Profil `demo` startet (`COMPOSE_PROFILES=demo`). Die API selbst kennt keinen Demo-Schalter. So kann eine Schulinstanz mit demselben Abbild nie versehentlich zurückgesetzt werden, und der Aufruf `docker compose --profile demo up -d` bringt alles mit, was die Demo braucht.

Abgelöst am 2026-11-29 durch „Demo-Anmeldung nur mit dem Profil demo“: Die API kennt jetzt den Schalter `DEMO_LOGIN`, und der Aufruf lautet `COMPOSE_PROFILES=demo docker compose up -d`.

## 2026-11-27 · Ports ohne Root für Caddy

Caddy läuft als Benutzer 1000 und bindet trotzdem an Port 80 und 443, weil der Container `net.ipv4.ip_unprivileged_port_start=0` setzt. Die Einstellung gilt nur im Netz-Namensraum dieses Containers. Damit sind weder Root noch zusätzliche Capabilities nötig, und `no-new-privileges` bleibt gesetzt.

## 2026-11-27 · Zusätzliche Zertifizierungsstelle nur beim Bau

In Netzen mit eigener Zertifizierungsstelle für ausgehende Verbindungen scheitert der Paketabruf beim Bau. Das Dockerfile nimmt eine solche Stelle optional als Build-Secret `extra_ca` an (`EXTRA_CA_FILE` in `.env`). Sie gilt nur für die Schritte mit Netzzugriff und gelangt nicht ins Abbild. Ohne Angabe ist das Secret leer und hat keine Wirkung. Der Prüfrechner stand hinter einem solchen Proxy.

## 2026-11-27 · Durchstich-Test unter eigenem Projektnamen

`pnpm test:container` startet die Container unter dem Projektnamen `gartway-quest-pruefung` auf Port 8180 und entfernt sie danach mit ihren Volumes. Eine laufende Demo unter dem Standardnamen bleibt dabei unberührt. Der Test zählt die angekommenen Ereignisse direkt in der Datenbank des Containers nach. Er läuft als letzter Schritt von `pnpm check`.

## 2026-11-28 · Zeichnungen als Code, Dateien für Austausch und Übergabe

Szenen, Puzzlebilder und Figuren sind React-Komponenten mit den Farbvariablen der App, damit Abendthema und hoher Kontrast auch die Zeichnungen erfassen und die drei Ebenen einzeln mit der Zeigerbewegung gehen. `pnpm --filter @gartway-quest/web illustrations` schreibt daraus je Bildstelle eine optimierte SVG-Datei (SVGO) mit den Farben des Standardthemas und das Manifest `public/illustrationen/manifest.json`. Ein Test prüft, dass Manifest und Dateien auf dem Stand der Zeichnungen sind und zusammen unter 1,5 MB bleiben (derzeit 96 KB). Zeigt das Manifest für eine Bildstelle auf eine Rastergrafik, nutzt die App diese ohne Änderung am Code. Die Inhaltsprüfung prüft jede Bildstelle des Inhaltspakets gegen das Manifest.

## 2026-11-28 · Gruppenfiguren als Tiere der sächsischen Natur

Die sechs Gruppenfiguren sind Luchs, Fischotter, Eisvogel, Feuersalamander, Wanderfalke und Biber. Die Beispielklasse nutzt die fünf ersten zugleich als Gruppennamen, so passen Name und Figur zusammen. Eine gespeicherte Figur, die nicht mehr zum Satz gehört, erscheint als „noch keine“ (`knownFigure`), statt eine Antwort ungültig zu machen.

## 2026-11-28 · Grafikstand 2

Kletterseil, Bergmannshut und Porzellanschale wurden überarbeitet, weil sie bei 64 Pixeln nicht eindeutig waren: das Seil als ordentliche Rolle mit Karabiner, der Hut mit schmaler Krempe, Emblem aus Schlägel und Eisen und Federbusch, die Schale mit klarem Randband und einer einzelnen Blüte ohne Marke. `GRAPHICS_VERSION` steigt auf 2, Stand 1 bleibt unverändert im Archiv. Ein Test hält die Fingerabdrücke beider Stände fest. Beiträge mit Stand 1 sehen deshalb genauso aus wie bei ihrer Freigabe.

## 2026-11-28 · Übersicht der Illustrationen als öffentliche Seite

`/illustrationen` zeigt alle Bildstellen nebeneinander, genau mit den Dateien aus dem Manifest. Die Seite dient der Prüfung auf Einheitlichkeit und der Übergabe. Sie ist nicht auf der Karte verlinkt, steht aber frei, weil sie nur eigene Zeichnungen zeigt.

## 2026-11-28 · Stimmen beim Dilemma zählen nicht in E7

E7 zählt Eingaben je Position. Würden Stimmen mitgezählt, ließe sich aus E7 ablesen, wie viele Stimmen eine Position am Gerät abgegeben hat. Formatmodule können deshalb mit `countsAsInput` Eingaben aus der Summe nehmen, das Dilemma tut das für alle Stimmen. Die gemeinsame Wahl zählt. Mit `conclude` verwirft das Modul die Stimmen bei der Auflösung, danach kennt auch die offene Seite nur noch die gemeinsame Entscheidung.

## 2026-11-28 · Gemeinsame Entscheidung ausdrücklich wählen

Nach der Abstimmung wählt die Gruppe ihre Entscheidung selbst aus, die Möglichkeit mit den meisten Stimmen ist nur markiert. So bleibt die Entscheidung bei der Gruppe, auch bei Gleichstand, und es entsteht keine Eingabe, die niemand gemacht hat.

## 2026-11-28 · Fehlversuch zeigt, was schon stimmt

Puzzle, Zeitstrahl und Zuordnen markieren nach einem Fehlversuch richtige Teile, Karten und Paare mit Haken und Text. Die Rückmeldung bleibt dadurch ermutigend und konkret. Nach drei Versuchen oder auf Wunsch zeigt die Auflösung die Lösung.

## 2026-11-28 · Rückmeldung der Zeitstrahle angepasst

Die Rückmeldung nach einem Fehlversuch sprach bei allen Zeitstrahlen von Teilen, die getauscht werden sollen. Sie spricht jetzt von Karten, die verschoben werden. Das Inhaltspaket steigt auf Version 1.1.0.

## 2026-11-28 · Ortsbestätigung ohne Sperre

Die Bestätigung des Ortes über QR-Code, Standort oder Klassenzimmer-Variante sperrt keine Spiele. Kameras fallen aus, Standorte sind in Tälern ungenau, und eine Gruppe soll nie vor einer gesperrten Aufgabe stehen. Die Klassenzimmer-Variante ist deshalb jederzeit wählbar, und die Lehrkraft kann sie bei der Freigabe für den ganzen Ort einschalten.

## 2026-11-28 · „Station erreicht“ bleibt auf dem Gerät

E1 bis E10 kennen kein Ereignis „Ort bestätigt“, und es soll kein neues entstehen. Auf dem Gerät steht nur, dass die Station erreicht ist und auf welchem Weg. Die Lehrkraft sieht wie bisher, wann die Gruppe die Station beginnt (E1). Weder Koordinaten noch der Weg der Bestätigung verlassen das Gerät.

## 2026-11-28 · QR-Code als Adresse des Ortes

Der QR-Code enthält die Adresse `/ort/<ort>?ort=<kennung>`. So hilft er auch Geräten ohne installierte App, und die App liest dieselbe Kennung. Er enthält keine Angaben zur Klasse oder zur Gruppe.

## 2026-11-28 · Kameratests nur in Chromium

Nur Chromium kann eine Kamera mit einem eigenen Video nachbilden. Der Test mit dem erzeugten QR-Bild und der Test „Kamera aus nach dem Verlassen“ laufen deshalb nur dort. Verweigerte Kamera, Standort, Demo-Funktion und Druckbogen laufen in allen drei Engines. Das Lesen echter QR-Codes mit einer echten Kamera ist offen (Prüfung auf echten Geräten, offen).

## 2026-11-28 · Vorlesen nur mit Stimmen auf dem Gerät

Die Web Speech API kann Texte an Dienste im Netz schicken, wenn eine Stimme nicht auf dem Gerät arbeitet. Die Anwendung nimmt deshalb ausschließlich eine deutsche Stimme mit `localService === true`. Gibt es keine, ist Vorlesen auf diesem Gerät nicht verfügbar, und die Einstellung sagt das. Vorgelesen wird der sichtbare Inhalt der Ansicht in Lesereihenfolge, Satz für Satz, beginnend beim Inhalt unter der Kopfleiste. Für Geräte ohne passende Stimme kamen später mitgelieferte Aufnahmen dazu, siehe „Aufnahmen mit Piper und der Stimme Thorsten“.

## 2026-11-28 · Zahlenfelder runden erst den Wert

Das Zahlenfeld neben einem Regler zeigt während des Tippens genau die Eingabe. Der Wert für das Spiel wird bei jeder Eingabe auf das Raster des Reglers gerundet, die Anzeige erst beim Verlassen des Feldes. Vorher rundete das Feld jede Ziffer einzeln, bei Schrittweite 10 wurde aus „724“ so „1000“.

## 2026-11-28 · Laufende Übersicht mit SSE und Abruf als Rückfall

Der SSE-Kanal meldet nur, dass sich etwas geändert hat, nie den Inhalt. Die Oberfläche lädt danach den Gesamtstand über denselben autorisierten Abruf wie beim Öffnen. So gibt es eine einzige Quelle für den Stand, und eine verlorene Meldung schadet nicht. Ohne Netz trennt die Übersicht den Kanal selbst, fragt alle fünf Sekunden nach und verbindet sich bei Netzrückkehr neu. Die Meldungen laufen im Prozess der API. Für mehrere API-Prozesse hinter einem Lastverteiler wäre ein gemeinsamer Kanal nötig, etwa `LISTEN/NOTIFY` in PostgreSQL. Das ist im Betriebshandbuch als Grenze genannt.

## 2026-11-28 · Karten je Ort statt Landkarte in der Übersicht

Die laufende Übersicht zeigt je freigegebenem Ort eine ruhige Karte mit den Gruppen, die gerade dort sind, und darunter die Liste aller Gruppen. Eine Landkarte mit Markierungen ist nach der Streichliste der erste Verzicht in der Übersicht. Die Karten je Ort zeigen dieselbe Information ohne räumliche Genauigkeit, die ohnehin nicht erfasst wird.

## 2026-11-28 · Einordnung je Aufgabe

Die Lehrkraft ordnet je Aufgabe ein, auf welcher Stufe der Stufenfolge sie die Gruppe sieht. Das Raster zeigt daneben Lernziel und Beobachtung, getrennt. Eine Einordnung ist keine Note. Sie liegt nur in der Lerngruppe der Lehrkraft und verschwindet mit der Gruppe.

## 2026-11-28 · Formulierungsentwürfe nur aus der Stufe der Lehrkraft

Ein Entwurf für die Verbaleinschätzung entsteht erst, wenn die Lehrkraft eine Stufe gewählt hat, und folgt allein dieser Stufe im Verhältnis zur Stufe des Lernziels (gleich, darüber, darunter). Die Beobachtungen der Gruppe fließen nicht ein, sonst würde das System doch eine Einschätzung vorschlagen. Das Lernziel steht in Anführungszeichen, weil es im Inhaltspaket als Infinitivgruppe mit großem Anfangsbuchstaben formuliert ist. Die Sätze enthalten kein Wort der Sperrliste des Dashboards. Die Regeln stehen in `packages/shared/src/dashboard/drafts.ts`.

## 2026-11-28 · Bearbeitete Entwürfe werden nicht gespeichert

Die Lehrkraft bearbeitet einen Entwurf im Gruppenbericht direkt vor dem Druck. Der Text bleibt nur in diesem Tab und geht weder an den Server noch in den Speicher des Browsers. Frei geschriebene Sätze über eine Gruppe können Angaben über einzelne Kinder enthalten, und die Demo soll solche Texte gar nicht erst halten. Im Druck steht neben dem Text „Entwurf“ oder „Entwurf, von der Lehrkraft bearbeitet“. Weil Textfelder im Druck abgeschnitten werden, steht der Text im Druck als gewöhnlicher Absatz.

## 2026-11-28 · Gruppenbericht als Druckansicht im Browser

Der Gruppenbericht ist eine eigene Ansicht mit Druck-Stylesheet (A4, ohne Kopfleiste und Bedienelemente). Ein PDF entsteht über „Als PDF speichern“ im Druckdialog des Browsers, ohne Erzeugung auf dem Server. So braucht der Server keine PDF-Bibliothek, und der bearbeitete Text verlässt das Gerät nicht. Die Herkunft jeder Aussage steht im Druck als Kürzel mit einer Legende am Ende, weil Hinweise beim Überfahren mit der Maus auf Papier fehlen.

## 2026-11-28 · Löschen einer Gruppe meldet die Übersicht

Löscht die Lehrkraft eine Gruppe, entfernt die Datenbank Ereignisse, Einordnungen und Bildbeiträge über die Fremdschlüssel in derselben Transaktion, und `deletion_log` erhält einen Eintrag. Danach meldet der Kanal der Lerngruppe eine Änderung, damit offene Übersichten in anderen Tabs die Gruppe ohne Neuladen entfernen.

## 2026-11-28 · Galeriewand fragt nach statt eines Kanals

Die Galeriewand ist öffentlich und ohne Anmeldung. Sie fragt die Liste der freigegebenen Beiträge alle 10 Sekunden ab, statt einen eigenen SSE-Kanal zu öffnen. So gibt es keinen offenen Kanal ohne Anmeldung, und ein Widerruf wirkt über denselben Abruf wie jede andere Änderung, spätestens nach 10 Sekunden. Die Liste ist klein und mit `no-cache` versehen.

## 2026-11-28 · Mosaik ohne Scrollen, höchstens 48 Bilder

Die Wand berechnet aus der Zahl der Bilder und der freien Fläche die größte Kachel, mit der alle Bilder ohne Scrollen sichtbar sind. Mit jedem Bild wird das Mosaik dichter. Mehr als 48 Bilder hängen nicht gleichzeitig, dann treten die ältesten zurück, und ein Satz unter der Wand sagt das. Auf schmalen Geräten, wo eine Kachel kleiner als 132 Pixel würde, wird die Wand zu einer Liste in zwei Spalten zum Scrollen. Beim ersten Laden erscheinen die Bilder ohne Bewegung, nur neu dazukommende senken sich wie ein aufgelegtes Blatt ein. Bei reduzierter Bewegung blenden sie nur ein.

## 2026-11-28 · Bilder der Wand ohne Bildunterschrift

Die Rahmen tragen keine sichtbare Unterschrift, weil die Wand aus der Entfernung wirken soll und keine Gruppe genannt werden darf. Für Screenreader beschreibt jeder Alternativtext die Items des Bildes („Item-Collage mit Fernglas, Sandstein …“), und eine höfliche Ansage meldet neue und abgenommene Bilder.

## 2026-11-28 · Werkstatt-Rückmeldung ohne Gruppe, Uhrzeit und Freitext

Eine Rückmeldung im Werkstatt-Modus trägt nur Aufgabe, Inhaltsversion, die drei Antworten und Stichworte aus einer festen Liste. Gegen doppeltes Senden nach einem abgebrochenen Abgleich hat sie eine zufällige UUID v4, die weder Zeit noch Gerät enthält. Der Server speichert statt eines Zeitpunkts nur den Tag. Das Format nimmt er aus seinem eigenen Inhaltspaket, nicht vom Gerät. Die Kennung der Gruppe in der Adresse dient allein der Prüfung des Tokens und wird nicht gespeichert.

## 2026-11-28 · Jede Inhaltsversion wird angenommen

Geräte spielen mit dem Inhaltspaket, das sie zwischengespeichert haben. Die Schnittstelle nimmt deshalb jede Version in der Form `x.y.z` an und prüft nur, dass die Aufgabe im aktuellen Paket vorkommt und ihr Ort für die Lerngruppe freigegeben ist. So bleibt erkennbar, zu welchem Stand eine Rückmeldung gehört, und der Vergleich vorher und nachher stimmt auch dann, wenn ein Gerät erst später aktualisiert.

## 2026-11-28 · Rückmeldungen ohne Werkstatt-Modus werden verworfen

Schaltet die Lehrkraft den Werkstatt-Modus aus, während auf einem Gerät noch Rückmeldungen warten, löscht der nächste Abgleich sie, ohne sie zu senden. Die Gruppe hat sie zwar freiwillig gegeben, aber die Lehrkraft hat die Erhebung beendet, und die Schnittstelle würde sie ohnehin ablehnen.

## 2026-11-28 · Entscheidungen je Mandant und Aufgabe

Die Werkstatt hält je Aufgabe eine Entscheidung fest, nicht je Lerngruppe oder Workshop. Mehrere Lerngruppen eines Mandanten testen dasselbe Spiel, und die Entscheidung betrifft das Inhaltspaket. Wer mehrere Workshops getrennt auswerten will, erzeugt nach jedem Workshop den Bericht und legt ihn ab (`docs/co-entwicklung.md`).

## 2026-11-28 · Befund und Nachtest aus Versionen

Der Änderungsbericht nimmt als Befund die Rückmeldungen zum letzten Stand vor dem geänderten Stand und als Nachtest die Rückmeldungen genau zum geänderten Stand. Ohne geänderten Stand gilt der neueste Stand als Befund und kein Nachtest als vorgesehen. Der Vergleich nennt nur Zählungen („passend“ und „ja“, vorher und nachher), keine Prozentwerte, weil die Zahlen in Workshops klein sind.

## 2026-11-28 · Änderungsbericht als Markdown und CSV vom Server

Beide Dateien entstehen auf dem Server aus denselben Funktionen in `packages/shared/src/workshop/report.ts`, damit Bericht und Auswertung nie auseinanderlaufen. Die CSV folgt RFC 4180 mit Komma als Trennzeichen und CRLF. Ein Tabellenprogramm mit deutscher Einstellung erwartet oft das Semikolon. Dann hilft der Import mit Angabe des Trennzeichens. Das Komma ist der Standard, auf den sich andere Werkzeuge verlassen.

## 2026-11-28 · Musterablauf aus echten Texten mit erfundenen Zahlen

Der Versionsvergleich braucht einen Weg vom ersten Versuch über die Änderung zum zweiten Versuch. Bis eine Erprobung echte Ergebnisse liefert (Erprobung mit Testpersonen, offen), zeigt die Werkstatt einen Musterablauf. Seine beiden Texte sind echte Stände des Inhaltspakets: die Rückmeldung im Zeitstrahl an der Bastei in Version 1.0.0 („Teile“, „Tauscht“) und 1.1.0 („Karten“, „Verschiebt“). Die Zahlen der Rückmeldungen sind erfunden. Deshalb steht über dem Vergleich sichtbar „Musterablauf“ und darunter, dass die Zahlen erfunden sind. Ein Test prüft, dass der Text nach der Änderung dem aktuellen Inhaltspaket entspricht.

## 2026-11-28 · Bewertungsbogen nur zum Ankreuzen

Der gedruckte Bogen hat dieselben Fragen und Stichworte wie die App und als einziges Feld zum Schreiben das Datum. Er hat kein Feld für Namen oder Freitext. Auf dem Bildschirm lassen sich Orte abwählen, damit der Bogen für einen Workshop mit einem Ort kurz bleibt. Die Antworten auf Papier werden nicht in die App übertragen, sie gehen ausgezählt in den Änderungsbericht des Workshops.

## 2026-11-28 · Abschluss der Quest ist das Ende der Lerngruppe

Die Löschregel braucht einen Zeitpunkt „Abschluss der Quest“. Der Server erfährt aber nur bei der Kernzielgruppe, wann eine Gruppe fertig ist, und auch dann nicht verlässlich für alle Gruppen. Deshalb gilt als Abschluss das Ende der Lerngruppe (`class_session.expires_at`). Die Lehrkraft setzt es mit „Quest abschließen“ auf den Zeitpunkt des Klicks, sonst ist es das Ablaufdatum der Lerngruppe. Danach nehmen die Geräte nichts mehr an und die Lerngruppe lässt sich nicht mehr ändern. Löschen und Widerrufen bleiben möglich, damit kein Recht der Betroffenen am Abschluss hängt.

## 2026-11-28 · Löschregel löscht die ganze Lerngruppe

Fällig wird immer eine Lerngruppe mit allen Gruppen, Beobachtungen, Einordnungen, Freigaben und Bildbeiträgen. Zurück bliebe sonst nur eine leere Lerngruppe mit Klassencode und Bezeichnung, die niemandem nützt. Rückmeldungen und Entscheidungen der Werkstatt hängen am Mandanten, nicht an der Gruppe, und bleiben. Die Beispielklasse ist ausgenommen, sie wird jede Nacht neu eingespielt.

## 2026-11-28 · Schuljahresende 31. Juli, einstellbar

Als Ende des Schuljahres gilt der 31. Juli. Gelöscht wird ab Mitternacht des 1. August in Europe/Berlin. Weil Ferien und Schuljahre je nach Land und Schulform abweichen können, ist der Tag über `SCHOOL_YEAR_END` (Format `MM-TT`) einstellbar. Zu welchem Schuljahr eine Lerngruppe gehört, bestimmt ihr Anlagedatum.

## 2026-11-28 · Löschregel stündlich im API-Prozess

Die Regel läuft beim Start und danach stündlich in jedem API-Prozess, nicht in einem eigenen Dienst. So greift sie auch ohne Demo-Dienst, etwa in einer Schulinstallation. Mehrere Prozesse gleichzeitig schaden nicht: Jeder löscht in einer eigenen Transaktion und protokolliert nur, was seine Anweisung tatsächlich entfernt hat. Eine Stunde Verzug ist bei Fristen von Wochen unerheblich.

## 2026-11-28 · Gerät räumt nach Ablauf ohne Netz auf

Die Sitzung eines Gruppengeräts nennt jetzt das tatsächliche Ende des Zugangs, also das früheste aus Gruppe, Lerngruppe und Mandant. Ist es beim Öffnen der App vorbei, entfernt das Gerät Zugang, Spielstand, Warteschlange und Notizen, bevor es etwas anzeigt, auch ohne Netz. Ausstehende Ereignisse gehen dabei verloren, der Server würde sie ohnehin mit 410 abweisen. Nach F8 oder „Quest abschließen“ erfährt das Gerät das beim nächsten Kontakt, weil es zuerst seine Sitzung abfragt und dabei 410 bekommt. Es sendet dann nichts mehr.

## 2026-11-28 · Löschprotokoll beim Start und als Datei für die Wiederherstellung

Die API wendet bei jedem Start alle Einträge aus `deletion_log` an, bevor sie Anfragen annimmt. Weil eine ältere Sicherung auch ein älteres Löschprotokoll enthält, gibt es zusätzlich `deletion-log:export` und `deletion-log:apply <datei>`: Vor der Rückspielung wird das aktuelle Protokoll gesichert und danach eingelesen. Das Löschprotokoll enthält nur Art, Kennung, Grund und Zeitpunkt und darf deshalb dauerhaft bleiben. Ist die Datenbank ganz verloren, fehlen Löschungen seit der letzten Sicherung des Protokolls. Diese Grenze steht in der Datenschutz-Architektur und im Betriebshandbuch.

## 2026-11-28 · Protokolle begrenzt statt befristet

Die Protokolle enthalten weder Adressen noch Inhalte, Namen, Pseudonyme oder Token. Statt einer Frist in Tagen begrenzt `compose.yaml` sie auf drei Dateien zu 10 MB je Dienst. Caddy schreibt keine Zugriffsprotokolle. So steht in der Datenschutzerklärung nur, was die Konfiguration tatsächlich bewirkt.

Ergänzt am 2026-11-29: Die Aussage „ohne Adressen“ stimmte für Caddy nicht ganz, siehe „Fehlereinträge von Caddy ohne Anfrage“.

## 2026-11-28 · Köder-Test im Container

Der Köder-Test läuft gegen den gebauten Container, weil nur dort Proxy, Datenbank und Demo-Dienst echte Protokolle schreiben. Als Gruppenname dient ein Wert aus seltenen Buchstaben, als Lehrkraftpseudonym das zufällige Pseudonym der Demo-Anmeldung, das der Test aus der Datenbank liest. Gesucht wird nach dem ganzen Wert und nach seinem Kern, auch in Binärinhalten wie PNG und ZIP. Eine Gegenprobe prüft, dass die Werte in `group` und `teacher` tatsächlich stehen. Seit es das Übergabepaket gibt, durchsucht der Test auch dieses.

## 2026-11-28 · Hosting-Angaben der Demo

Die Datenschutzerklärung nennt den Anbieter des Servers, wie für den Betrieb unter `demo-quest.gartway.de` vorgesehen. Standort des Rechenzentrums und Vertrag zur Auftragsverarbeitung sind vor der Veröffentlichung zu bestätigen.

Abgelöst am 2026-11-30 durch „Hosting bei Google Cloud“.

## 2026-11-28 · Übergabepaket als ZIP mit zwei Prüfsummenlisten

Das Übergabepaket ist ein ZIP-Archiv. ZIP öffnet jedes Betriebssystem ohne Zusatzwerkzeug. Die Prüfsummen stehen zweimal: in `manifest.json` für Programme, mit Größe und Pfad, und in `SHA256SUMS` für `sha256sum -c` ohne jedes eigene Werkzeug. Der Import verlangt, dass beide übereinstimmen und keine Datei fehlt oder hinzukommt.

## 2026-11-28 · Nur Beiträge von Schulen ins Übergabepaket

Besucherkopien gehören Besuchern der Demo und verschwinden nach 24 Stunden. Sie in ein Paket zu schreiben, das eine andere Stelle aufbewahrt, würde diese Frist aushebeln. Die Beispielklasse entsteht in jeder Instanz aus dem Code neu. Deshalb enthält das Paket nur freigegebene Beiträge aus Mandanten der Art `school`. Der Köder-Test macht seine Kopie für die Suche ausdrücklich zur Schule.

## 2026-11-28 · Import erzeugt jedes Bild vor dem Schreiben neu

Gespeichert werden nur die Parameter eines Beitrags, das Bild entsteht daraus. Ein PNG im Paket, das die neue Instanz nicht genauso erzeugen würde, wäre nach dem Import nicht mehr dasselbe Bild. Der Import rendert deshalb jeden Beitrag zuerst und vergleicht Byte für Byte. Weicht eines ab oder fehlt ein Grafikstand, schreibt er nichts. So gilt „bytegleich ausgeliefert“ nicht nur im Test, sondern bei jedem Import.

## 2026-11-28 · Übernommene Beiträge behalten ihr Löschdatum

Ein Beitrag braucht in der Datenbank eine Gruppe und eine Lerngruppe. Der Import legt dafür einen eigenen Mandanten ohne Lehrkraft an, je Löschdatum eine Lerngruppe „Übernommene Bildbeiträge“ und eine Gruppe „Übergabe“ ohne Gerät, deren Zugang beim Import schon abgelaufen ist. Niemand kann ihr mit dem Klassencode beitreten oder für sie senden, im Test geprüft. Die Lerngruppe endet zwölf Wochen vor dem Löschdatum aus dem Paket, die Löschregel löscht sie also genau an diesem Tag. Eine erste Fassung schloss die Lerngruppe beim Import ab. Die Nachbauprobe zeigte, dass ein Beitrag einer noch laufenden Lerngruppe dadurch früher verschwand als in der abgebenden Instanz. Kennungen und Zeitpunkt der Freigabe bleiben, Verweise auf ein Bild gelten also auch in der neuen Instanz.

## 2026-11-28 · Inhalte werden verglichen, nicht ausgetauscht

Die Oberfläche enthält die Inhaltspakete aus dem Bau, das Abbild der API ist schreibgeschützt. Ein Import, der Inhalte im laufenden Betrieb austauscht, würde Oberfläche und API auseinanderbringen. Der Import vergleicht deshalb jede Datei mit der Instanz und meldet „gleich“, „weicht ab“ oder „fehlt“. Mit `--inhalte <verzeichnis>` schreibt er sie für einen neuen Bau heraus. Ebenso meldet er abweichende Einstellungen, ändert sie aber nicht, weil sie nur aus Umgebungsvariablen kommen.

## 2026-11-28 · Sicherung mit age und öffentlichem Schlüssel

Die Sicherung wird mit `age` für einen öffentlichen Schlüssel verschlüsselt. Auf dem Server liegt kein Passwort und kein privater Schlüssel. Wer den Server übernimmt, kann ältere Sicherungen nicht lesen. Ein symmetrisches Verfahren mit Passwort (etwa `gpg --symmetric` oder `openssl enc`) hätte das Passwort für die nächtliche Sicherung auf dem Server gebraucht. `age` steht in Debian und Ubuntu als Paket bereit und ist BSD-3-Clause lizenziert.

## 2026-11-28 · Rückspielung ersetzt die ganze Datenbank

`restore.sh` löscht die Datenbank und legt sie aus dem Abzug neu an, statt Tabellen einzeln zu überschreiben. So bleibt nach einer Rückspielung kein Rest eines neueren Schemas stehen, und derselbe Weg dient beim Upgrade auf eine neue Hauptversion von PostgreSQL. Die Löschprotokolle der laufenden Datenbank, der Sicherung und jeder angegebenen neueren Sicherung werden eingelesen, bevor die API startet. Die Anwendung steht dabei still, gemessen 9 bis 19 Sekunden.

## 2026-11-28 · Sicherungen 14 Tage

Jede Sicherung entfernt Sicherungen, die älter als 14 Tage sind (`SICHERUNG_TAGE`). Zwei Wochen reichen, um einen Fehler zu bemerken, der nicht sofort auffällt, etwa über ein Wochenende oder kurze Ferien. Länger stünden gelöschte Gruppendaten unnötig in Sicherungen.

## 2026-11-28 · Containerprüfung in zwei Teilen

`pnpm test:container` prüft zuerst die Demo mit Durchstich, Dashboard, Köder-Test und Sicherung. Danach startet es die Container ohne Demo-Profil mit leeren Volumes neu und spielt das Übergabepaket aus dem ersten Teil ein. Nur so ist „Import in eine leere Instanz“ wirklich leer, und es läuft derselbe Aufruf wie auf einem Server.

## 2026-11-28 · Geplante Upgrades von Node.js und PostgreSQL

Node.js 26 endet am 30. April 2029, PostgreSQL 18 am 14. November 2030 (Zeitplan des Node.js-Projekts und Versionsrichtlinie von PostgreSQL, abgerufen am 28. November 2026). Geplant ist das Upgrade von Node.js bis Ende Februar 2029 und das von PostgreSQL in den Sommerferien 2029, wenn kaum Klassen spielen. Beide Abläufe mit Sicherung, Prüfung der Migration und Rückfall stehen im Betriebshandbuch.

## 2026-11-28 · Eigene Grafiken im Abbild der API

Das Übergabepaket soll die eigenen SVG enthalten, auch wenn es im Container erzeugt wird. Das Abbild der API enthält sie deshalb an denselben Pfaden wie der Quellstand (`apps/web/public/illustrationen`, `icon.svg`, `saxony.svg`), zusammen unter 300 KB. So braucht der Export keine eigene Einstellung für ihren Ort.

## 2026-11-28 · Nachbauprobe ohne Kenntnis des Codes

Das Betriebshandbuch soll ohne Kenntnis des Codes reichen. Geprüft wurde das mit einem eigenen Durchlauf, der nur das README, die Dokumente in `docs/` und `.env.example` lesen und die Skripte in `deploy/` nur ausführen durfte. Er setzte in einem leeren Verzeichnis eine Instanz auf, spielte ein Übergabepaket ein, sicherte und spielte zurück. Jede Stelle, an der geraten werden musste, ist ein Befund. Ergebnis und Änderungen stehen in `docs/nachbau-probe.md`.

## 2026-11-28 · Profil in .env statt auf der Befehlszeile

Ob eine Instanz die Demo ist, steht einmal in `.env` (`COMPOSE_PROFILES=demo`). Vorher stand `--profile demo` in einigen Befehlen und in anderen nicht. In der Nachbauprobe war damit unklar, welche Befehle für eine Schule und welche für die Demo gelten. Mit der Variable lauten alle Befehle des Handbuchs gleich, und `restore.sh` startet den Demo-Dienst nur dort, wo er hingehört. Das README nennt weiter `docker compose --profile demo up -d`, weil es ohne `.env` sofort laufen soll.

Ergänzt am 2026-11-29: Das README nennt jetzt `COMPOSE_PROFILES=demo docker compose up -d`. Der Schalter `--profile demo` ist für die Interpolation von `compose.yaml` unsichtbar und kann deshalb die Demo-Anmeldung der API nicht einschalten.

## 2026-11-28 · Abbilder und Sicherungsordner tragen den Projektnamen

Die Abbilder hießen fest `gartway-quest-api:0.1.0` und `gartway-quest-web:0.1.0`. Eine zweite Instanz auf demselben Server überschrieb mit ihrem Bau die Abbilder der ersten, und der nächste Neustart der ersten lief mit fremdem Stand. Seit der Nachbauprobe beginnen die Namen mit `COMPOSE_PROJECT_NAME`. Ebenso beginnen Sicherungsordner mit dem Projektnamen, und `backup.sh` entfernt nur alte Ordner derselben Instanz. Vorher hätte eine Sicherung der Probe-Instanz im selben Ziel die Sicherungen der Demo mit aufgeräumt.

## 2026-11-28 · Rückspielung mit Rückfrage

`restore.sh` ersetzt die Datenbank vollständig. In der Nachbauprobe war ohne Blick in das Skript nicht zu erkennen, welche Instanz es trifft. Es fragt deshalb vor jeder Änderung mit dem Namen der Instanz nach und bricht ohne `ja` ab, ohne etwas zu verändern. Die Frage steht auf der Fehlerausgabe, damit sie auch ohne Terminal erscheint. Ein Ordner einer anderen Instanz wird nicht abgewiesen, weil die Probe-Rückspielung genau das braucht, aber das Skript sagt es dazu. Für Prüfläufe lässt `SICHERUNG_OHNE_RUECKFRAGE=ja` die Frage weg. Aus cron läuft nur die Sicherung, nie die Rückspielung.

## 2026-11-28 · /metrics nur im internen Netz

Die Zähler unter `/metrics` enthalten keine Kennungen, verraten aber Nutzung und Version. Caddy leitete sie bisher wie jede Anfrage an die API weiter. Seit der Nachbauprobe antwortet Caddy darauf mit 404, die Zähler sind nur im internen Netz der Container abrufbar. Das Betriebshandbuch nennt den Aufruf dafür.

## 2026-11-28 · Prüfungen über eine Variable für die Adresse

Im Handbuch stand in jedem Prüfbefehl `localhost:8080`. In der zweiten Nachbauprobe prüfte die Betreiberin der zweiten Instanz damit die Produktion und bekam „ok“. Alle Prüfungen verwenden deshalb `$adresse`, die einmal in Installation, Schritt 4, gesetzt wird. Eine Shell-Variable bleibt kopierbar, ein Platzhalter wie `<adresse>` müsste in jedem Befehl von Hand ersetzt werden.

## 2026-11-28 · Lizenzangaben über REUSE.toml

Die Lizenzangaben stehen zentral in `REUSE.toml` statt als Kopfzeile in jeder Datei. Voreinstellung ist EUPL-1.2 für Code und Dokumentation. CC BY-SA 4.0 gilt für Inhaltspakete, Illustrationen und Bildschirmfotos, CC0-1.0 für die aufbereiteten Umrisse aus Natural Earth. Die Grafik-Module `items.ts` und `archive.ts` enthalten Code und Zeichnung zugleich und tragen deshalb beide Lizenzen. Kopfzeilen in über 800 Dateien hätten jede Änderung aufgebläht, und eine vergessene Kopfzeile fällt in `REUSE.toml` nicht an. `reuse lint` läuft in jedem Prüflauf.

## 2026-11-28 · Stückliste und Lizenzliste aus pnpm, ohne Zeitstempel

Stückliste (CycloneDX) und `THIRD_PARTY_LICENSES.md` erzeugt `pnpm licenses:write` aus dem Lockfile, getrennt nach Laufzeit und Werkzeugen. Zeitstempel und Seriennummer fallen weg, Komponenten und Abhängigkeiten werden sortiert. So ändert sich die Datei nur, wenn sich Pakete ändern, und `pnpm licenses:check` kann bei jedem Lauf prüfen, dass sie zum Lockfile passt. Eine eigene Seriennummer je Lauf hätte bei jedem Prüflauf einen Unterschied erzeugt.

## 2026-11-28 · Lizenztexte in jeder Auslieferung

Die Oberfläche liefert unter `/lizenzen/` die Texte der EUPL und der CC BY-SA aus, dazu die Lizenzen der gebündelten Module (`dritte.md`, von Vite erzeugt) und der Schriften und Module des Service Workers (`weitere.md`), die Vite nicht erfasst. Die Seite „Über diese Demo“ verlinkt sie. Das Abbild der API enthält `LICENSES/` und `lizenzen/dritte.md`, beim Bau aus den ausgelieferten Paketen erzeugt. Fünf Pakete der API bringen keine Lizenzdatei mit. Für sie stehen Lizenz und Urheber aus `package.json`, der Abschnitt aus der README und bei Apache-2.0 und MPL-2.0 der volle Wortlaut aus einem anderen Paket darin. Übergabepaket und Bilderpaket enthalten Lizenzhinweis und Namensnennung in derselben Form.

## 2026-11-28 · Content-Security-Policy ohne unsafe-inline und ohne eval

Die Richtlinie erlaubt nur die eigene Herkunft, Bilder zusätzlich als `data:` für die Papierstruktur in den Stilen. zod erzeugt zur Beschleunigung Prüfcode mit `new Function`, was eine Richtlinie ohne `unsafe-eval` blockiert und in der Konsole meldet. zod läuft deshalb in der Oberfläche ohne erzeugten Code (`jitless`). Die Einstellung steht im selben Bündel wie zod, weil sie vor dem ersten Schema greifen muss. Im Einstiegsbündel kam sie zu spät. Die Prüfung ist dadurch etwas langsamer, bei den kleinen Datenmengen der App ohne spürbaren Unterschied. `e2e/sicherheit.spec.ts` meldet jeden Verstoß in Chromium, Firefox und WebKit.

## 2026-11-28 · HSTS ohne includeSubDomains

HSTS gilt ein Jahr, aber nur für den Namen der Instanz. Mit `includeSubDomains` oder `preload` würde eine Schule oder ein Träger, der Gartway Quest unter einer Subdomäne betreibt, alle anderen Dienste dieser Domäne auf HTTPS festlegen, ohne das zu wollen.

## 2026-11-28 · Begrenzung für Geräte je Gruppe, nicht je Adresse

Hinter dem Router einer Schule teilen sich alle Geräte einer Klasse eine Adresse. Mit einer Begrenzung je Adresse teilen sich alle Gruppen einer Klasse dieselben 60 Abfragen je Minute. Im vollständigen Testlauf, in dem alle Anfragen von derselben Adresse kommen, schlug deshalb ein Test fehl, der allein durchlief. Seit der Zählung je Gruppe laufen alle 55 Tests in Chromium durch. Abfragen mit Zugangs-Token (Stand, Ereignisse, Bildbeiträge, Werkstatt) zählen deshalb je Gruppe. Nur Klassencode-Abfrage und Beitritt, die ohne Token kommen, zählen je Adresse.

## 2026-11-28 · Nur dem eigenen Proxy glauben (PROXY_HOPS)

Die API glaubte bisher jeder Angabe in `X-Forwarded-For`. Ein Gerät konnte damit eine beliebige Adresse vortäuschen und die Begrenzung der Klassencodes umgehen. Jetzt gilt nur, was die letzten `PROXY_HOPS` Proxys eintragen, voreingestellt 1 für Caddy. Steht vor Caddy ein weiterer Proxy des Hosters, wird der Wert auf 2 gesetzt. Fastify 5.12 wertet eine Zahl für `trustProxy` nicht so aus wie dokumentiert, deshalb steht eine Funktion an ihrer Stelle. `apps/api/test/limits.test.ts` prüft beides.

## 2026-11-28 · Befunde von pnpm audit bewertet statt erzwungen

`pnpm audit --prod` ist ohne Befund. Drei mittlere Befunde betreffen Werkzeuge im Bau (esbuild in drizzle-kit, glob und minimatch in workbox-build) und keinen Weg in die Auslieferung. Neuere Unterpakete über `overrides` zu erzwingen, hätte die Schnittstellen der Werkzeuge gebrochen. Die Bewertung steht in `docs/sicherheit.md`, behoben werden die Befunde mit neuen Fassungen der Werkzeuge.

## 2026-11-28 · Bündel nach Ansicht statt Sammelgruppen

Die Spielansicht lud 265,5 KB JavaScript nach gzip, das Budget sind 220 KB. Zwei Sammelgruppen der Bündelaufteilung waren die Ursache: Die Gruppe `motion` zog die ganze Bewegungsbibliothek in jede Ansicht, weil die Shell `MotionConfig` braucht, und die Umrisse von Sachsen lagen im Einstiegsbündel. Jetzt ist die Karte ein eigenes Bündel, das auf der Startseite sofort lädt. Bewegung läuft über `m`-Komponenten mit `LazyMotion`, deren Merkmale erst laden, wenn eine Bewegung sie braucht. Der Flug in die Kiste nutzt wie der Spielrahmen die Web Animations API. Der Abschlussmoment der finalen Quest ist ein eigenes Bündel. Ergebnis 195,0 KB. Die Galeriewand braucht Layout-Animation und lädt `motion` in ihrem Bündel vollständig.

## 2026-11-28 · Vorkomprimiert mit Brotli statt bei jeder Anfrage

Caddy komprimierte jede Antwort neu, für Chromium mit zstd in mittlerer Stufe. Das ergab für die Spielansicht 223,2 KB, mehr als gzip. Beim Bau legt `tools/build/precompress.ts` jetzt neben jede Datei eine Fassung mit Brotli Stufe 11 und gzip Stufe 9, Caddy liefert sie mit `precompressed` aus. Übertragen werden 171,5 KB, und der Server spart die Arbeit. Antworten der API komprimiert Caddy weiter bei der Anfrage.

## 2026-11-28 · Inhaltspaket per Preload

Das Inhaltspaket wurde erst angefragt, wenn die Spielansicht gerendert hatte, im gedrosselten Profil nach 2,3 Sekunden. `index.html` enthält jetzt Preload-Hinweise für Paketverzeichnis und Paket, beim Bau aus `content/` erzeugt. Fast jede Ansicht braucht das Paket, auch Karte und Lehrkräftebereich. Die Anfrage der App sendet keine eigenen Kopfzeilen mehr, damit der Browser die Vorab-Anfrage verwendet. Zusammen mit den kleineren Bündeln sank der LCP der Spielansicht von 3.136 auf rund 2.400 ms.

## 2026-11-28 · Labormessung mit Chromium statt Lighthouse

LCP und INP misst `tools/performance/lab.ts` mit Playwright in Chromium und drosselt Netz und Prozessor über das DevTools-Protokoll wie die mobile Voreinstellung von Lighthouse. Lighthouse selbst hätte eine weitere große Abhängigkeit gebracht und misst beim Laden einer Seite kein INP, weil dabei keine Interaktion stattfindet. Die Messung läuft gegen den Container, weil erst Caddy komprimiert. Das JavaScript-Budget prüft zusätzlich `e2e/performance.spec.ts` in jedem End-to-End-Lauf, weil die Größe nicht vom Rechner abhängt.

## 2026-11-28 · k6 als Abbild, Schuladressen über den Proxy

Die Lasttests laufen mit k6 aus dem Abbild `grafana/k6:2.4.0`. Das braucht keine Installation und läuft im Kurzlauf wie später auf anderer Hardware gleich. Damit 400 Geräte nicht als eine Adresse in die Begrenzung der Beitritte laufen, setzen die Skripte je Lerngruppe eine Schuladresse in `X-Forwarded-For`. Die Instanz übernimmt sie nur mit `PROXY_HOPS=2` und wenn Caddy dem Generator vertraut, aus dem privaten Netz oder über `TRUSTED_PROXIES`. Eine Ausnahme von der Begrenzung im Code hätte im Betrieb eine Hintertür gelassen. Die Einstellung gilt nur für die Dauer des Tests.

## 2026-11-28 · Aufnahmen mit Piper und der Stimme Thorsten

Für Geräte ohne deutsche Stimme liest die App vorab erzeugte Aufnahmen vor. Sie entstehen lokal mit Piper 1.8.0 und dem Modell `de_DE-thorsten-medium`, kein Text verlässt dabei den Rechner. Die Lizenzlage ist eindeutig: Der Datensatz Thorsten-Voice steht unter CC0 1.0 (Eintrag 7265581 bei Zenodo, Sprecher Thorsten Müller), das Modell wurde nur mit CC0-Daten trainiert, mit Thorsten-Voice und dem Grundmodell `nl_BE-rdh-medium`, die Sammlung `rhasspy/piper-voices` steht unter MIT. Damit dürfen die Aufnahmen wie die übrigen Inhalte unter CC BY-SA 4.0 stehen. Die Fassungen `low` und `high` derselben Stimme bauen auf englischen Grundmodellen auf, deren Daten hier nicht geprüft wurden. Sie kamen deshalb nicht in Frage. Piper und espeak-ng stehen unter GPL-3.0-or-later. Sie laufen nur beim Erzeugen und werden nicht ausgeliefert. Das Werkzeug prüft die Prüfsumme des Modells, damit jede Aufnahme mit derselben Stimme entsteht.

## 2026-11-28 · Sätze über die Vorleseleiste sammeln

Welche Sätze eine Aufnahme brauchen, bestimmt die Vorleseleiste selbst, nicht das Inhaltspaket. `e2e/speech.spec.ts` geht den Schnellweg und alle fünf Spiele an der Bastei in beiden Sprachfassungen durch, mit Start, allen Hinweisen, drei Fehlversuchen bis zur Auflösung und dem Erfolg, und lässt jede Ansicht mit einer nachgebildeten Gerätestimme vorlesen. So stimmen die Aufnahmen Satz für Satz mit dem überein, was die Leiste liest, auch bei Texten der Oberfläche. Derselbe Test prüft in jedem End-to-End-Lauf, dass jeder dieser Sätze eine Aufnahme hat. Ändert sich ein Text, schlägt er fehl, bis die Aufnahmen neu erzeugt sind. Sätze mit einer selbst gewählten Zahl, etwa die Abweichung einer Schätzung, haben nur für die Werte des Tests eine Aufnahme. Die Leiste überspringt Sätze ohne Aufnahme.

## 2026-11-28 · Aufnahmen erst laden, wenn sie gebraucht werden

Die Aufnahmen sind 3,6 MB groß. Im Vorabspeicher des Service Workers würde jedes Gerät sie laden, auch die vielen mit eigener Stimme. Die App lädt das Verzeichnis der Aufnahmen deshalb nur auf Geräten ohne deutsche Stimme und alle Aufnahmen erst, wenn dort Vorlesen eingeschaltet wird. Sie liegen dann in einem eigenen Cache und gehen ohne Netz. Der Service Worker beantwortet Teilanfragen aus der ganzen Datei im Cache, weil Browser Audio in Teilen anfragen können, und speichert nur Antworten, die wirklich Audio sind.

## 2026-11-28 · MP3 mit 32 kbit/s

Die Aufnahmen sind MP3, einkanalig, 22,05 kHz, 32 kbit/s. MP3 spielen alle unterstützten Browser ab. Opus wäre bei gleicher Qualität kleiner, wird aber von Safari nicht in jedem Behälter und jeder unterstützten Fassung abgespielt. Die Dateinamen leiten sich aus Stimme und gesprochenem Text ab, Caddy liefert sie deshalb mit einem Jahr Gültigkeit aus.

## 2026-11-28 · Jahreszahlen ausgeschrieben, Sätze getrennt

Die Sprachsynthese liest „1851“ als „eintausendachthunderteinundfünfzig“. `tools/speech/spoken.ts` schreibt Jahreszahlen von 1100 bis 1999 vor der Aufnahme als Hunderter aus, außer vor Mengen wie „Meter“. Der angezeigte Text bleibt gleich. Beim Sammeln fiel auf, dass die Vorleseleiste Teile ohne Leerzeichen zusammenzog, etwa „HinweisEin Haus …“ oder „1851Die Brücke …“, und auch Text für Screenreader und Beschriftungen von Schaltflächen las, etwa „nach obennach unten“ im Zeitstrahl. Das betraf auch Gerätestimmen. `apps/web/src/speech/readable.ts` lässt solchen Text jetzt weg und setzt zwischen aneinanderstoßende Teile ein Satzende.

## 2026-11-28 · Rundgang mit Zeiger und Unterschriften, als VP9

Der Rundgang entsteht mit Playwright in Chromium bei 1280 × 800 Pixeln (`e2e/screenshots/rundgang.spec.ts`). Weil die Aufnahme keinen Mauszeiger zeigt, legt das Skript einen Zeiger und kurze Unterschriften als Ebene über die Seite, nur in der Aufnahme. Zwischen Spielbereich, Lehrkräfteansicht und Galeriewand wechselt es über die Bedienelemente der App, wie eine Person es täte. Playwright speichert mit hoher Datenrate, 10,6 MB für 47 Sekunden. FFmpeg kodiert die Aufnahme deshalb als VP9 neu, gleiche Größe und Bildrate, 1,6 MB für 52 Sekunden. Das bleibt WebM und spielt in allen unterstützten Browsern.

## 2026-11-28 · Hauptweg als eigener Test gegen den Container

Der Hauptweg (`e2e/container/hauptweg.spec.ts`) läuft gegen den gestarteten Container in Chromium, Firefox und WebKit mit dem Profil iPad quer, in WebKit mit Touch. Die übrigen Container-Prüfungen betreffen Caddy, Datenbank und Sicherung und hängen nicht von der Engine ab, sie laufen einmal in Chromium. Die Orte bestätigt der Hauptweg mit der Klassenzimmer-Variante. QR-Code und Standort prüfen eigene Tests, die eine nachgebildete Kamera oder einen gesetzten Standort brauchen. Jede Aktion hat eine Grenze von 30 Sekunden, damit ein fehlendes Ziel mit Hinweis scheitert statt erst am Ende des Tests.

## 2026-11-28 · Container-Prüfung ohne Secure-Cookie und mit mehr Kopien je Stunde

`pnpm test:container` startet die Instanz mit `SESSION_COOKIE_SECURE=false` und `VISITOR_COPIES_PER_HOUR=30`. Die Prüfung läuft über reines HTTP auf `localhost`. WebKit speichert dort kein Cookie mit Secure, die Lehrkraft verlöre nach dem ersten Klick ihre Kopie. Das gilt schon für den lokalen Testserver. Dass die Voreinstellung Secure setzt, prüft `apps/api/test/teacher.test.ts`. Mehrere Container-Tests legen je eine eigene Kopie an, mehr als die fünf, die im Betrieb je Stunde und Adresse erlaubt sind. Beide Werte gelten nur für diesen Prüflauf.

Geändert am 2026-11-29: `SESSION_COOKIE_SECURE` gibt es nicht mehr. Die Container-Prüfung läuft mit denselben Einstellungen wie der Schnellstart, nur `VISITOR_COPIES_PER_HOUR=30` bleibt.

## 2026-11-28 · Neue Bildbeiträge über den Kanal der Lerngruppe

Ein eingereichtes Bild meldet die Schnittstelle über denselben SSE-Kanal wie neue Ereignisse, ohne Inhalt. Die Bereiche „Übersicht“ und „Bildbeiträge“ laden danach neu. Vorher erschien ein Bild erst nach Neuladen der Seite, das fiel beim Hauptweg auf. Ein eigener Kanal für Bilder wäre ein zweiter offener Anschluss je Lehrkraft für dieselbe Nachricht.

## 2026-11-28 · Abdeckung nur für die Kernmodule, je Datei

`pnpm test:abdeckung` misst die Zeilen der Kernmodule (Ereignisse, Synchronisation, Renderer, Indikatoren, Löschregeln, Übergabe, Liste in `tools/tests/core-modules.ts`) und verlangt je Datei mindestens 90 Prozent. Eine Schwelle über alle Dateien ließe eine schwache Datei hinter starken verschwinden. Oberfläche und Routen ohne Fachlogik decken die End-to-End-Tests ab, eine Zeilenquote dafür sagte wenig. `pnpm check` führt den Lauf mit Schwelle aus.

## 2026-11-28 · Testzahlen aus dem Lauf und aus der Liste

`docs/tests.md` erzeugt `pnpm tests:bericht`. Die Einheitentests zählt ein echter Lauf, weil `vitest list` mit `it.each` erzeugte Tests nur einmal nennt. Die End-to-End-Tests listet Playwright je Engine auf, Tests, die sich in einer Engine überspringen, stehen mit Grund darunter. `pnpm check` vergleicht nur die Zahlen. Die Werte der Abdeckung stehen zur Information in der Datei und würden sonst bei jeder Änderung an einem Kernmodul den Vergleich brechen, die Schwelle prüft der Lauf selbst.

## 2026-11-29 · Zustandsmatrix mit axe in Chromium und WebKit

`e2e/barrierefreiheit.spec.ts` führt jede Ansicht in die Zustände, in denen sich Rollen, Namen und Farben ändern: Start, Fehlversuch mit geöffnetem Hinweis und Abschluss je Format, offene Dialoge, offline, beigetretene Gruppe, Lehrkräftebereich. Das geschieht je in Tag und Abend bei 100 und 200 Prozent, dazu im hohen Kontrast bei 200 Prozent. Hoher Kontrast bei 100 Prozent fehlt, weil die Farbpaare dieselben sind und die Kontrastprüfung sie ohne Browser prüft. Firefox fehlt wegen des Absturzes unter axe (Eintrag vom 2026-11-27). Dort laufen Darstellung und Tabulatorfolge ohne axe.

## 2026-11-29 · Tabulatorfolge als aufgezeichnete Folge je Engine

`e2e/tabulatorfolge.spec.ts` hält je Ansicht die Folge aus Rolle und Name fest und vergleicht sie mit einer Datei je Engine. Die Engines unterscheiden sich: Firefox setzt den Fokus auch auf Bereiche mit Scrollleiste, etwa die Karte, und WebKit auf dem iPad bietet an der Galeriewand kein Vollbild an. Eine gemeinsame Datei wäre nur mit Ausnahmen zu halten. Die Aufzeichnung beginnt vor dem ersten Element der Seite, auch wo eine Ansicht den Fokus selbst auf ihre Überschrift setzt. Uhrzeiten im Namen werden zu „hh:mm“, damit die Folge nicht von der Uhr abhängt. Eine gewollte Änderung wird mit `--update-snapshots` neu aufgezeichnet und im Diff gelesen.

## 2026-11-29 · Umbruch bei 390 CSS-Pixeln und 200 Prozent als eigene Vorgabe

WCAG 1.4.10 verlangt 320 CSS-Pixel bei normaler Schrift. Dazu kommt als eigene Vorgabe ein Smartphone mit 390 CSS-Pixeln bei 200 Prozent Schrift, weil die Einstellung bis 200 Prozent reicht und Kinder sie auf dem Telefon der Lehrkraft nutzen könnten. Damit Spalten bei langen deutschen Wörtern nicht breiter werden als der Bildschirm, gilt `overflow-wrap: anywhere` auf dem ganzen Dokument, Raster haben Spalten mit `minmax(0, 1fr)`, Mindestbreiten in `rem` sind mit `min(100%, …)` begrenzt. Nach Silben getrennt wird seit dem 2026-11-30 nicht mehr, siehe „Keine automatische Silbentrennung“.

## 2026-11-29 · Laufende Übersicht und Galeriewand lassen sich anhalten

WCAG 2.2.2 verlangt, dass sich selbst aktualisierende Inhalte anhalten lassen. Die laufende Übersicht und die Galeriewand haben die Schaltfläche „Aktualisierung anhalten“. Angehalten bleibt der letzte Stand stehen, der Kanal der Lerngruppe bleibt offen, die Übersicht lädt aber nicht nach. „Weiter aktualisieren“ lädt sofort. Der Zustand gilt nur für die offene Seite. Eine Lehrkraft, die nach einer Stunde zurückkommt, sieht wieder den laufenden Stand.

## 2026-11-29 · Sprache je Spalte beim Zuordnen

Das Inhaltsformat kennt für das Zuordnen `leftLanguage` und `rightLanguage` mit einer Sprachkennung nach BCP 47, das Spiel setzt sie als `lang` an die Begriffe. Bautzen setzt `hsb` für die obersorbischen Begriffe. Das Paket behält die Fassung 1.1.0, weil das Feld wahlfrei ist und kein Ereignis und keine Auswertung davon abhängt. Wendungen in einer anderen Sprache mitten in einem deutschen Satz bräuchten eine Auszeichnung im Text. Das Format hat keine, und eine eigene Markierung im Text ist für zwei Hinweise zu viel. Das steht als offen in `docs/barrierefreiheit.md`.

## 2026-11-29 · Lade- und Fehlerzustände auf Papierkarte mit Kopfleiste

Lädt ein Ort, eine Aufgabe, die Kiste oder das Studio, steht die Kopfleiste mit Demohinweis und Einstellungen schon da, die Ladeanzeige mittig darunter. Lässt sich ein Inhalt nicht laden, zeigt die Ansicht dieselbe Papierkarte wie „Diese Seite gibt es hier nicht“ mit einer Überschrift, die sagt, was fehlt, dem Satz, dass der gesicherte Stand erhalten bleibt, „Noch einmal laden“ und „Zur Karte“. Der Lehrkräftebereich nennt bei einem Fehler, was nicht geladen wurde und dass die Daten auf dem Server bleiben. Ohne Meldung des Servers unterscheidet die Oberfläche zwischen einem Server, der nicht antwortet (Status ab 500), und einer abgelehnten Anfrage. Die Galeriewand zeigt ohne Verbindung und ohne letzten Stand eine Karte „Die Wand wartet auf Verbindung.“ statt einer leeren Fläche. Die Fotos dieser Zustände entstehen mit `SCREENSHOT_STATES_DIR` aus `e2e/screenshots/zustaende.spec.ts`, nie in `docs/bilder`, damit dort kein Fehlerzustand landet.

## 2026-11-29 · Startbilder für iPad und Kategorien im Manifest

Safari auf dem iPad zeigt beim Start vom Home-Bildschirm nur ein Startbild, wenn es per `apple-touch-startup-image` für genau die Bildschirmgröße angegeben ist. `tools/icons/startbild.ts` erzeugt es für acht iPad-Größen hoch und quer aus denselben Papierebenen wie das Icon, Sand, Elbe und Tannengrün mit Licht von links oben. Die 16 Dateien liegen unter `apps/web/public/startbild/` und gehören nicht in den Vorabcache des Service Workers, weil jedes Gerät nur eines braucht. Ob iPadOS sie anzeigt, ist nur in der Sitzung am Markup geprüft, nicht auf einem Gerät. Das Manifest nennt zusätzlich die Kategorien `education` und `kids`. Das Icon hat gerundete Ecken über einen Beschnittpfad, die maskierbaren Fassungen bleiben vollflächig.

## 2026-11-29 · Kerzengelb nur für Belohnungen, Hinweise in Sandstein

Fehlversuche, Hinweise und Fehlermeldungen hatten dieselbe gelbe Fläche wie die Gewinnkarte. Damit stand dieselbe Farbe für „gewonnen“ und „noch nicht“. Sie stehen jetzt auf Sandstein (`--hint-soft`) mit einem Rand in dunklem Sandstein (`--hint-edge`), Kerzengelb steht für Item, Kiste und Fokus und als Griff von Regler und Umschalter, nicht mehr für Hinweise und Fehler. Fehlermeldungen tragen ein Warnzeichen statt der Glühbirne, die Tipps vorbehalten ist. Ebenso auf Sandstein stehen die Abzeichen für Musterablauf und vorbereiteten Spielstand, wartende Bildbeiträge, der Hinweis im Gruppenbericht und die gemeinsame Änderung im Versionsvergleich. Im Abend und bei hohem Kontrast gelten eigene Werte. Die Paare stehen in `tools/contrast/pairs.ts`.

## 2026-11-29 · Rand von Bedienelementen mit mindestens 3 zu 1

Antwortknöpfe, Ereigniskarten, Namens-Chips, Kartenschilder und der Schließen-Knopf der Dialoge hatten den hellen Trennrand `--border-soft` mit 1,5 zu 1 zur Fläche. Sie nutzen jetzt `--control-edge`, der auf Papier und auf der zweiten Papierfläche 3 zu 1 erreicht. `--border-soft` bleibt für Trennlinien, die nichts bedienen.

## 2026-11-29 · Die Elbe als hellstes Band der Karte

Der Fluss war Türkis und damit dunkler als die Sachsenfläche. Auf der vorderen Ebene ist er jetzt hell (`--river-bright`) mit Glanzlinie, und das Stück von Meißen bis zur Bastei liegt als eigenes, breiteres Band darüber. `pathStretch` in `apps/web/src/map/stretch.ts` schneidet es aus dem Elbpfad zwischen den beiden Punkten, die Einheitentests prüfen Anfang und Ende. Der übrige Lauf bleibt schmaler und tritt zurück.

## 2026-11-29 · Papierboden für einfache Seiten

Beitreten, „Diese Seite gibt es hier nicht“, Lade- und Fehlerzustände standen als weiße Karte auf glattem Blau. Unter ihnen liegt jetzt ein flacher Boden aus denselben Papierebenen wie die Karte, Land, Elbe und Wald mit Schatten nach rechts unten (`PaperGround`). Er ist rein dekorativ, `aria-hidden` und reagiert nicht auf Zeiger. Eine Szene je Seite wäre neuer Umfang.

## 2026-11-29 · Nächstes Spiel auf der Ortsseite, kompakte Szene auf dem Telefon

Auf dem Telefon lag zwischen Kopfleiste und erstem „Spielen“ fast ein ganzer Bildschirm. Die Ortsseite nennt jetzt unter der Beschreibung das erste offene Spiel als großen Knopf („Erstes Spiel“, danach „Als Nächstes“). Die Szene ist auf schmalen Geräten niedriger, im Spiel ebenso. Bei Puzzle, Zeitstrahl, Zuordnen und Dilemma beginnt die Aufgabe damit auf dem ersten Bildschirm, der Prüfknopf folgt nach dem Spielfeld. Ihn nach oben zu holen, hieße zu prüfen, bevor man das Feld gesehen hat. Im Studio steht „Bild einreichen“ am Ende, weil davor das Bild entsteht.

## 2026-11-29 · Inaktive Knöpfe mit gestricheltem Rand

Inaktive Knöpfe waren ein blasses Blau mit weißer Schrift. Sie sind jetzt Papier mit gestricheltem Rand und gedämpfter Schrift, ohne Schatten, und lesen sich damit als „noch nicht“ und nicht als schwacher Hauptknopf. WCAG nimmt inaktive Bedienelemente von den Kontrastanforderungen aus, die Schrift erreicht trotzdem 4,5 zu 1. Native Kontrollkästchen und Optionsfelder behalten die Darstellung des Browsers.

## 2026-11-29 · Kleine Balken im Lehrkräftebereich

Die Übersicht zeigt „4 von 8“ Stationen, die Werkstatt-Auswertung die Anteile „Viel Spaß“, „Passend schwer“ und „Klar, was zu tun ist“ zusätzlich als schmalen Balken (`MiniBar`). Die Zahl bleibt als Text daneben, der Balken ist `aria-hidden` und bei erzwungenen Farben mit Systemfarben gezeichnet. Ein Diagramm mit Achsen wäre für fünf Gruppen zu viel.

## 2026-11-29 · Vorlesen-Leiste flach und die Seite darunter scrollbar

Die Leiste lag auf dem iPad als hoher Kasten über dem Hauptknopf. Ab 48 rem Breite stehen Satz und Knöpfe nebeneinander in einer flachen Leiste. Solange sie offen ist, bekommt die Seite unten Platz, damit sich alles darunter hervorscrollen lässt.

## 2026-11-29 · Offene Plätze der Kiste zeigen das Item

Die Kiste verspricht „ein festes Item, das vorher zu sehen ist“, zeigte für offene Plätze aber nur einen leeren Kreis. Der Kreis enthält jetzt das Item klein, blass und in Grau. Gewonnene Items bleiben farbig auf weißem Papier.

## 2026-11-29 · Fortschrittskerben als Raster zwischen 12 px und 1,5 rem

Bei 200 Prozent Schrift blieben die Kerben 12 px breit und lasen sich als Nullen. Ganz in `rem` passten die 16 Kerben der Kiste nicht mehr auf ein Telefon. Die Kerben sind deshalb Spalten eines Rasters, je zwischen 12 px und 1,5 rem breit, die Höhe bleibt 10 px. Sie nehmen den Platz, der da ist, und sind bei jeder Schriftgröße breiter als hoch. Den Wert nennt der Text daneben.

## 2026-11-29 · Bilder der Dokumentation ohne Geräterahmen

Für die Bilder in `docs/bilder/` war ein schlichter Tablet-Rahmen als SVG freigestellt. Er entsteht nicht, die Zeit geht in die Endprüfung. Die Bilder zeigen die Oberfläche ohne Rahmen, die Größe steht in `docs/bilder/README.md`.

## 2026-11-29 · Skalierung über Paket, Laden und Motor belegt, Karte bleibt gestaltet

Das technische Paket mit 15 Orten und 75 Aufgaben läuft jetzt durch Bau, Laden für unterwegs und Motor (`apps/web/test/skalierung.test.ts`). Bisher prüfte der Skalierungstest nur Schema und Inhaltsprüfung. Die Karte nimmt es nicht auf: Jeder Ort hat dort ein eigenes Wahrzeichen und eine gestaltete Lage des Schilds, und bei 15 Orten auf der Fläche Sachsens bräuchte die Karte eine andere Gestaltung mit Gruppen oder Zoom. Für eine Quest mit wenigen Orten ist ein gestalteter Ort von Hand die bessere Karte. Was ein neuer Ort dort braucht, steht in `docs/inhalte-einspielen.md`.

Abgelöst am 2026-11-29 durch „Nummerierte Marken für Orte ohne Figur“: Die Karte nimmt jetzt jedes Paket auf.

## 2026-11-29 · Besucherkopien übernehmen die Bestätigung der Einwilligungen

Eine Besucherkopie über „Selbst ausprobieren“ übernimmt die Einstellungen der Beispielklasse einschließlich der Bestätigung der Einwilligungen. Ohne sie entstünden in der Kopie keine Beobachtungen, und das Dashboard ließe sich nicht ausprobieren. Die Bestätigung steht in der Freigabe der Kopie und lässt sich abwählen. Die Datenschutzerklärung und `docs/datenschutz-architektur.md` sagen das ausdrücklich, ebenso, dass die Demo nicht für Klassen gedacht ist. Eine Kopie verschwindet nach 24 Stunden mit allen Daten. Die Alternative, Kopien ohne Bestätigung anzulegen, hätte das Ausprobieren um einen Schritt verlängert, der in der Demo nichts schützt, weil dort keine echten Klassen spielen sollen.

## 2026-11-29 · Prüfungen setzen ein Git-Repository voraus

`pnpm check` und `pnpm check:schnell` laufen nur in einem Git-Repository. `reuse lint` beachtet `.gitignore` nur mit Git und prüfte ohne es auch jede Datei in `node_modules/`. Die Verweisprüfung zählt nur Ziele, die eingecheckt sind oder die Git mit Absicht ignoriert. Vorher sah sie im Dateisystem nach und ließ einen Zwischenspeicher gelten, den es nur auf dem Prüfrechner gab, ein frischer Klon fiel durch. Ein Stand ohne `.git`, etwa ein entpacktes Archiv, braucht vor der Prüfung `git init` und `git add -A`. Das steht in `CONTRIBUTING.md`. Eine eigene Dateiliste für Stände ohne Git hätte die Regeln aus `.gitignore` ein zweites Mal gepflegt.

## 2026-11-29 · Demo-Anmeldung nur mit dem Profil demo

Bisher war die Demo-Anmeldung offen, sobald die Beispielklasse in der Datenbank stand. Wer auf einer Schulinstanz einmal `seed:demo` aufrief, öffnete damit eine Anmeldung ohne Prüfung einer Person. Jetzt hängt sie an der Einstellung `DEMO_LOGIN`, Voreinstellung aus. Die API lehnt die Demo-Anmeldung ohne sie mit 403 `demo_login_off` ab, auch mit Beispielklasse. `seed:demo`, `demo:reset` und der Dienst `demo` brechen ohne sie ab. Gesetzt wird sie nicht von Hand, sondern von `compose.yaml` aus `COMPOSE_PROFILES` (`${COMPOSE_PROFILES:+true}`), also mit genau dem Schalter, der auch den Demo-Dienst startet. Der Aufruf `docker compose --profile demo up -d` reicht dafür nicht, weil Compose `--profile` nicht in die Interpolation übernimmt. README, Handbuch und alle Befehle nennen deshalb `COMPOSE_PROFILES=demo docker compose up -d`. Ein Profil außer `demo` gibt es nicht. Die Container-Prüfung belegt beide Fälle: mit Profil der Hauptweg in drei Engines, ohne Profil 403 auch nach dem Einspielen der Beispielklasse (`e2e/container/leer/zugang.spec.ts`).

## 2026-11-29 · Secure nach dem Protokoll der Anfrage

Das Sitzungs-Cookie trug immer `Secure`, außer mit `SESSION_COOKIE_SECURE=false`. Safari speichert über `http://localhost` kein Cookie mit `Secure`, der Schnellstart ließ sich dort nicht als Lehrkraft bedienen. Jetzt bekommt das Cookie `Secure`, sobald die Anfrage über HTTPS kommt. Hinter Caddy gilt dafür `X-Forwarded-Proto`, aber nur von einem vertrauten Proxy (`trustProxy` mit `PROXY_HOPS`). Auf einem Server mit Domänenname leitet Caddy HTTP auf HTTPS um, und der Port der API ist von außen nicht veröffentlicht, also trägt das Cookie dort immer `Secure`. `SESSION_COOKIE_SECURE` entfällt, weil es nichts mehr gibt, was man damit sinnvoll abschalten könnte. Tests in `apps/api/test/teacher.test.ts` prüfen HTTPS über den Proxy, reines HTTP und eine gefälschte Angabe ohne vertrauten Proxy.

## 2026-11-29 · Fehlereinträge von Caddy ohne Anfrage

Für die Datenschutzerklärung wurde nachgesehen, was Caddy tatsächlich protokolliert. Zugriffsprotokolle sind aus, aber bei einem Fehler ab Status 500, etwa wenn die API nicht erreichbar ist, hängt Caddy die Anfrage an den Eintrag: IP-Adresse und Port des Geräts, Pfad mit Abfrage und alle Kopfzeilen außer Cookie und Authorization. An einer Probe-Instanz mit angehaltener API gesehen. `deploy/Caddyfile` filtert diese Felder jetzt im Standardprotokoll heraus. Übrig bleiben Zeitpunkt, Methode, Host, Status und Ursache, das reicht für die Fehlersuche. Ein Test im Container hält die API kurz an und prüft das Protokoll. Eine Speicherdauer in Tagen, wie sie für die Datenschutzerklärung vorgesehen war, gibt es nicht: Weder Caddy noch die API schreiben Dateien, Docker begrenzt die Protokolle je Dienst auf drei Dateien zu 10 MB, und ein neu angelegter Container beginnt leer. Die Datenschutzerklärung beschreibt genau das, statt eine Frist zu nennen, die keine Einstellung durchsetzt.

## 2026-11-29 · Impressum und Datenschutzerklärung der Demo

Das Impressum nennt die Angaben nach § 5 DDG mit Telefonnummer und Umsatzsteuer-Identifikationsnummer. Die frühere Angabe „Softwareentwicklung“ entfällt, weil sie in den Vorgaben nicht stand. Die Datenschutzerklärung nennt den Hosting-Anbieter mit Anschrift, Serverstandort und Vertrag zur Auftragsverarbeitung, die Protokolle wie oben, das eine Cookie und den Speicher im Browser nach § 25 Abs. 2 Nr. 2 TDDDG, den nächtlichen Reset mit allen Eingaben aus Besucherkopien und das Beschwerderecht beim HBDI. Dessen Anschrift steht nicht darin, weil die Seite der Behörde aus der Prüfumgebung nicht erreichbar war und eine ungeprüfte Anschrift nicht in die Erklärung soll. Ein Test (`e2e/rechtliches.spec.ts`) prüft die Angaben, dass ohne Anmeldung kein Cookie entsteht und nichts von fremden Servern geladen wird. Welcher Anbieter das ist, regelt „Hosting bei Google Cloud“.

## 2026-11-29 · Nummerierte Marken für Orte ohne Figur

Die Karte soll alle 15 Orte des Skalierungspakets lesbar zeigen, auf 360 px Breite und auf dem iPad, ohne überlappende Marken. Gestaltete Wahrzeichen mit Schildern brauchen je Ort etwa 80 × 110 px, auf dem Telefon misst Sachsen rund 330 × 220 px. Deshalb gilt: Hat jeder Ort des Pakets eine gestaltete Figur, bleibt die Karte wie sie ist. Sonst zeigt sie alle Orte als nummerierte Papiermarken mit 48 px Trefferfläche. Eine reine Funktion (`apps/web/src/map/layout.ts`) schiebt eng liegende Marken auseinander, bis sich ihre quadratischen Trefferflächen nicht mehr berühren, hält die Lesefläche frei und zeichnet einen Faden zum Ort. Sie arbeitet ohne Zufall, damit Tests und Bilder gleich bleiben. Namensschilder werden in echter Schrift gemessen und auf die erste freie Seite gelegt, sonst bleibt nur die Nummer. Die Legende unter der Karte nennt alle Orte. Verworfen wurden Gruppen, die sich erst beim Antippen öffnen (zwei Schritte bis zum Ort, schlecht mit Tastatur), und ein zoombarer Ausschnitt (Gesten, die nicht jedes Kind bedienen kann). Die Projektion der Ortskoordinaten steht jetzt in `apps/web/src/map/saxony-map.ts`, die Oberfläche rechnet sie ohne d3 nach, ein Test vergleicht sie mit den Punkten der Kartenaufbereitung. Geprüft ist das mit den 15 Orten des Skalierungspakets auf Telefon, iPad und bei 200 Prozent Schrift.

## 2026-11-29 · Zweite Quelle für den Umzug der Manufaktur

Die Aussage zum Umzug der Porzellanmanufaktur ins Triebischtal stützte sich neben der Zeittafel der Albrechtsburg auf eine englische Ausflugsseite. Diese Seite ist ersetzt durch den Beitrag „Meissener Porzellan“ der Meißen-Lese, der den Auszug aus der Albrechtsburg 1863 in einen Neubau im Triebischtal nennt. Den heutigen Standort belegt die Geschichtsseite der Manufaktur, die schon für das Jahr 1710 als Quelle dient. Die drei Quellen auf `albrechtsburg-meissen.de` führen als Herausgeberin jetzt die Albrechtsburg Meissen, nach dem Namen der Website.

## 2026-11-30 · Hosting bei Google Cloud

Die Demo unter `demo-quest.gartway.de` läuft auf einer VM bei Google Cloud in der Region `europe-west3` (Frankfurt am Main). Vertragspartner ist die Google Cloud EMEA Limited in Dublin. Google stellt nur die Technik bereit und verarbeitet die Daten in unserem Auftrag nach dem Cloud Data Processing Addendum (Art. 28 DSGVO). Eine Übermittlung an Google LLC in die USA ist nicht ausgeschlossen. Sie ist über das EU-US Data Privacy Framework und Standardvertragsklauseln abgesichert, und die Datenschutzerklärung sagt das unter „Hosting“. Der frühere Satz, es werde nichts außerhalb der Europäischen Union übermittelt, ist deshalb entfallen. Die Angaben stehen in `apps/web/src/site/operator.ts`, damit eine eigene Instanz sie an einer Stelle ersetzt. Die Einrichtung des Servers beschreibt `docs/betrieb.md`. Der Server wird aus dem öffentlichen Repository eingerichtet.

## 2026-11-30 · Keine automatische Silbentrennung

Die App richtet sich an die Klassen 4 bis 8 und bietet einfache Sprache. Automatisch getrennte Wörter wie „Sammel-kiste“ lesen sich für diese Gruppe schwerer als ein Wort, das ganz in die nächste Zeile rückt. Deshalb gilt `hyphens: manual` für die ganze App. Bisher wurde Fließtext überall nach Silben getrennt, auf schmalen Geräten auch Überschriften, Schaltflächen und Tabellen. Getrennt wird jetzt nur noch, wo ein weiches Trennzeichen im Text steht. Damit lange Wörter auch mit 200 Prozent Schrift auf dem Telefon Platz finden, wachsen dort Abstände und Innenabstände der Schaltflächen nicht mehr mit der Schrift mit, Überschriften sind auf einen Anteil der Bildschirmbreite begrenzt, und Spielzeilen, Gewinnkasten und Ortsbestätigung ordnen sich bei wenig Platz untereinander an. Ab 150 Prozent Schrift rückt auf dem Telefon das Symbol einer Schaltfläche über die Beschriftung, sobald diese nicht in eine Zeile passt (`data-text-size` am Wurzelelement). Eine vorübergehende Prüfung hat alle öffentlichen Seiten, Gruppenseiten, Spiele und den Lehrkräftebereich bei 360 und 390 px mit 100 und 200 Prozent Schrift sowie bei 1280 px mit 200 Prozent abgesucht. Mit normaler Schrift bricht nur eine lange Adresse im Lehrkräftebereich um. Mit 200 Prozent Schrift bleiben auf dem Telefon einzelne Wörter, die länger sind als eine Zeile, etwa „Fledermausquartier?“, „Montanlandschaft“ in den Zeitstrahl-Karten oder „Standardvertragsklauseln“ in der Datenschutzerklärung, im Studio bei 1280 px zwei Item-Namen. Sie brechen am Zeilenende um, ohne Trennstrich, und nichts ragt über den Rand. Der Demohinweis heißt kürzer „Demo mit Beispielinhalten“ und steht in einer Zeile, nur auf dem Telefon mit großer Schrift bricht er zwischen den Wörtern um.

## 2026-11-30 · Ortsschilder wachsen mit dem Text

Die Schilder der Karte haben keine feste Breite mehr, sie sind so breit wie ihr Text, bei „Bastei, begonnen, 2 von 5“ ebenso wie bei „Meißen, Finale, offen“. Figuren liegen immer unter den Schildern. Das Schild von Bautzen steht über der Figur, weil es unter ihr das Schild der Bastei berührte. Nach dem Zeichnen misst die Karte in echter Schrift nach: Jedes Schild liegt ganz auf der Karte und nicht über der Lesefläche, kein Schild berührt ein anderes, und keine fremde Figur deckt mehr als ein Zehntel eines Schildes ab. Passt das nicht, etwa auf dem Telefon mit 200 Prozent Schrift, zeigt die Karte die nummerierten Marken mit Legende aus „Nummerierte Marken für Orte ohne Figur“. Gemessen wird neu, wenn sich Größe, Schrift, Lesefläche oder der Stand eines Ortes ändern. Ein Test prüft alle Zustände bei 1920, 1280 und 360 px mit 100 und 200 Prozent Schrift: Der Text steht ganz im Kasten, und an jeder Ecke und in der Mitte eines Schildes liegt das Schild selbst oben.

## 2026-11-30 · Szenenbilder oben verankert

Die Szenen über Ort und Spiel füllen die Breite und werden dafür oben und unten beschnitten. Bisher war das Bild unten verankert, auf breiten Bildschirmen fehlten deshalb Turmspitzen und das Rad des Fördergerüsts. Die Papierebenen messen jetzt, wo ihr höchster Inhalt liegt, und verschieben den sichtbaren Ausschnitt so weit nach oben, dass er mit etwas Rand ins Bild passt. Ist das Bild niedrig genug, bleibt es unten verankert wie bisher. Die Rechnung steht in einer reinen Funktion (`visibleWindow`) mit eigenen Tests.

## 2026-11-30 · „Für unterwegs“ ohne Entwicklerangaben

Der Kasten sagt nach dem Laden nur noch „Bereit für unterwegs“ und den Satz „Öffnet die App vor dem Ausflug noch einmal, dann bleibt alles auf dem Gerät.“ Version, Zahl der geprüften Dateien, belegter Speicher mit dem Ziel von 15 MB und die Antwort des Browsers auf die Bitte um dauerhaften Speicher stehen aufgeklappt unter „Details“. Bei der Prüfung fiel auf, dass der Kasten nach einem Neuladen wieder „Für unterwegs laden“ zeigte, obwohl alles im Cache lag: Die Vorschau sendet `Vary: Origin`, und der Abgleich mit dem Cache fand das Paket dann nicht. Paketverzeichnis und Paket werden jetzt ohne Rücksicht auf `Vary` im Cache gesucht. Ein Test lädt die Seite nach dem Laden neu und erwartet „Bereit für unterwegs“. Die Vorleseleiste liest den Inhalt zugeklappter Details nicht mehr. Chromium legt ihn aus, obwohl er nicht zu sehen ist, und so kamen Sätze mit Dateizahl und Speicher dazu, die sich von Gerät zu Gerät ändern und keine Aufnahme haben können. Die Sätze für die Aufnahmen sammelt der Test jetzt für beide Zustände des Kastens, ungeladen und bereit. Für „Bereit für unterwegs“, den Satz darunter und „Jetzt am Gerät: Navigation“ gibt es neue Aufnahmen mit derselben Stimme.

## 2026-11-30 · Weitergeben nennt die nächste Rolle

Unten in der Spielansicht stand „Am Gerät Navigation“ mit einem Knopf, dessen Wirkung nicht zu erkennen war. Jetzt steht dort „Jetzt am Gerät: Navigation“, und der Knopf heißt nach der Rolle, die als Nächstes dran ist, etwa „Gerät an Protokoll weitergeben“. Die Reihenfolge bleibt Navigation, Protokoll, Recherche.

## 2026-12-01 · Teamleistung aus E1 und E2, Beteiligung aus E7 und E8

Die drei Bereiche der Gruppenansicht stützten sich auf die falschen Ereignisarten: Teamleistung auf die Eingaben je Position (E7) und die Gruppenentscheidungen (E8), Beteiligung auf Beginn und Abschluss der Stationen (E1, E2), die Bearbeitungszeit (E9) und die Offline-Phasen (E10). Richtig ist Teamleistung aus E1 und E2, Problemlösung wie bisher aus E3 bis E6 und Beteiligung aus E7 und E8. Die Zuordnung steht jetzt als `INDICATOR_EVENT_TYPES` an einer Stelle, ein Einheitentest prüft je Bereich, dass er nur seine Ereignisarten nutzt und ohne sie „Dazu liegt keine Beobachtung vor.“ sagt. Die Sätze selbst sind unverändert, sie stehen nur im richtigen Bereich. E9 ist eine Angabe zum Kontext und E10 dient der technischen Nachvollziehbarkeit. Beide sind keine Beobachtung zu einem der drei Bereiche. Die Gruppenansicht und der Gruppenbericht nennen sie deshalb getrennt unter „Hinweise zum Kontext“ mit dem Satz, dass sie die Umstände der Arbeit beschreiben, und lassen den Block weg, wenn es keine solchen Ereignisse gibt. Die Schnittstelle liefert sie im eigenen Feld `context`. Das Kompetenzraster bleibt, wie es ist: Seine Beobachtung je Aufgabe nennt Versuche, Hilfen und eine gemeinsame Entscheidung (E3, E5, E8) und gehört zu keinem der drei Bereiche.

## 2026-12-01 · Tagesplan der Workshops mit sechs Stunden

`docs/co-entwicklung.md` ließ vier bis sechs Stunden offen und rechnete ohne Pausen. Jetzt gilt ein Tagesplan von sechs Stunden in der Unterrichtszeit: 30 Minuten Einstieg, 75 Minuten Spielen in drei Gruppen, 40 Minuten Bewerten, 90 Minuten gemeinsames Ändern, 45 Minuten Nachtest, 30 Minuten Abschluss und 50 Minuten Pausen. Die Spalte für vier Stunden ist entfallen. Dazu stehen die vier Workshops mit Zeitraum, Arbeitsstand und Leitfrage in einer Tabelle, vom Klick-Dummy der Karte und Papierprototypen im Mai/Juni bis zum Gesamtdurchlauf mit Dashboard, Freigabe und Onboarding-Material im November. Der Papierprototyp ist als dritter Arbeitsstand beschrieben, weil der erste Workshop ohne Geräte arbeitet.

## 2026-12-01 · Fassung 0.1.1

Die neue Zuordnung der drei Bereiche ändert, was die Gruppenansicht über eine Gruppe sagt, und die Schnittstelle liefert das neue Feld `context`. Beides ist eine Korrektur ohne Bruch für bestehende Aufrufe, deshalb steigt nur die dritte Stelle. Alle Pakete, die Abbilder in `compose.yaml` und die Fassung in der Schnittstelle stehen auf 0.1.1.

## 2026-12-01 · Hinweis auf eine neue Fassung nur neben einer aktiven

workbox-window meldet einen Service Worker als wartend, wenn er beim Anmelden schon eingerichtet und noch nicht aktiviert ist oder länger als 200 ms so bleibt. Beides kann auch beim ersten Einrichten vorkommen, etwa wenn die Seite gleich nach dem ersten Laden zu einer anderen Adresse wechselt. In einer vollen Prüfung erschien in Firefox in einem frischen Browserprofil „Eine neue Fassung der App ist bereit.“, und der feste Hinweis lag bei 1280 × 720 Pixeln über „Unsere Schätzung abgeben“. Der Klick traf den Hinweis statt der Schaltfläche. Jetzt zeigt die App den Hinweis nur, wenn die Anmeldung des Service Workers eine aktive und eine wartende Fassung hat (`updateIsWaiting`). Beim ersten Einrichten gibt es keine aktive Fassung. Der Test für eine echte neue Fassung (`e2e/update.spec.ts`) bleibt in drei Engines grün.

## 2026-12-12 · Linkfarbe im Abendthema nur für Verweise im Text

Im Abendthema färbte `[data-theme='evening'] a` auch Links im Aussehen einer Schaltfläche. Auf Hauptknöpfen wie „An der Bastei ausprobieren“ stand dann helles Gelb auf Gelb (1,14 : 1). Die Regel gilt jetzt für `a:not(.button)`, jede Schaltfläche behält ihre eigene Textfarbe, als Link und als `<button>`. Ein Test misst die gezeichneten Farben zur Laufzeit (`e2e/kontrast.spec.ts`).

## 2026-12-12 · Textkontrast zur Laufzeit gemessen

`pnpm contrast:check` prüft die Farbpaare der Tokens und sieht weder die Kaskade noch Verläufe. `e2e/kontrast.spec.ts` misst deshalb in allen vier Themen die berechnete Farbe jedes Texts gegen den gezeichneten Grund: Der Text wird kurz durchsichtig gesetzt, der Grund unter jeder Zeile als Bildschirmfoto aufgenommen, und maßgeblich ist das ungünstigste Pixel (`e2e/helpers/kontrast.ts`). Der Test setzt die Durchsichtigkeit über CSSOM am Element, weil die Richtlinie der App (`style-src 'self'`) eingefügte Stilblöcke sperrt. Er läuft in Chromium, Firefox und WebKit. Die Marke „Eure Entscheidung“ im Dilemma hat im Abendthema dunkle Schrift auf dunklem Grund gehabt und nutzt jetzt `--text`. Ortsliste und Studio legen im Abendthema den dunklen Verlauf `--sky-top` hinter die Überschrift statt des hellen `--sky-100`.

## 2026-12-12 · Einordnung im Kompetenzraster mit eigenem Speicherknopf

Die Auswahl speicherte bei jeder Änderung, auch beim Blättern mit den Pfeiltasten, und war während des Speicherns gesperrt. Der Fokus ging dabei verloren. Jetzt ändert die Auswahl nur einen Entwurf. „Einordnung speichern“ sichert ihn, ist bis zu einer Änderung und während des Speicherns mit `aria-disabled` gesperrt und behält so den Fokus. Eine Statuszeile meldet „Einordnung gespeichert.“. Speichern beim Verlassen des Felds wäre die zweite Möglichkeit gewesen. Sie speichert aber auch, wenn jemand nur mit der Tabulatortaste vorbeigeht.

## 2026-12-12 · Puzzleteile ohne Lage im Bild beschrieben

Die Beschreibungen der Puzzleteile begannen mit ihrem Platz im fertigen Bild, etwa „Unten Mitte, steinerne Bögen der Brücke“. Mit Screenreader ließ sich das Puzzle so durch Abgleich lösen, ohne das Bild wahrzunehmen. Die Beschreibungen nennen jetzt nur den Inhalt, den Platz in der Anordnung nennt weiter der Name der Schaltfläche („Platz 1, oben links: …“). `pnpm content:check` meldet Lagewörter (oben, unten, links, rechts, Mitte) und gleiche Beschreibungen in einem Puzzle. Deshalb heißen die beiden Seitenteile des Schwibbogens in einfacher Sprache „Linke Seite vom Bogen mit zwei Kerzen.“ und „Rechte Seite vom Bogen mit zwei Kerzen.“. Der starke Hinweis zum Osterei beschreibt das rote Band, wie es gezeichnet ist, ohne Punkte.

## 2026-12-12 · Inhaltspaket 1.1.1

Neue Bildbeschreibungen, der Hinweis zum Osterei und der einfache Alternativtext des Straßenschilds ändern das Inhaltspaket, es steigt auf 1.1.1. Der Musterablauf der Werkstatt nennt 1.1.1 als neuen Stand und als Stand des zweiten Versuchs, denn der Änderungsbericht sucht den Nachtest genau im geänderten Stand, und ein Test bindet den Musterablauf an das aktuelle Paket. Seine beiden Texte bleiben echte Stände: die Rückmeldung aus 1.0.0 und die seit 1.1.0 unveränderte.

## 2026-12-12 · Klassencode für Screenreader Zeichen für Zeichen

Der Klassencode stand als Absatz mit `aria-label`. An einem Absatz ist das Attribut nicht zulässig und wird nicht vorgelesen. Der große Code ist jetzt für Screenreader verborgen, daneben steht für sie derselbe Code mit Leerzeichen zwischen den Zeichen. Der Beitrittslink heißt „Beitrittsseite öffnen“, die Adresse steht als Text darüber. Die Angaben der Freigabe sind eine Gruppe mit der Legende „Angaben zur Questfreigabe“.

## 2026-12-12 · Grenze von 40 Stimmen im Dilemma

Der Motor zählt höchstens 40 Stimmen. Darüber blieb der Zähler stehen, angesagt wurde aber „Stimme gezählt“. Jetzt sagt das Dilemma an der Grenze „Alle 40 Stimmen sind vergeben. Nehmt zuerst eine Stimme zurück.“ an.

## 2026-12-12 · Gewählte Anordnung in erzwungenen Farben

In erzwungenen Farben (Kontrastdesign von Windows) entfernt der Browser Schatten, die gewählte Anordnung im Studio war kaum zu erkennen. Sie trägt dort einen doppelten Rahmen von 4 px in `Highlight`. `forced-color-adjust` bleibt unverändert.

## 2026-12-12 · Prüfbefehle unter Windows

Unter Windows taten neun Werkzeuge nichts und endeten trotzdem ohne Fehler, darunter `pnpm content:check` und die Sperre für Actions-Dateien. Sie verglichen `import.meta.url` mit `file://${process.argv[1]}`, und das trifft dort nie, unter Linux auch nicht bei Leerzeichen oder Umlauten im Pfad. `isMain` in `tools/lib/platform.ts` vergleicht jetzt Dateipfade. pnpm starten die Werkzeuge ohne Shell über `npm_execpath`, das unter pnpm 12 auf ein ausführbares Programm zeigt. `cross-spawn` wäre eine neue Abhängigkeit gewesen, und `shell: true` gibt die Argumente ungeprüft an cmd.exe. Pfade im Repository vergleichen und schreiben die Werkzeuge wie Git mit `/`, so findet `pnpm verweise:check` die Ziele, und `docs/tests.md` ist auf beiden Systemen bytegleich. Der Test zu Paketverknüpfungen legt unter Windows eine Junction an, wie pnpm selbst, denn eine symbolische Verknüpfung braucht dort Administratorrechte. Der Test, der alle Illustrationen neu zeichnet, hat eine Zeitgrenze von 30 statt 5 Sekunden, weil er im vollen Lauf unter Windows bis zu 6 Sekunden brauchte. Die Prüfungen selbst sind unverändert.

## 2026-12-12 · Liste der Drittkomponenten und Stücklisten beschreiben Linux

Für esbuild, Rollup, Lightning CSS, resvg und einige andere Pakete installiert pnpm je System eine eigene Fassung mit Binärdatei. Unter Windows meldete `pnpm licenses:check` deshalb Liste und Stücklisten als veraltet. Beide beschreiben weiter die Pakete unter Linux auf x64 mit glibc, wie in den Abbildern. `pnpm licenses:write` schreibt nur dort. Auf anderen Systemen vergleicht `pnpm licenses:check` ohne die Pakete, die im Lockfile `os`, `cpu` oder `libc` tragen, und prüft die Lizenzen aller installierten Pakete wie unter Linux. Eine Liste mit den Fassungen aller Systeme hätte Pakete genannt, die nirgends ausgeliefert werden.

## 2026-12-12 · WebKit außerhalb von Linux aus einem Container

Unter Windows scheiterten in WebKit 24 von 118 End-to-End-Tests, keiner an der Anwendung. Die WebKit-Fassung, die Playwright für Windows mitbringt, erreicht mit der Tabulatortaste keine Links. Das ist dort und unter macOS die Voreinstellung, wie in Safari ohne „Mit Tab jedes Objekt hervorheben“, und Playwright hat dafür keinen Schalter. Sie läuft ohne beschleunigtes Compositing, und der Wechsel von der Karte in einen Ort mit View Transition bringt die Seite zum Absturz. Cookies führt sie ohne SameSite. Außerhalb von Linux startet der Testlauf WebKit deshalb als Linux-Fassung im Abbild `mcr.microsoft.com/playwright` derselben Fassung wie `@playwright/test` und verbindet sich über `connectOptions` (`e2e/webkit-im-container.ts`). Tests, Server und Anwendung bleiben auf dem Rechner, über `exposeNetwork` erreicht der Browser dessen Loopback. Die Tests sind unverändert. Der Kanal `webkit-wsl` von Playwright hätte eine eigene WSL-Verteilung gebraucht und erreicht im voreingestellten NAT-Netz von WSL den Loopback von Windows nicht. Die betroffenen Tests unter Windows zu überspringen, hätte dort die Tastaturprüfung in WebKit ausgelassen. Im Container scheiterten zuerst 3 von 118 Tests, zwei davon an der Verbindung. `workshop.spec.ts` las Downloads über `download.path()`, das es bei einer entfernten Verbindung nicht gibt. Jetzt liest der Test sie über `createReadStream()`. `speech.spec.ts` schaltete das Netz ab, bevor der Service Worker die Seite steuerte. Im Container richtet er sich langsamer ein, und das Neuladen ohne Netz scheiterte. Der Test wartet jetzt darauf, wie `retention.spec.ts` schon vorher. Den dritten Fehlschlag beschreibt der nächste Eintrag.

## 2026-12-12 · Warten auf das Inhaltspaket im Cache

An vier Stellen warteten End-to-End-Tests vor dem Abschalten des Netzes mit `page.waitForFunction(async () => …)` darauf, dass das Inhaltspaket im Cache liegt. Playwright wartet dort nicht auf ein Promise, die Bedingung galt sofort als erfüllt. Ein Mitschnitt der Anfragen zeigte, dass die Prüfung „Paket im Cache“ bestand, bevor der Service Worker das Paket überhaupt anfragte. Ging das Netz zu früh aus, lud der Ort ohne Netz nicht (`retention.spec.ts`, je einmal in Chromium und in WebKit). Unter Last fehlte so auch das Studio (`studio.spec.ts`), das vor dem Neuladen ohne Netz gar nicht auf den Cache wartete. `untilPackageCached` in `e2e/helpers/offline.ts` fragt den Cache mit `expect.poll` ab, bis Verzeichnis und Paket darin liegen. Die Prüfungen danach sind unverändert. Die Anwendung legt das Paket wie beschrieben nach dem ersten Besuch ab, „Bereit für unterwegs“ meldet sie erst nach eigener Prüfung.

## 2026-12-12 · Leere Datei als Vorgabe für das Build-Secret

`pnpm test:container` und der Start aus dem README brachen unter Windows beim Bau ab. Ohne `EXTRA_CA_FILE` zeigte das Build-Secret `extra_ca` auf `/dev/null`, unter Windows `C:\DEV\null`. Docker Compose baut über Bake, und Bake liest Dateien außerhalb des Projektverzeichnisses nur mit Freigabe. Jetzt ist die Vorgabe die leere Datei `deploy/extra-ca-leer.pem`. Das Dockerfile nutzt das Secret wie bisher nur, wenn es nicht leer ist. Aus demselben Grund gehört eine eigene Zertifizierungsstelle in dieses Verzeichnis, so steht es jetzt in `.env.example` und im Betriebshandbuch. `BUILDX_BAKE_ENTITLEMENTS_FS=0` als Vorgabe hätte die Prüfung für alle Pfade abgeschaltet.

## 2026-12-12 · Test der Sicherung unter Windows

`e2e/container/sicherung.spec.ts` prüft `deploy/backup.sh` und `deploy/restore.sh` gegen den laufenden Container. Der Test startete die Skripte direkt über ihre Shebang-Zeile, das geht unter Windows nicht, und leitete die Ausgabe von `age-keygen` mit `sh -c` um. Jetzt liest der Test den öffentlichen Schlüssel über Node und startet die Skripte unter Windows mit der bash von Git for Windows, gefunden über `git --exec-path`. Ein bloßes `bash` kann dort die von WSL sein, die nicht auf diesem Rechner arbeitet. Pfade bekommen die Skripte mit `/`. Die Skripte und ihre Prüfungen sind unverändert. `age` ist für diesen Test Voraussetzung wie Docker (`CONTRIBUTING.md`).

## 2026-12-12 · Vorschau der End-to-End-Tests ohne Sperre von Vite

Vite 8 legt für `vite preview` eine Sperrdatei mit der Prozessnummer an und verweigert einen zweiten Start, solange diese Nummer lebt. Unter Windows beendet Playwright die Server am Ende des Laufs mit `taskkill`, dabei bleibt die Sperrdatei liegen. Bekommt später ein Systemprozess dieselbe Nummer, kann Vite dessen Startzeit nicht lesen, hält die Sperre für gültig und der nächste Testlauf startet die Vorschau nicht. Beide Playwright-Konfigurationen starten `vite preview` deshalb mit `--bypass-lock`. Einen zweiten Server auf dem Port verhindern weiter `--strictPort` und Playwright selbst. `tools/test/vorschau.test.ts` prüft beide Aufrufe.

## 2026-12-12 · Textkontrast in der Zustandsmatrix

Die Farbpaare der Tokens bestanden die Kontrastprüfung, trotzdem hatte Text im Abendthema bis 1,14 : 1. Die Kaskade gab Schaltflächen, die als Link gebaut sind, die Linkfarbe, die Marke „Eure Entscheidung“ hatte dunkle Schrift auf dunklem Grund, und bei großer Schrift lagen helle Verläufe hinter Überschriften. axe kann Text auf Verläufen und Bildern nicht bewerten und führt ihn nur als offen. Deshalb misst die Zustandsmatrix (`e2e/barrierefreiheit.spec.ts`) jetzt in jedem Zustand jede sichtbare Textzeile (`e2e/helpers/kontrast.ts`), und `e2e/kontrast.spec.ts` prüft die gefundenen Stellen in allen vier Themen.

Gemessen wird am Bildschirmfoto. Der Text wird über den Stil der Elemente durchsichtig, denn die Richtlinie der App sperrt eingefügte Stilblöcke. Das Foto zeigt dann den gezeichneten Grund, und das ungünstigste Pixel unter der Zeile zählt gegen die berechnete Textfarbe, mit 4,5 : 1 und 3 : 1 für große Schrift. Die erste Fassung meldete Stellen, die nicht unter 4,5 : 1 lagen. Daraus folgen die Regeln, was als sichtbar zählt. Text, den `overflow`, `clip` oder `clip-path` verbergen, zählt nicht. So fällt ein Text nur für Screenreader heraus, den die erste Fassung an seiner unbeschnittenen Stelle auf dem gelben Rahmen der Belohnung maß. Gemessen wird die Zeilenhöhe, nicht die höhere Fläche der Schrift, die bei großen Ortsnamen in den Rahmen darunter reicht. Verdeckt ein fremdes Element mit eigener Fläche die Zeile an einer von fünf Stellen, etwa die offene Leiste des Abgleichs, zählt sie in diesem Ausschnitt nicht. Für diese Prüfung wird auch Text treffbar, den die Trefferprüfung sonst übergeht, etwa die Beschriftungen der Karte, und SVG verdeckt nur, wo es zeichnet. Bei offenem modalem Dialog zählt nur der Dialog. Text in gesperrten Bedienelementen ist nach WCAG ausgenommen. Text in SVG misst der Test nicht. Es gibt ihn nur im Druckbogen der QR-Codes, in fester Schrift auf eigener weißer Fläche, mindestens 8,71 : 1. Der Test holt jede Zeile in den Ausschnitt, auch in Rollbereichen wie der Leiste der Karte, und stellt die Rollpositionen danach wieder her. Vorher wartet er, bis sich das Dokument 300 ms nicht geändert hat, weil manche Ansichten Text nachladen. Nach dem Rollen auf ein neues Bild zu warten, kostete in WebKit aus dem Container eine halbe Sekunde je Ausschnitt und änderte kein Ergebnis. Das Bildschirmfoto zeichnet ohnehin neu, deshalb entfällt das Warten.

Die Matrix läuft dazu im Abendthema mit hohem Kontrast bei 200 Prozent, also mit 408 statt 340 Zuständen je Engine, und in Firefox, dort ohne axe (Eintrag „axe-core nicht in Firefox“ vom 2026-11-27). Das ergänzt den Eintrag „Zustandsmatrix mit axe in Chromium und WebKit“ vom 2026-11-29. Hoher Kontrast bei 100 Prozent fehlt weiter: Seine Farben misst die Matrix bei 200 Prozent, seinen Aufbau bei 100 Prozent im normalen Kontrast. Eine Unterschreitung beendet den Test nicht sofort, so nennt ein Lauf alle Stellen. Die Zeitgrenzen sind für WebKit aus dem Container bemessen. Ein ganzer Lauf dauert auf dem Entwicklungsrechner in Chromium 17 Minuten, in Firefox 19 und in WebKit aus dem Container etwa 50.

## 2026-12-12 · Fokusregel zuletzt in der Kaskade

Der Fokus sollte überall ein Rahmen in Kerzengelb mit dunklem Rand sein. Die Regel `:focus-visible` stand in `base.css` und damit vor allen Komponenten. Jede Komponente mit eigenem Schatten, ob Schaltfläche, Ortsliste, Codefeld oder Puzzleteil, überschrieb mit gleicher Spezifität den Rand, denn er ist ein Schatten. Der Regler nahm ihn im Fokus mit `box-shadow: none` ausdrücklich weg, die Werkstatt-Chips setzten nur den Rahmen, und im hohen Kontrast trat die Umrandung des Abgleich-Wimpels an die Stelle des Rahmens. Übrig blieb an vielen Stationen nur das Gelb, auf hellem Grund 1,28 bis 2,95 : 1. `pnpm contrast:check` sah das nicht, weil es je Grund die bessere der beiden Farben wertete.

Die Regel steht jetzt in `apps/web/src/design/focus.css`, das `main.tsx` als letztes Stylesheet lädt. Kaskadenschichten (`@layer`) hätten verlangt, jede Datei in eine Schicht zu setzen, `!important` hätte auch die gewollten Ausnahmen überstimmt, etwa Kartenmarken, die den Fokus an ihrem Schild zeigen. Bei gleicher Spezifität gewinnt die spätere Regel, Ausnahmen mit höherer Spezifität bleiben möglich. Komponenten geben ihren Schatten in `--schatten` an, die Fokusregel legt den Rand davor. `--schatten` ist mit `@property` ohne Vererbung angemeldet, sonst trüge eine Eingabe im Fokus den Schatten ihrer Beschriftung. Wo der Rahmen weiter absteht, wächst der Rand über `--fokus-abstand` mit. Beschriftungen, die den Fokus ihrer versteckten Eingabe zeigen, zeichnen denselben Rand. An nativen Kontrollkästchen, Optionsfeldern und Auswahllisten zeichnet WebKit keinen Schatten. Dort trägt die Beschriftung den Fokus mit Rand, bei der Auswahl der Einordnung ein Rahmen um das Feld.

`pnpm contrast:check` misst das Gelb jetzt allein gegen 13 Gründe in jedem Thema und nennt, wo es unter 3 : 1 bleibt: im Tag mit und ohne hohen Kontrast auf allen, im Abend nur auf der Elbe. Dort muss der Rand 3 : 1 gegen den Grund haben, Gelb und Rand müssen sich wie bisher mit 3 : 1 voneinander abheben. Ob der Rand gezeichnet wird, sieht die Prüfung der Tokens nicht. Das misst `e2e/fokus.spec.ts`: Es geht in 43 Ansichten und Zuständen je Thema jede Station der Tabulatorfolge durch und vergleicht das Bild mit und ohne Fokus. Die stärkste Änderung muss 3 : 1 erreichen, bei Kontrollkästchen und Optionsfeldern an der ganzen Beschriftung. Gegen die Stylesheets vor der Änderung lagen in Chromium im Tag 203 von 560 Stationen darunter, im Tag mit hohem Kontrast 177. In WebKit fehlte der Rand danach noch an nativen Kontrollkästchen, Optionsfeldern und Auswahllisten, im Tag mit und ohne hohen Kontrast blieben dort 1,2 bis 1,63 : 1, bis Beschriftung und Rahmen den Rand trugen. Jetzt liegt in Chromium, Firefox und WebKit keine Station mehr darunter. Gegen Version 0.1.1 fand der Test im Abend auch den Link „Freiberg“ der Ortsliste mit 2,18 : 1: Hinter der Liste lag dort die helle Himmelsfarbe des Tags, seit dem Verlauf mit `--sky-top` ist der Grund dunkel. Das ergänzt den Eintrag „Fokusanzeige aus Ring und Rand“ vom 2026-11-27.

## 2026-12-13 · Fokus nach Aktionen und Seitenwechseln

Nach vielen Aktionen stand der Fokus auf `body`: Das bediente Element wurde während des Speicherns mit `disabled` gesperrt, es verschwand mit dem Ergebnis, oder es wich einem anderen, etwa „Vorlesen starten“ dem Knopf „Pause“. Screenreader lasen danach vom Seitenanfang, wer mit der Tastatur bedient, fing vorn wieder an.

Jede Aktion hat jetzt ein festes Ziel, die Tabelle „Fokus nach Aktionen“ in `docs/barrierefreiheit.md` nennt es. Bleibt das bediente Element stehen, behält es den Fokus. Verschwindet es, geht der Fokus an die Meldung, das Ergebnis oder das nächste Feld. Während des Speicherns sperrt `aria-disabled` statt `disabled`, `Button` löst dann nichts aus und schickt kein Formular ab. Wird ein Knopf dauerhaft unbrauchbar, etwa „Eine weg“ ohne Stimme oder ein vergebener Namensvorschlag, bleibt `disabled`. Sonst wüchse die Tabulatorfolge um Knöpfe, die nichts tun. Der Fokus geht dann an das Nachbarfeld. Die Vorleseleiste hat eine Taste für Start, Pause und Fortsetzen, die dasselbe Element bleibt und nur ihre Beschriftung wechselt.

Nach einem Wechsel der Ansicht bekommt die Hauptüberschrift den Fokus, wenn das bediente Element mit der alten Ansicht verschwunden ist (`apps/web/src/layout/viewFocus.ts`). Bleibt es stehen, etwa ein Verweis der Bereichsleiste im Lehrkräftebereich, bleibt der Fokus dort, damit man die Bereiche wie Reiter durchgehen kann. Setzt eine Ansicht den Fokus selbst, etwa auf die Meldung nach dem Löschen einer Gruppe, gilt ihre Wahl. In jedem Fall sagt eine Region, die dauerhaft im DOM steht, den neuen Titel an. Ohne Ansage blieb NVDA mit Chrome im Lehrkräftebereich nach einigen Wechseln still. Der Sprunglink setzt den Fokus auf den Hauptbereich, ein Anker allein verschob nur die Lesestelle. Dialoge merken sich als Auslöser auch ein Element, das beim Klick keinen Fokus bekam, wie in Safari. Beim Schließen geben sie den Fokus nur zurück, wenn er noch auf `body` oder im Dialog liegt. Hat die Aktion des Dialogs ihn schon an ihr Ziel gesetzt, bleibt er dort. Solange ein modaler Dialog offen ist, nimmt nichts außerhalb den Fokus an. Nach „Endgültig löschen“ schließt der Dialog deshalb zuerst, dann geht der Fokus an die Überschrift der Gruppenliste.

## 2026-12-13 · Ansagen über dauerhafte Regionen

NVDA mit Firefox und Chrome sagte die wichtigsten Rückmeldungen nicht an, etwa „Freigabe gespeichert“ und „Euer Bild ist eingereicht …“. `StatusMessage` war selbst die Region mit `role="status"` und entstand mit ihrem Text. Eine Region, die mit ihrem Inhalt entsteht, melden Browser nicht als Änderung. „Bereit für unterwegs“ und „Entscheidung gespeichert.“ standen in gar keiner Region.

Jetzt stehen eine Region mit `role="status"` und eine mit `role="alert"` dauerhaft im DOM (`apps/web/src/design/announce.tsx`), in der App und in jedem Dialog. Solange ein modaler Dialog offen ist, liest ein Screenreader nur, was in ihm steht, deshalb geht eine Meldung dann in die Region des Dialogs. `announce` leert die Region und setzt den Text 100 ms später, so wird auch dieselbe Meldung zweimal hintereinander angesagt. Meldungen aus demselben Takt kommen zusammen in die Region, nach 7 Sekunden leert sie sich wieder, damit alte Meldungen beim Lesen nicht am Ende der Seite stehen.

`StatusMessage` ist keine Region mehr und meldet ihren Text an `announce`, Probleme über `role="alert"`. Nicht angesagt wird, was mit einer Ansicht erscheint, bevor jemand etwas tut, längstens 1,5 Sekunden nach dem Wechsel: Das liest man mit der Ansicht, und der neue Titel wird schon angesagt. Steht der Fokus auf der Meldung, liest der Screenreader sie dort, eine zweite Ansage entfällt. Das gilt nur, solange die Seite den Fokus hat. Fragt der Browser etwas, wie Firefox nach dauerhaftem Speicher, wird angesagt. Die Meldung nach dem Einreichen im Studio wird immer angesagt, auch mit Fokus. „Bereit für unterwegs.“ wird angesagt, wenn das Laden fertig ist, nicht beim Öffnen eines Orts, der schon bereit ist.

Die laufende Übersicht war als Ganzes eine Region mit Modus, Uhrzeit in Sekunden, Knopf und Klassencode. NVDA mit Chrome las den Block bei jedem Abruf. Jetzt steht nur der Modus in der Region, die Uhrzeit ohne Sekunden daneben. Die Statusmeldung zum Speichern der Freigabe heißt jetzt „Freigabe gespeichert.“ statt „Gespeichert.“, damit sie auch ohne den Knopf daneben verständlich ist.

## 2026-12-13 · Rückfrage vor „Neues Gerät“ und Neubeitritt nach Ablehnung

„Neues Gerät für …“ und „Kopie jetzt löschen“ wirkten sofort. Beides lässt sich nicht zurücknehmen: Das bisherige Gerät verliert den Zugang, die Kopie ist mit allen Daten weg. Beide Knöpfe öffnen jetzt einen Dialog wie „Gruppe löschen?“. Er nennt, was mit Ereignissen geschieht, die auf den Geräten noch warten. Eine Rücknahme nach dem Muster „Rückgängig“ hätte verlangt, das alte Token eine Weile weiter gelten zu lassen, das widerspricht dem Zweck des Knopfs.

Das bisherige Gerät bekam danach eine 401. `refreshSession` überging sie, deshalb zeigte ein Gerät ohne wartende Ereignisse „Abgeglichen“, eines mit wartenden „Zugang prüfen“, und keines bot einen Weg zurück. Jetzt schreibt `SyncManager` bei einer 401 auf Sitzung, Ereignisse oder Werkstatt-Rückmeldung `access-revoked` in `meta` und fragt nicht mehr nach, bis die Gruppe neu beitritt. Das Fähnchen zeigt „Neu anmelden“, auch ohne Netz, denn auch mit Netz ginge nichts an den Server. Darin führt „Gerät neu anmelden“ zum Klassenweg. Warteschlange, Fortschritt und Rückmeldungen bleiben auf dem Gerät. Tritt es derselben Gruppe wieder bei, gehen sie mit dem neuen Token an den Server. Eine andere Gruppe löscht sie, deshalb fragt „Gruppe wechseln?“ vorher nach, und gelöscht wird erst nach einem gelungenen Beitritt. Scheitert er, bleibt der Stand der bisherigen Gruppe. Eine 401 kommt sonst nur bei einem fremden oder verfälschten Token vor, dann hilft ebenfalls nur ein neuer Beitritt.

## 2026-12-13 · Darstellung bei Zoom 200 und 400 Prozent

Bei Browserzoom 200 Prozent (640 × 360 CSS-Pixel) und bei 200 Prozent Schrift der App gingen Inhalte verloren. Der Aufbau der Spielseite richtet sich nach einer Container-Abfrage in rem: Unter 42rem gilt der schmale Aufbau, und der blendete die Beschreibung des Gewinns aus, damit die Aufgabe höher rückt. Bei großer Schrift oder großem Zoom gilt er auch auf breiten Bildschirmen. Jetzt hängt die Beschreibung an keiner Abfrage mehr und bleibt bei jeder Breite sichtbar, im schmalen Aufbau kleiner (`--text-sm`) neben dem Bild. Die Aufgabe rückt dafür um eine bis vier Zeilen nach unten. Kürzen oder Aufklappen hätte Inhalt hinter einer Bedienung versteckt. „Eure Sammelkiste“ bleibt vor dem Gewinn im schmalen Aufbau eine Beschriftung für Screenreader, das Bild der Kiste steht daneben.

Auf kleiner Karte zeigten die Schilder den Stand nur als Zeichen, der Name „Dresden“ fehlte. Jetzt steht der Stand als zweite Zeile im Schild wie auf großer Karte. Damit die Schilder bei 640 × 360 Platz haben, ist die Karte im gestapelten Aufbau mindestens 18rem statt 15rem hoch. Passen sie trotzdem nicht, zeigt die Karte wie bisher nummerierte Marken mit Legende, so bei 320 CSS-Pixeln Breite. „Dresden“ steht auf der ersten Seite seines Punkts, die kein Schild und keine Figur berührt (`placeCityLabel` in `apps/web/src/map/layout.ts`), sonst auf der mit der kleinsten Überdeckung, und liegt über den Figuren und unter den Schildern. Auf der Karte mit Nummern fehlt der Name weiter: Die Marken liegen dort so dicht, dass er eine von ihnen verdecken würde. WCAG nimmt Karten bei 1.4.10 vom Umbruch aus, und die Legende nennt jeden Ort mit Stand. Auf kleiner Karte steht oben links „Tipp: „Orte als Liste“ zeigt alle Orte mit ihrem Stand.“ Ein zweiter Knopf für die Liste hätte die Tabulatorfolge verlängert. Der Hinweis zählt wie die Lesefläche zu den Flächen, die die Schilder frei lassen müssen.

Die Tabellen im Lehrkräftebereich brechen ab 40rem statt 34rem in Zeilen mit Beschriftung um, die erste Spalte des Kompetenzrasters ist mindestens 11rem statt 14rem breit. Mit der Auswahl der Einordnung war das Raster zwischen 34rem und gut 39rem breiter als seine Fläche, bei 640 × 360 um 19 Pixel.

Die Galeriewand ist so hoch wie das Fenster, damit das Mosaik ohne Scrollen auf einen Bildschirm im Raum passt. Ohne Bilder zeigt sie nur Text, dann wächst sie mit ihm (`wall--text`), und die Seite scrollt. Passt das Mosaik nicht auf das Fenster, scrollt die Wand. Ihre Fläche wuchs dabei mit dem Mosaik, danach passte es rechnerisch wieder ohne Scrollen, und die Wand wechselte ständig zwischen beiden Aufbauten. Bei 640 × 360 blieb sie oft mit fester Höhe und abgeschnittenen Bildern stehen. Jetzt bleibt sie beim Scrollen, bis sich das Fenster oder die Zahl der Bilder ändert.

## 2026-12-13 · Sprache von Teilen im Text und beim Vorlesen

Wendungen in einer anderen Sprache stehen im Inhaltsformat als `[Dobry dźeń]{lang=hsb}`. Die Schreibweise folgt den Spannen in Pandoc. Sie bleibt in JSON lesbar und bringt kein HTML in die Inhalte. Die Entscheidung vom 2026-11-29, auf eine Markierung im Text zu verzichten, ist damit überholt: Ohne sie fehlte die Sprache in der Einführung, den Hilfen und der Auflösung von Bautzen, und Screenreader und Vorleseleiste sprachen die Wendungen deutsch aus.

Erlaubt ist die Auszeichnung nur in Texten, die die App als Fließtext zeigt. Titel, Namen, Lernziele und Alternativtexte erscheinen auch in Namen von Schaltflächen, in Attributen und im Lehrkräftebereich, dort ginge die Sprache verloren. `useText` liefert deshalb immer Text ohne Auszeichnung, `useRichText` den Text mit `<span lang>`. `content:check` meldet obersorbische Buchstaben außerhalb einer Auszeichnung. Eigennamen, die WCAG 3.1.2 ausnimmt, stehen in einer kurzen Liste, bisher nur „Bolesław“. „Budyšin“ ist ausgezeichnet, weil das Zuordnen es als obersorbisches Wort lehrt. Die frühere Aussage, Eigennamen wie Budyšin blieben ausgenommen, ist berichtigt.

Die Vorleseleiste liest eine Wendung mit einer Stimme ihrer Sprache, die auf dem Gerät arbeitet. Wie bei Deutsch nimmt sie nie eine Stimme aus dem Netz. Eine Stimme einer verwandten Sprache wie Tschechisch oder Polnisch nimmt sie auch nicht, sie spräche Obersorbisch falsch aus. Gibt es keine passende Stimme, spricht die deutsche Stimme die Wendung nicht aus. Sie sagt an ihrer Stelle „ein Wort auf Obersorbisch“, bei mehreren Wörtern „Wörter auf Obersorbisch“. Die Wendung selbst steht im Satz, den die Leiste zeigt und hervorhebt. Stilles Überspringen machte den Satz unverständlich, deutsche Aussprache brächte Kindern eine falsche bei. Sätze mit einer solchen Wendung haben keine Aufnahme, denn Aufnahmen entstehen mit einer deutschen Stimme.

Ansagen behalten die Sprache. Die Ansage nach einem Paar setzt die Begriffe mit der Sprache ihrer Spalte, und `announce` übernimmt aus einer Statusmeldung Text und Sprache ohne ihre Elemente.

Das Inhaltspaket steigt auf 1.1.2, damit Geräte mit gespeichertem Paket die Fassung mit Auszeichnung laden. Der Musterablauf der Werkstatt nennt 1.1.2, wie beim Schritt auf 1.1.1.

## 2026-12-13 · Sprunglink der Galeriewand, Überschriften und Namen

Auf der Galeriewand stehen Titel und Bedienelemente im Kopf des Hauptbereichs. Ein Sprunglink auf `main#inhalt` setzte den Fokus vor die Bedienelemente und überspränge nichts. Der Sprunglink der Wand heißt wie überall „Zum Inhalt springen“ und führt zur Fläche der Bilder dahinter (`#bilder`). `SkipLink` nimmt dafür ein Ziel an. Die Bedienelemente aus dem Hauptbereich zu lösen, hätte Titel und Schalter getrennt, die auf der Wand nebeneinander stehen.

Die experimentelle axe-Regel `p-as-heading` fand fette Absätze an vier Stellen. Der Name des Gewinns ist jetzt eine Überschrift dritter Ordnung unter „Das könnt ihr hier gewinnen“, denn die Beschreibung darunter gehört zu ihm. Er behält sein bisheriges Schriftbild. Der Titel der leeren Wand und der Wand ohne Verbindung ist eine Überschrift zweiter Ordnung, der Gruppenname jedes Bildbeitrags eine dritter Ordnung, wie die Titel anderer Karten im Lehrkräftebereich. Der Gruppenname im geöffneten Abgleich bleibt ein Absatz. Das Fähnchen steht im Kopf vor der Hauptüberschrift, eine Überschrift dort käme in der Gliederung vor ihr. Name und Lerngruppe sind eine Zeile zur Gruppe, kein eigener Abschnitt.

Jedes Puzzleteil zeichnet das ganze Bild und zeigt davon einen Ausschnitt. Verläufe und Masken bekommen deshalb IDs je Zeichnung (`usePuzzleIds`). Eine einzige Definition bräuchte ein weiteres SVG im Dokument, auf das alle Teile verweisen. Die Dateien aus `pnpm illustrations` zeichnen das Bild einmal und behalten ihre IDs.

Der Druckbogen der QR-Codes bleibt ein Bild, denn er ist eine Druckvorlage. Jeder Code darin trägt den Namen „QR-Code für“ und den Ort, auch in der heruntergeladenen Datei. Die Orte stehen auf der Seite zusätzlich als Liste mit Region und Kennung, im Druck ausgeblendet.

Die Legende der Herkunftskürzel, etwa „aus E3, E7“, stand bisher nur im Gruppenbericht. Die Gruppenansicht zeigt dieselbe Legende unter dem Kompetenzraster (`OriginLegend`). Der Titel am Kürzel bleibt für das Zeigen mit der Maus.

## 2026-12-13 · Zeichen neben der Farbe

Der Rand der Puzzleteile nutzt `--border`, die Farbe der Ränder von Bedienelementen. Gegen die Fläche des Puzzles hat sie 3,93 : 1 im Tag und 5,99 : 1 am Abend, im hohen Kontrast mehr. `--control-edge` hätte im Tag nur rund 2,5 : 1. `pnpm contrast:check` prüft das Paar, ebenso die Streifen des Bands „gut geschätzt“ gegen die Skala.

Zustände, die nur die Farbe trug, haben ein zweites Zeichen in Form oder Muster. Der gewählte Begriff im Zuordnen bekommt einen gestrichelten Innenrahmen wie das gewählte Puzzleteil. Ein Haken hätte sich mit „stimmt“ bei richtigen Paaren verwechseln lassen. Das Band „gut geschätzt“ ist gestreift, unter der Skala nennt eine Legende „Gestreift: gut geschätzt“. Die Streifen sind Kacheln aus einem einfachen Verlauf. Ein schräger `repeating-linear-gradient` kam in Firefox nur als dünne Linien mit großem Abstand heraus, dort hoben sich nicht einmal 10 Prozent des Bands mit 3 : 1 von der Skala ab. `e2e/nichttext.spec.ts` misst deshalb die gezeichneten Pixel und nicht die Angabe im Stylesheet. Die Skala bleibt für Screenreader ausgeblendet, das Ergebnis steht dort schon als Satz. In erzwungenen Farben zeichnet das Band sein Muster in den Farben des Systems. Das Ziehziel im Puzzle hat einen gestrichelten Rand in Textfarbe, der gelbe Schein kommt dazu. Die Marke des Finales trägt einen doppelten Rand neben dem gelben Ring.

## 2026-12-13 · Eine Beschreibung je Collage, Aufnahmen unter Windows

Eine Collage hat überall dieselbe Beschreibung: „Item-Collage mit“ und die Items mit ihren Namen in der gewählten Sprachfassung, in der Reihenfolge des Pakets, dazu Anordnung, Größe und Stimmung (`describeCollage`). Die öffentliche Liste der Bildbeiträge nennt die Reglerwerte nicht. Ein neues Feld dort würde Geräte mit älterer Fassung stören, denn sie prüfen die Liste streng und laden die neue Fassung erst nach Bestätigung. Die Galeriewand holt die Werte deshalb aus den Angaben zu jedem Bild (`/api/v1/contributions/<id>.json`). Ein Bild ändert sich nie, jede Angabe wird einmal geladen. Bis sie da ist, nennt die Wand die Items allein.

Unter Windows las Python die Sätze für Piper in der Codepage des Systems. Umlaute und Anführungszeichen kamen verstümmelt an, vier der Aufnahmen für diese Fassung dauerten zwei- bis viermal so lang wie ihr Text. `pnpm vorlesen:aufnehmen` übergibt die Sätze jetzt ausdrücklich als UTF-8, und `tools/test/aufnahmen.test.ts` prüft, dass keine Aufnahme länger dauert, als ihr Text braucht.

## 2026-12-13 · Vorlesen in Schaltflächen und fehlende Aufnahmen

Die Vorleseleiste liest Schaltflächen weiterhin nicht. Ausnahme ist Inhalt, der mit `data-vorlesen` als Teil der Ansicht markiert ist: Begriffe und Partner im Zuordnen und die Teile im Puzzle. Ein Teil hat keinen sichtbaren Text, die Leiste liest den Wert des Attributs, Platz und Inhalt als zwei Sätze. So gibt es für jeden Satz eine Aufnahme, gleich in welcher Lage das Teil liegt. Hervorgehoben wird dann das ganze Teil. Der gelesene Satz steht umgekehrt, Schrift in der Farbe der Fläche auf Textfarbe. Eine helle Tönung erreicht gegen eine helle Seite keine 3 : 1, ohne dass der Text darauf unter 4,5 : 1 fällt. Die Umkehrung hat in jedem Thema das Verhältnis von Text zu Fläche.

Ohne Stimme auf dem Gerät nennt die Leiste, für wie viele Sätze einer Ansicht es eine Aufnahme gibt, sobald ein Satz fehlt. Der Hinweis bleibt bis zum Wechsel der Ansicht stehen.

## 2026-12-13 · Pause der Vorleseleiste

Chrome und Edge beenden unter Windows den laufenden Satz nach `speechSynthesis.pause()` oft trotzdem. In einer Probe mit der Stimme Hedda geschah das in 12 von 24 Fällen. Die Leiste las dann den nächsten Satz und zeigte wieder „Pause“. Jetzt merkt sie sich in der Pause, wo es weitergeht, und liest erst nach „Fortsetzen“ weiter. „Weiter“ und „Stopp“ beenden die Pause. Die Teststimme in `e2e/vorlesen-leiste.spec.ts` beendet jeden Satz auch in der Pause, so wie diese Browser.

## 2026-12-14 · Aussagen der Doku belegen oder berichtigen

Die Selbstprüfung im Dezember fand 37 Aussagen in Doku, README und Erklärung widerlegt und 12 nur teilweise bestätigt. Wo eine Behebung eine Aussage wahr gemacht hat, nennt die Doku jetzt den Test dazu. Wo sie zu viel versprach, sagt sie, was gilt. Meldungen wie der Stand nach einem Fehlversuch gibt es nur in einer Fassung. Der Ablauf beim Itemgewinn dauert zusammen etwa 900 ms, jede einzelne Bewegung höchstens 600 ms. Gewinnflug, Karte, Galeriewand und Ladeanzeige folgen dem Tempo nicht. Die Galeriewand hat keine Kopfleiste, und keine Ansicht hat einen Fuß. Am Verhalten ändert das nichts, denn keine dieser Angaben ist ein Mangel nach WCAG.

Wo die Doku eine Prüfung nur behauptete, gibt es jetzt einen Test: kein Ton vor dem Start, das Tempo für Stimme, Aufnahmen und Bewegung, der Fokus an der verschobenen Karte, „liegt richtig“ am Puzzleteil und der Hinweis ohne Aufnahme im Lehrkräftebereich. Diese Tests bestanden schon vorher, sie belegen Verhalten, das stimmte. Anders `aria-invalid`: Die Felder für den Namen einer Gruppe trugen es nicht, das ist behoben.

`pnpm verweise:check` prüft jetzt auch genannte Testdateien und Testnamen. So fällt auf, wenn die Doku einen Test nennt, den es nicht gibt.

## 2026-12-14 · Zweite Durchsicht der Aussagen

Eine zweite Durchsicht aller Aussagen in Doku, README und Erklärung gegen Code und Tests fand Stellen, an denen die App nicht hielt, was dort stand, und Nachweise, die weniger prüften als genannt. Die Mängel sind behoben und in `docs/barrierefreiheit.md` beschrieben, die Nachweise ergänzt. Wo eine Aussage zu viel versprach und das Verhalten richtig ist, sagt die Doku jetzt, was gilt: Gruppennamen legt die Lehrkraft an, das Kamerabild ist live und stumm, die Aufnahmen sprechen auch die Namen der Puzzleteile, und die Karte mit Nummern zeigt „Dresden“ weiter nicht (Eintrag vom 2026-12-13). Wartende Ereignisse löscht ohne Rückfrage nur ein Zugang, den der Server gelöscht hat oder der abgelaufen ist. Dort gibt es nichts mehr abzugleichen, eine Rückfrage ließe keine Wahl.

`/illustrationen` ist jetzt aus „Über diese Demo“ verlinkt und trägt wie die übrigen Infoseiten „Weitere Seiten“. Das ergänzt den Eintrag vom 2026-11-28: Eine öffentliche Seite, die nur über ihre Adresse erreichbar ist, verfehlt 2.4.5.

Auf schmalen Geräten stand die Liste der Orte vor der Lesefläche, nach vorn gezogen mit `order`, der Fokus lief dort von unten nach oben. Jetzt folgt die Liste der Lesefläche auch im DOM. Der Gewinn bleibt auf schmalen Geräten als Leiste über der Aufgabe, und seine Aktion, etwa „Meinen Sandstein im Bild ansehen“ auf dem Schnellweg, kommt in der Tabulatorfolge nach dem Ergebnis. Unter der Aufgabe lag der Link nach dem Gewinn auf dem Telefon außerhalb des sichtbaren Bereichs, und der Schnellweg verlangt ihn dort. Vor der Aufgabe im DOM erreichte ihn die Tabulatortaste vom Ergebnis aus nicht mehr, denn dorthin geht der Fokus nach dem Gewinn. Ergebnis, Gewinn, Aktion ist eine Folge, die Sinn und Bedienung erhält, wie es 2.4.3 verlangt, auch wenn sie von der sichtbaren abweicht.

Fehler an Feldern und die Verbindungsmeldungen der Galeriewand trugen `role="alert"` oder `role="status"` an einem Element, das mit seinem Text entsteht. NVDA sagt so etwas nicht an. `AnnouncedText` zeigt den Text jetzt ohne eigene Region und meldet ihn wie `StatusMessage` an die stehende Region. `apps/web/test/regionen.test.ts` lässt nur Regionen zu, die vor ihrer Meldung stehen. Die angehaltene Galeriewand fragte bei einer neuen Verbindung doch nach, weil TanStack Query dann von sich aus neu abruft. `refetchOnReconnect` folgt jetzt dem Anhalten.

Nach „Rückmeldung senden“ geht der Fokus an den Dank, nach „Überspringen“ an die Überschrift des Ergebnisses, nach dem Bestätigen eines Orts an „Station erreicht“, nach „Kamera ausschalten“ an „Kamera einschalten und QR-Code lesen“ und nach „Jetzt abschließen“ an „Quest abgeschlossen“. „Für unterwegs laden“ verschwindet während des Ladens nicht mehr, sondern ist mit `aria-disabled` gesperrt und behält den Fokus. Ist das Laden fertig und der Fokus verloren, geht er an die Überschrift „Für unterwegs“.

Die Kontrastprüfung löst `var()` und `color-mix()` auf, ein Paar kann nur für Tag oder Abend gelten. Ein Test sucht in den Stylesheets jede Regel mit eigener Text- und Grundfarbe und scheitert, wenn ihr Paar in `tools/contrast/pairs.ts` fehlt. Er fand vier solche Regeln, alle mit mindestens 4,5 : 1. Die Liste der ausgelassenen Tests in `docs/tests.md` liest den Grund jetzt auch aus Vorlagen in Backticks. Die Zustandsmatrix öffnet den Hinweis auch im Dilemma.

## 2026-12-14 · Screenreader und Kontrastdesign in der Selbstprüfung

Die Selbstprüfung im Dezember hat NVDA unter Windows mit Firefox und Chrome gehört und das echte Kontrastdesign „Kontrast Weiß“ in Edge eingeschaltet. `docs/barrierefreiheit.md` führt beides als Prüfstand „Screenreader und Kontrastdesign“ und nennt die Prüfung Selbstprüfung. VoiceOver, TalkBack und Geräte bleiben offen. Die Erklärung in der App nennt jetzt den Stand der Vereinbarkeit nach dieser Selbstprüfung: Die Demo erfüllt alle Erfolgskriterien der WCAG 2.1 auf Stufe A und AA, die auf sie zutreffen, sieben treffen nicht zu. Sie sagt weiter, dass eine Prüfung durch eine unabhängige Stelle aussteht. Die Erklärung und `docs/erprobung.md` haben denselben Stand.

Zwei Tests mit `page.route` auf `/api` laufen jetzt ohne Service Worker wie die übrigen dieser Art. WebKit leitet Anfragen einer Seite unter einem Service Worker an `page.route` vorbei, auch wenn er sie nicht beantwortet. Steuerte der Worker die Seite schon, ging das Bild im Test wirklich ein. Was die Tests prüfen, hängt nicht am Worker.

## 2026-12-14 · Fehlerwege ohne Inhalte der Anfrage

drizzle hängt an die Meldung einer gescheiterten Abfrage das SQL und die Parameter („Failed query: … params: …“), darunter Gruppennamen, Klassencodes und Kennungen. Die API schrieb diese Meldung bei Status ab 500 ins Protokoll, die Löschregel und der Demo-Dienst ebenso. Jetzt verwirft der Serialisierer für `err` Meldung und Ursache jedes Fehlers und schreibt nur Art, Fehlercode und Status, bei Anfragen dazu das Routenmuster. Der Fehlercode ist der SQLSTATE aus `cause.code`, etwa `23505` oder `57P01`, sonst der Code des Fehlers selbst, und besteht nur aus Buchstaben, Ziffern, Punkt, Unterstrich und Bindestrich. Löschregel und Demo-Dienst schreiben eine feste Meldung mit Fehlercode. Für die Fehlersuche reichen Code und Route, um den Fehler nachzustellen. Der Test der Löschregel erwartete bisher die Meldung des Fehlers im Protokoll. Er erwartet jetzt die feste Meldung mit Code und prüft zusätzlich, dass weder die Meldung noch eine Kennung darin steht.

pg meldet Fehler ruhender Verbindungen, etwa beim Neustart der Datenbank, als Ereignis `error` am Pool. Ohne Empfänger beendete das die API und den Demo-Dienst, und Node schrieb das Fehlerobjekt mit den Verbindungsangaben als Text ins Protokoll. Jetzt schreibt der Pool eine JSON-Zeile „Datenbankverbindung unterbrochen“ mit dem Fehlercode, die nächste Anfrage baut eine neue Verbindung auf. Der Demo-Dienst läuft wie die API dauerhaft im Container und schreibt deshalb ebenfalls JSON-Zeilen über denselben Logger. Die Befehle, die einmal laufen und dann enden, etwa `demo:reset`, geben ihr Ergebnis weiter als Text für den Menschen am Terminal aus.

## 2026-12-14 · Import des Übergabepakets: Pfade, Reihenfolge und Prüfsumme

Der Import schrieb jede Datei unter `inhalte/` mit `join` ins Ziel. Ein Pfad mit `..` schrieb damit außerhalb des Ziels, und die Inhalte lagen schon im Ziel, bevor die Bildbeiträge geprüft waren. Jetzt bricht der Import bei einem absoluten Pfad, einem Laufwerk, einem Backslash, `.` oder `..` und Steuerzeichen ab. Unter `inhalte/` sind nur die Verzeichnisse aus `manifest.inhalte[].verzeichnis` zulässig, genau eine Ebene tief, und die Quellenliste `inhalte/quellen.md`. Erst wenn alles geprüft und jeder Beitrag gerendert ist, gehen die Inhalte in ein temporäres Verzeichnis neben dem Ziel. Jeder Zielpfad entsteht dort mit `resolve` und muss darin liegen. Nach den Beiträgen ersetzt eine Umbenennung jedes Inhaltspaket im Ziel als Ganzes. Neben dem Ziel liegt das temporäre Verzeichnis auf demselben Dateisystem, die Umbenennung ist deshalb kein Kopieren. Ein Inhaltspaket als Ganzes zu ersetzen verhindert, dass Dateien einer älteren Fassung liegen bleiben.

Die Prüfsummen in `SHA256SUMS` schützen vor Beschädigung, nicht vor Veränderung: Wer das Paket ändert, rechnet sie neu. Der Export nennt deshalb die Prüfsumme von `SHA256SUMS`. Sie geht auf einem getrennten Weg an den Empfänger, etwa am Telefon. `import:uebergabe --pruefsumme` vergleicht sie, ohne die Angabe nennt der Import sie zum Vergleich von Hand. Eine Signatur des Pakets steht noch aus.

## 2026-12-14 · Fassung 0.1.2

Die Fassung behebt Mängel der Barrierefreiheit, des Protokolls und des Imports, ohne Bruch für bestehende Aufrufe. Neu sind nur die Prüfsumme in der Ausgabe von Export und Import und die Angabe `--pruefsumme`. Deshalb steigt nur die dritte Stelle. Alle Pakete, die Abbilder in `compose.yaml` und die Fassung in der Schnittstelle stehen auf 0.1.2. Der Stand in `docs/betriebshandbuch.md` und `docs/sicherheit.md` nennt 0.1.2, weil beide für diese Fassung geändert sind. `docs/leistung.md` und `docs/abhaengigkeiten.md` behalten den Stand ihrer Messung und Liste.
