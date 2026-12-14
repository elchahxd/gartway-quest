# Übergabepaket

Das Übergabepaket enthält alles, was eine andere Stelle braucht, um Gartway Quest ohne die bisherige Betreiberin weiterzuführen: die Inhalte, die eigenen Grafiken, die öffentliche Konfiguration und die freigegebenen Bildbeiträge, jeweils mit Prüfsumme. Es ist ein ZIP-Archiv mit offenen Formaten (JSON, CSV, Markdown, SVG, PNG). Die Software selbst liegt im Repository unter der EUPL-1.2.

## Erzeugen

Im laufenden Container:

```bash
docker compose exec -T api node apps/api/dist/cli.js export:uebergabe - > uebergabe.zip
```

Im Quellstand mit Zugriff auf die Datenbank (`DATABASE_URL`):

```bash
pnpm cli export:uebergabe uebergabe.zip
```

Die Meldung nennt die Zahl der Dateien, Inhaltspakete und Bildbeiträge und die Prüfsumme von `SHA256SUMS`. Diese Prüfsumme geht getrennt vom Paket an den Empfänger, etwa am Telefon oder per Brief, nicht mit derselben Nachricht oder auf demselben Datenträger. Die Prüfsummen im Paket schützen nur vor Beschädigung, nicht vor Veränderung: Wer das Paket ändert, kann sie neu berechnen. Erst der Vergleich mit dem getrennt übermittelten Wert zeigt, dass `SHA256SUMS` und damit jede Datei unverändert ist. Eine Signatur des Pakets gibt es noch nicht. Mit einem Dateipfad legt der Befehl die Datei nur für den Eigentümer lesbar an. Bei der Ausgabe mit `-` und Umleitung legt die Shell die Datei an, dann vorher `umask 077` setzen oder danach `chmod 600 uebergabe.zip`.

## Aufbau

```
LIESMICH.md                     Kurzbeschreibung für die Empfängerin
manifest.json                   Inhaltsverzeichnis mit Größe und SHA-256 jeder Datei
SHA256SUMS                      dieselben Prüfsummen, prüfbar mit sha256sum -c SHA256SUMS
konfiguration.json              öffentliche Einstellungen der Instanz
LIZENZEN.md                     Lizenz jedes Teils
inhalte/<paket>/                Inhaltspakete im Quellformat (quest.json, items.json, facts.json, places/*.json)
inhalte/quellen.md              Quellen aller Sachaussagen
grafik/illustrationen/          Szenen, Gruppenfiguren, Puzzles, Collage-Hintergründe, Items
grafik/items/stand-<n>/         Item-Grafiken je Grafikstand, wie der Renderer sie verwendet
grafik/icon.svg                 Zeichen der App
grafik/karte/sachsen.svg        Sachsen-Karte
beitraege/<id>.png              freigegebener Bildbeitrag, 2.048 × 2.048 Pixel
beitraege/<id>.json             Metadaten des Beitrags, wie GET /api/v1/contributions/{id}.json
beitraege/beitraege.csv         Übersicht aller Beiträge
```

## Formate

### manifest.json

| Feld                      | Inhalt                                                                                              |
| ------------------------- | --------------------------------------------------------------------------------------------------- |
| `format`, `formatVersion` | immer `gartway-quest-uebergabe` und `1`                                                             |
| `erstelltAm`              | Zeitpunkt der Erzeugung (ISO 8601, UTC)                                                             |
| `anwendung`               | Name, Version, jüngste Migration (`datenbankstand`), bekannte Grafikstände, Rendererstand           |
| `inhalte`                 | je Inhaltspaket Quest-Kennung, Version und Verzeichnis im Paket                                     |
| `beitraege`               | je Beitrag Kennung, Quest, Zeitpunkt der Freigabe, Löschdatum (`loeschenAm`), Pfade zu PNG und JSON |
| `nichtEnthalten`          | ausdrücklich nicht enthaltene Daten, wie unten                                                      |
| `dateien`                 | jede Datei außer `manifest.json`, `LIESMICH.md` und `SHA256SUMS` mit Pfad, Größe und SHA-256        |

`SHA256SUMS` nennt jede Datei des Pakets außer sich selbst, auch `manifest.json` und `LIESMICH.md`, im Format von `sha256sum`.

### konfiguration.json

Die Einstellungen ohne Geheimnis, wie die Instanz sie beim Export verwendet: `SCHOOL_YEAR_END`, `VISITOR_COPIES_PER_HOUR`, `VISITOR_COPIES_MAX` und `LOG_LEVEL`. Sie gelten nur über Umgebungsvariablen (`.env`, siehe Betriebshandbuch). Ob die Quelle eine Demo war (`DEMO_LOGIN`), steht nicht darin: Die Demo-Anmeldung folgt dem Profil der Instanz und soll bei einer Übernahme nicht mitwandern. Der Import vergleicht sie mit der neuen Instanz und meldet Abweichungen, ändert aber nichts.

### Inhalte und Grafiken

Die Inhaltspakete liegen unverändert im Quellformat aus `content/`. Das Format beschreibt `docs/inhalte-einspielen.md`, das JSON-Schema steht in `docs/inhaltsformat.schema.json`. Die SVG-Dateien sind die Dateien aus dem Quellstand. Unter `grafik/items/stand-<n>/` steht jede Item-Grafik in jedem Grafikstand, den ein Beitrag verwenden kann, als eigenständige SVG mit `viewBox="0 0 200 200"`.

### Bildbeiträge

Jeder freigegebene Beitrag liegt als PNG und als JSON vor. Das JSON hat denselben Inhalt wie in der offenen Schnittstelle, ist aber zum Lesen eingerückt, die Schnittstelle liefert es ohne Zeilenumbrüche: Kennung, Zeitpunkt, Art der Erzeugung `item-collage`, Quest, Items, Reglerwerte, Versionen von Inhalt, Grafik und Renderer, Maße und Lizenz. Es enthält keine Gruppenbezeichnung. Aus dem JSON entsteht das PNG in jeder Instanz mit denselben Grafik- und Rendererständen Byte für Byte gleich.

`beitraege.csv` folgt RFC 4180 (Komma, doppelte Anführungszeichen, CRLF, UTF-8) mit den Spalten `id`, `quest`, `inhaltsversion`, `grafikstand`, `rendererstand`, `entstanden`, `freigegeben`, `loeschen_am`, `items` (durch Leerzeichen getrennt) und `png_sha256`.

Im Paket stehen nur Beiträge von Schulen. Besucherkopien der Demo verschwinden nach 24 Stunden und gehören den Besuchern, die Beispielklasse entsteht in jeder Instanz neu aus dem Code.

## Nicht enthalten

- Gruppen, ihre Namen und Figuren
- Ereignisse und Beobachtungen
- Einordnungen und Gruppenberichte
- Lehrkräfte und ihre Pseudonyme
- Sitzungen, Zugangs-Token und Klassencodes
- Werkstatt-Rückmeldungen und Entscheidungen
- Besucherkopien und die Beispielklasse der Demo
- Geheimnisse wie Passwörter, Schlüssel und die Adresse der Datenbank

Der Köder-Test (`e2e/container/koeder.spec.ts`) durchsucht jedes Paket nach Gruppenname und Lehrkraftpseudonym, `apps/api/test/handover.test.ts` zusätzlich nach Klassencode, Token-Hash, Kennungen der Ereignisse und Zugangsdaten der Datenbank.

## Löschfristen

Jeder Beitrag trägt in `manifest.json` sein Löschdatum nach den Löschregeln der abgebenden Instanz (`loeschenAm`). Die neue Instanz löscht ihn genau an diesem Tag, wie die abgebende es getan hätte. Beiträge, deren Löschdatum beim Import schon vorbei ist, werden nicht eingespielt. Das Paket selbst ist für die Übergabe gedacht und nach dem Import zu löschen.

## Einspielen

In eine laufende Instanz, die mit dem Aufruf aus dem Betriebshandbuch gestartet ist:

```bash
docker compose exec -T api node apps/api/dist/cli.js import:uebergabe - < uebergabe.zip
```

Im Quellstand: `pnpm cli import:uebergabe uebergabe.zip`. Mit `--pruefsumme <sha256>` vergleicht der Import die Prüfsumme von `SHA256SUMS` mit dem getrennt übermittelten Wert und bricht bei einer Abweichung ab, ohne etwas zu schreiben:

```bash
docker compose exec -T api node apps/api/dist/cli.js import:uebergabe - --pruefsumme <sha256> < uebergabe.zip
```

Ohne die Option nennt er die Prüfsumme, dann vergleicht ihr sie selbst.

Der Import geht so vor:

1. Er prüft jede Datei gegen `SHA256SUMS` und `manifest.json`, mit `--pruefsumme` auch `SHA256SUMS` selbst. Fehlt eine Datei, ist eine zu viel oder stimmt eine Prüfsumme nicht, bricht er ab, ohne etwas zu schreiben.
2. Er prüft jeden Pfad im Paket. Zulässig sind nur relative Pfade mit `/` ohne `.` und `..`, ohne Backslash, Laufwerk und Steuerzeichen. Unter `inhalte/` liegen nur die Verzeichnisse aus `manifest.inhalte[].verzeichnis`, je eine Ebene tief, und `inhalte/quellen.md`. Sonst bricht er ab, ohne etwas zu schreiben.
3. Er vergleicht jedes Inhaltspaket mit dem Inhaltsverzeichnis der Instanz und meldet „gleich“, „weicht ab“ oder „fehlt“.
4. Er erzeugt jedes PNG aus dem JSON neu und vergleicht es Byte für Byte mit dem PNG im Paket. Kennt die Instanz einen Grafik- oder Rendererstand nicht oder weicht ein Byte ab, bricht er ab, ohne etwas zu schreiben.
5. Erst jetzt schreibt er. Mit `--inhalte <verzeichnis>` legt er die Inhalte zuerst in ein temporäres Verzeichnis neben dem Ziel, etwa `content/` eines Quellstands. Jeder Zielpfad entsteht mit `path.resolve` und muss im Ziel liegen. Nach den Beiträgen ersetzt er jedes Inhaltspaket im Ziel als Ganzes durch Umbenennen, ebenso `quellen.md`. Danach `pnpm content:check` und die Abbilder neu bauen (Betriebshandbuch, Inhalte einspielen). Die Oberfläche enthält die Inhalte aus dem Bau.
6. Er legt die Beiträge mit ihren Kennungen in einem eigenen Mandanten ohne Lehrkraft an, je Löschdatum eine Lerngruppe „Übernommene Bildbeiträge“ mit einer Gruppe „Übergabe“ ohne Gerät. Der Zugang dieser Gruppe ist schon abgelaufen, niemand kann ihr beitreten oder für sie senden. Die Lerngruppe endet zwölf Wochen vor dem Löschdatum, die Löschregel löscht sie damit genau an diesem Tag. Die Freigabe behält ihren Zeitpunkt. Die Beiträge erscheinen auf der Galeriewand und in der offenen Schnittstelle.
7. Er vergleicht `konfiguration.json` mit den Einstellungen der Instanz und nennt Abweichungen, sonst meldet er „Einstellungen: keine Abweichung zum Paket.“

Ein zweiter Import desselben Pakets legt nichts doppelt an. Die Meldungen erscheinen auf der Fehlerausgabe, etwa:

```
Übergabepaket geprüft, alle Prüfsummen stimmen.
Prüfsumme von SHA256SUMS: <sha256>, gleich wie die getrennt übermittelte.
Inhalt was-ist-saechsisch 1.1.2: gleich wie in dieser Instanz.
Bildbeiträge: 1 eingespielt, 0 schon vorhanden, 0 wegen abgelaufener Löschfrist ausgelassen. Jedes Bild entsteht hier bytegleich (1 von 1).
Einstellungen: keine Abweichung zum Paket.
```

Danach lässt sich jeder Beitrag über die offene Schnittstelle abrufen und mit dem Paket vergleichen. Die Befehle dafür stehen im Betriebshandbuch, Abschnitt Übergabepaket.

## Prüfung

- `apps/api/test/handover.test.ts`: Export aus einer Instanz mit Schule, Beispielklasse und Besucherkopie, nur der freigegebene Schulbeitrag im Paket, Inhalte und SVG unverändert, PNG gleich der Auslieferung der Schnittstelle, Prüfsummen, keine personenbezogenen Daten. Import in eine leere Datenbank mit bytegleicher Auslieferung, Wiederholung ohne Doppelung, kein Beitritt zur übernommenen Gruppe, Löschung genau zum Löschdatum auch für Beiträge einer noch laufenden Lerngruppe, abgelaufene Beiträge, Inhalte in ein Verzeichnis schreiben, Abweichung der Konfiguration, abgewiesene Pakete mit verändertem PNG, mit gefälschten Prüfsummen, mit zusätzlicher oder fehlender Datei.
- `e2e/container/leer/uebergabe.spec.ts` als zweiter Teil von `pnpm test:container`: Das Paket aus der Demo wird in eine frische Instanz ohne Demo-Dienst eingespielt. Der Import meldet keine Abweichung der Einstellungen. Danach kommt jeder Beitrag über Caddy Byte für Byte wie im Paket, die Galeriewand zeigt ihn, die Schätzfrage an der Bastei lässt sich spielen und `/metrics` antwortet von außen mit 404.
