# Inhalte einspielen

Inhalte liegen als Inhaltspakete im Verzeichnis `content/`. Ein Paket ist eine Quest mit ihren Orten, Stationen, Minigames, Items, Sachaussagen und Quellen. Das Format ist als JSON-Schema in `docs/inhaltsformat.schema.json` beschrieben und als zod-Schema in `packages/shared/src/content/schema.ts` festgelegt.

## Aufbau eines Pakets

```
content/<paket>/
  quest.json      Titel, Leitfrage, Version, Reihenfolge der Orte, Zeitbudgets
  items.json      alle Items mit Name, Beschreibung und Bild
  facts.json      Sachaussagen und Quellen
  places/<ort>.json   je Ort Stationen und Minigames
```

Jeder Text hat zwei Fassungen: `standard` und `plain` (einfache Sprache). Jedes Bild hat einen Alternativtext in beiden Fassungen. Jeder Ort hat Koordinaten, einen Umkreis in Metern, eine QR-Kennung und eine Beschreibung der Klassenzimmer-Variante.

## Wendungen in einer anderen Sprache

Eine Wendung in einer anderen Sprache mitten in einem deutschen Satz steht als `[Wendung]{lang=Sprachkennung}` im Text, mit einer Sprachkennung nach BCP 47, etwa `„[Dobry dźeń]{lang=hsb}“ heißt Guten Tag.` Die App zeigt sie als `<span lang="hsb">`, Screenreader und die Vorleseleiste wechseln dafür die Sprache. Anführungszeichen und Satzzeichen stehen außerhalb der Klammern.

- Erlaubt ist die Auszeichnung in Einführungen von Ort und Station, in der Klassenzimmer-Variante, in Aufgabe, Rückmeldungen, Erklärung und Hilfen eines Minigames, in Ausgangslage, Folgen, Begegnung und Sichtweisen eines Dilemmas und in der Beschreibung eines Items. Titel, Namen, Lernziele, Einheiten, Alternativtexte und Begriffe beim Zuordnen erscheinen auch in Namen von Schaltflächen, in Attributen oder im Lehrkräftebereich. Dort ginge die Sprache verloren, deshalb meldet `pnpm content:check` eine Auszeichnung darin.
- Beim Zuordnen gilt eine Sprache für eine ganze Spalte: `leftLanguage` und `rightLanguage`.
- Buchstaben des obersorbischen Alphabets, die im Deutschen nicht vorkommen (č, ć, ě, ł, ń, ó, ř, š, ž, ź), meldet die Prüfung außerhalb einer Auszeichnung. Ausgenommen sind Eigennamen, die WCAG 3.1.2 ausnimmt und die in `NAMES_WITHOUT_MARKUP` in `packages/shared/src/content/language.ts` stehen, bisher nur „Bolesław“. Ein Name, den ein Spiel als Wort der anderen Sprache lehrt, wie „Budyšin“, wird ausgezeichnet.

Es gibt fünf Formate für Minigames: `estimate` (Schätzfrage), `puzzle`, `dilemma` (Dilemma-Entscheidung), `timeline` (Zeitstrahl) und `matching` (Zuordnen). Ein Ort der Art `place` enthält jedes Format genau einmal. Ein Ort der Art `final` ist die finale Quest. Erst ihr Abschluss gibt das gemeinsame Bild frei.

Jedes Minigame nennt das Item, das es bringt (`itemId`), sein Lernziel mit Stufe (`insight` Einblick gewinnen, `knowledge` Kennen, `application` Anwenden, `judgement` Beurteilen und sich positionieren, `creation` Gestalten), drei gestufte Hilfen und die Sachaussagen, auf denen es beruht (`factIds`).

## Sachaussagen und Quellen

Jede Sachaussage steht in `facts.json` mit mindestens zwei verschiedenen Quellen. Eine Sage trägt `"kind": "legend"` und muss in Aufgabe und Erklärung ausdrücklich als Sage erscheinen. Aus `facts.json` entsteht die Übersicht `content/quellen.md`.

## Prüfen und einspielen

1. Paket unter `content/<paket>/` ablegen oder ändern. Bei jeder inhaltlichen Änderung die Version in `quest.json` erhöhen.
2. `pnpm content:check` ausführen. Die Prüfung meldet jeden Befund mit Pfad:
   - Schema und Pflichtfelder
   - beide Sprachfassungen und alle Alternativtexte
   - Beschreibungen der Puzzleteile ohne Lage im Bild (oben, unten, links, rechts, Mitte) und je Teil verschieden
   - alle fünf Formate je Ort, je genau einmal
   - Verweise auf Items, Sachaussagen, Quellen und Bildstellen
   - zwei Quellen je Sachaussage, Kennzeichnung von Sagen
   - Zeitbudgets, deren Ablauf die angegebene Dauer ergibt
   - Sprachregeln: kein Semikolon, kein Gedankenstrich
   - Sprachauszeichnung: vollständig, nur in den erlaubten Texten, keine obersorbischen Buchstaben außerhalb
3. Ist die Prüfung grün, `pnpm content:check --write` ausführen. Das schreibt `content/quellen.md` und `docs/inhaltsformat.schema.json` neu.
4. `pnpm build` baut die Oberfläche mit den neuen Inhalten. Bildbeiträge speichern die Version des Pakets, mit der sie entstanden sind.

`pnpm content:check` ist Teil von `pnpm check:schnell` und `pnpm check`. Ein Paket mit Befunden lässt beide Prüfläufe scheitern.

## Weitere Orte

Was ein Paket beschreibt, trägt die App ohne Änderung am Code: Karte, Liste der Orte, Ortsseite unter `/ort/<ort>`, alle fünf Formate, Items, Sammelkiste, Laden für unterwegs und die Ereignisse. Das belegen zwei Tests mit einem technischen Paket aus 15 Orten und 75 Aufgaben an den Lagen echter sächsischer Städte:

- `apps/web/test/skalierung.test.ts`: Das Paket wird gebaut, für unterwegs geladen und geprüft, jede Aufgabe ist mit Item und Platz auffindbar und läuft mit dem Motor bis zur Lösung.
- `e2e/skalierung-karte.spec.ts`: Das Paket ersetzt im Browser das Paket der Instanz. Auf dem Telefon mit 360 px, auf dem iPad quer und hoch und mit 200 Prozent Schrift überdeckt keine Marke eine andere, ein Schild oder die Lesefläche, jede Trefferfläche ist mindestens 48 × 48 px groß. Jeder der 15 Orte öffnet sich über die Karte, ebenso über die Liste, in Chromium, Firefox und WebKit.

### Wie die Karte die Orte zeigt

Für die vier Orte der Beispielquest ist die Karte von Hand gestaltet, mit Wahrzeichen und festgelegter Lage der Schilder (`MAP_PLACES` in `apps/web/src/views/map/MapView.tsx`). Die Schilder sind so breit wie ihr Text und liegen über den Wahrzeichen. Nach dem Zeichnen misst die Karte nach, ob jedes Schild frei steht. Ist das nicht so, etwa auf dem Telefon mit 200 Prozent Schrift, oder hat ein Paket einen Ort ohne solche Angaben, zeigt die Karte alle Orte des Pakets als nummerierte Papiermarken:

- Die Lage kommt aus `coordinates` des Orts, mit derselben Projektion wie die Karte (`apps/web/src/map/project.ts`).
- Liegen Orte enger, als die Marken breit sind, schieben sie sich auseinander, ein Faden führt dann von der Marke zum Ort (`apps/web/src/map/layout.ts`). Die Lesefläche bleibt frei.
- Ein Namensschild erscheint, wo Platz ist. Auf dem Telefon und mit großer Schrift trägt die Karte nur Nummern.
- Unter der Karte nennt eine Legende jeden Ort mit Nummer, Namen und Zustand. Die Liste der Orte („Orte als Liste“) bleibt die gleichwertige Ansicht für Tastatur und Screenreader.
- Ist die Fläche für alle Marken zu klein, zeigt die Karte keine Marken, sondern verweist auf die Legende.

Leitfrage und Einleitung der Startseite kommen dann aus dem Paket. Fehlt die Bastei, ist „Mit Klassencode beitreten“ die Hauptaktion, weil der Schnellweg an die Bastei gebunden ist.

### Was ein Ort sonst noch braucht

- Die Oberfläche zeigt das Paket mit der Kennung `was-ist-saechsisch` (`DEFAULT_QUEST_ID` in `apps/web/src/content/packages.ts`). Eine eigene Quest übernimmt diese Kennung oder ändert die Konstante.
- Szene und Bilder der Items stehen in `apps/web/public/illustrationen/manifest.json`. `pnpm content:check` meldet jede Bildstelle, die dort fehlt.
- Wer für einen Ort ein gestaltetes Wahrzeichen auf der Karte will: Lage in `PLACES` in `tools/map/prepare.ts` eintragen, `pnpm exec tsx tools/map/prepare.ts` ausführen, Wahrzeichen in `apps/web/src/graphics/Landmarks.tsx` zeichnen und den Ort mit Punkt, Wahrzeichen und Schild in `MAP_PLACES` eintragen. Die gestaltete Karte gilt nur, wenn jeder Ort des Pakets dort steht.
