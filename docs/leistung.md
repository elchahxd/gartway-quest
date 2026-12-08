# Leistung und Last

Dieses Dokument nennt das Leistungsbudget, die Labormessung im gedrosselten Profil, was für das Budget geändert wurde, die Skripte für Lasttests und das Ergebnis eines lokalen Kurzlaufs. Eine Aussage zu 400 gleichzeitigen Sitzungen über 45 Minuten auf dem Server folgt erst aus einer produktionsnahen Messung (Lasttest gegen den Server, offen).

Stand: 28. November 2026, Version 0.1.0.

## Budget

| Messgröße                       | Budget                                         | Prüfung                                                             |
| ------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------- |
| JavaScript der Spielansicht     | höchstens 220 KB nach gzip (1 KB = 1.000 Byte) | `e2e/performance.spec.ts` in jedem End-to-End-Lauf, `pnpm leistung` |
| Largest Contentful Paint (LCP)  | unter 2,5 s im gedrosselten Profil             | `pnpm leistung`                                                     |
| Interaction to Next Paint (INP) | unter 200 ms im gedrosselten Profil            | `pnpm leistung`                                                     |

Zum JavaScript der Spielansicht zählt alles, was die Seite bis zum gewonnenen Item lädt, auch nachgeladene Teile. Der Test im End-to-End-Lauf misst die Größe nach gzip mit Standardstufe, unabhängig davon, wie der Server komprimiert. Ausgeliefert wird mit Brotli, das ist kleiner.

## Labormessung

```bash
BASE_URL=http://localhost:8080 pnpm leistung
```

`tools/performance/lab.ts` misst in Chromium (Playwright 1.65.1, ohne Fenster):

- Telefonformat 390 × 844 Pixel mit Touch, ohne Zwischenspeicher und ohne Service Worker, also ein erster Besuch.
- Gedrosselt wie die mobile Voreinstellung von Lighthouse: 150 ms Umlaufzeit, 1,6 Mbit/s herunter, 750 kbit/s hinauf, Prozessor vierfach verlangsamt.
- LCP aus der Performance-API, gelesen vor der ersten Eingabe. INP als längste Interaktion: auf der Karte Einstellungen öffnen und schließen, in der Spielansicht das Feld antippen und die Schätzung abgeben.
- Fünf Durchläufe je Ansicht, angegeben ist der Median. Gemessen gegen den Container über Caddy, weil erst Caddy komprimiert.

Ergebnis am 28. November 2026, zwei Messreihen auf dem Prüfrechner (Cloud-Maschine mit 4 vCPU), Instanz und Browser auf derselben Maschine:

| Ansicht                                  | LCP              | INP          | JavaScript übertragen (Brotli) | JavaScript nach gzip | Dateien |
| ---------------------------------------- | ---------------- | ------------ | ------------------------------ | -------------------- | ------- |
| Karte                                    | 2.208 / 2.196 ms | 144 / 152 ms | 166,7 KB                       | 195,1 KB             | 18      |
| Spielansicht (Schätzfrage an der Bastei) | 2.396 / 2.444 ms | 96 / 104 ms  | 171,5 KB                       | 195,0 KB             | 22      |

Das Budget ist eingehalten, beim LCP der Spielansicht mit wenig Abstand. Eine Labormessung ersetzt keine Messung auf einem echten iPad. Die steht aus, die Bedienung von Hand in `docs/erprobung.md` hat nichts gemessen.

## Was für das Budget geändert wurde

Die erste Messung ergab für die Spielansicht 265,5 KB JavaScript nach gzip, 223,2 KB übertragen (zstd, von Caddy bei jeder Anfrage komprimiert) und einen LCP von 3.136 ms. Die Ladekette zeigte drei Ursachen: Die Umrisse von Sachsen lagen im Einstiegsbündel, die ganze Bewegungsbibliothek lud in jeder Ansicht, und das Inhaltspaket wurde erst nach dem ersten Rendern angefragt.

| Schritt                                                                                                                                                                        | JavaScript nach gzip |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| Ausgangsstand                                                                                                                                                                  | 265,5 KB             |
| Karte als eigenes Bündel, auf der Startseite sofort geladen. `motion` ohne eigene Sammelgruppe, `m`-Komponenten mit `LazyMotion`, Flug in die Kiste mit der Web Animations API | 231,2 KB             |
| Merkmale für Bewegung erst laden, wenn eine Bewegung sie braucht                                                                                                               | 210,8 KB             |
| Abschlussmoment der finalen Quest als eigenes Bündel                                                                                                                           | 195,0 KB             |

Dazu, ohne Einfluss auf die Größe nach gzip:

- **Inhaltspaket vorab.** `index.html` enthält `<link rel="preload">` für das Paketverzeichnis und das Paket. Der Browser lädt beide parallel zum JavaScript.
- **Vorkomprimiert.** Beim Bau legt `tools/build/precompress.ts` neben jede Datei eine Fassung mit Brotli (Stufe 11) und gzip (Stufe 9). Caddy liefert sie mit `precompressed br gzip` aus. Übertragen werden für die Spielansicht 171,5 statt 223,2 KB.

## Lasttests

Die Skripte laufen mit k6. Es braucht kein Konto und keinen Dienst eines Anbieters, das Abbild `grafana/k6:2.4.0` genügt.

| Skript                      | Last                                                                    |
| --------------------------- | ----------------------------------------------------------------------- |
| `tools/last/spitzenlast.js` | 400 gleichzeitige Sitzungen, Anstieg in 5 Minuten, 45 Minuten insgesamt |
| `tools/last/dauerlast.js`   | 180 gleichzeitige Sitzungen, Anstieg in 10 Minuten, 2 Stunden insgesamt |

Eine Sitzung ist ein Gerät einer Gruppe (`tools/last/common.js`):

1. Vorbereitung: Lehrkräfte melden sich an (je eine Besucherkopie der Demo), legen Lerngruppen mit allen Orten und je acht Gruppen an. Jede Lerngruppe bekommt eine eigene Schuladresse.
2. Das Gerät lädt Seite, Skripte, Stile, Paketverzeichnis und Inhaltspaket, fragt den Klassencode ab und tritt bei.
3. Etwa alle 45 Sekunden gleicht es die Ereignisse einer bearbeiteten Station ab (zehn Ereignisse, jedes vierte Mal mit Offline-Phase), jedes dritte Mal fragt es seinen Stand ab.
4. Nach 60 Prozent der Laufzeit reicht es einmal eine Collage ein.
5. Je Lehrkraft ruft ein Nutzer etwa alle 15 Sekunden die laufende Übersicht einer ihrer Lerngruppen ab.

Ein Lauf gilt als bestanden, wenn höchstens 1 Prozent der Anfragen scheitert, 99 Prozent der Prüfungen halten und das 95. Perzentil der Antwortzeit unter 800 ms liegt (Lehrkräfte 1.500 ms).

### Voraussetzungen

Ohne Vorkehrung kämen alle Anfragen von der Adresse des Lastgenerators und liefen in die Begrenzung von 20 Beitritten je Minute und Adresse. Die Skripte setzen deshalb je Lerngruppe eine eigene Adresse in `X-Forwarded-For`. Die Instanz übernimmt sie nur so:

- `PROXY_HOPS=2` in `.env` der geprüften Instanz.
- Caddy vertraut dem Generator als Proxy. Läuft der Generator im privaten Netz des Servers, gilt das von selbst. Von außen wird seine Adresse für die Dauer des Tests in `TRUSTED_PROXIES` eingetragen, etwa `TRUSTED_PROXIES=203.0.113.7/32`.
- Die Instanz läuft mit dem Profil `demo`, weil die Vorbereitung Besucherkopien anlegt.

Nach dem Test beide Werte zurücksetzen (`PROXY_HOPS=1`, `TRUSTED_PROXIES=` leer) und `docker compose up -d`. Solange sie gesetzt sind, kann der Generator beliebige Adressen angeben.

### Aufruf

Aus dem Verzeichnis mit dem Quellstand, `BASE_URL` auf die geprüfte Instanz:

```bash
docker run --rm --network host -e BASE_URL=https://quest.example.org -v "$PWD/tools/last:/skripte:ro" grafana/k6:2.4.0 run /skripte/spitzenlast.js
```

```bash
docker run --rm --network host -e BASE_URL=https://quest.example.org -v "$PWD/tools/last:/skripte:ro" grafana/k6:2.4.0 run /skripte/dauerlast.js
```

Mit `-e SESSIONS=…`, `-e DURATION=…` und `-e RAMP_UP=…` lassen sich Größe und Dauer ändern, weitere Variablen nennt `tools/last/common.js`. Jeder Lauf legt neue Besucherkopien an. Sie verschwinden mit dem nächtlichen Zurücksetzen der Demo.

### Lokaler Kurzlauf

**Lokaler Kurzlauf, keine Aussage über den Server.** Am 28. November 2026 lief die Spitzenlast verkürzt gegen eine Instanz auf dem Prüfrechner (4 vCPU, 16 GB), Generator auf derselben Maschine, Instanz mit Profil `demo` und `PROXY_HOPS=2`:

```bash
docker run --rm --network host -e BASE_URL=http://localhost:8280 -e SESSIONS=400 -e DURATION=6m -e RAMP_UP=2m -v "$PWD/tools/last:/skripte:ro" grafana/k6:2.4.0 run /skripte/spitzenlast.js
```

| Messgröße                                           | Ergebnis                                                                                            |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Last                                                | 400 Geräte nach 2 Minuten, 11 Lehrkräfte, 6 Minuten                                                 |
| Anfragen                                            | 13.912, davon gescheitert 0                                                                         |
| Prüfungen                                           | 9.084, alle bestanden                                                                               |
| Antwortzeit API, 95. Perzentil                      | 10,0 ms (Median 7,2 ms, höchstens 100 ms)                                                           |
| Antwortzeit statische Dateien, 95. Perzentil        | 1,2 ms                                                                                              |
| Antwortzeit Übersicht der Lehrkräfte, 95. Perzentil | 11,3 ms                                                                                             |
| In der Datenbank                                    | 400 Beitritte, 29.166 Ereignisse aus 400 Gruppen, 400 Bildbeiträge                                  |
| Höchste Auslastung (`docker stats` alle 15 s)       | API 20 Prozent eines Kerns und 72 MiB, PostgreSQL 13 Prozent und 66 MiB, Caddy 6 Prozent und 34 MiB |

Alle Schwellen hielten. k6 fragt keine komprimierten Antworten an, die übertragene Menge (308 MB) liegt deshalb über der eines Browsers.

## Grenzen

- **Labor statt Gerät.** Die Zeiten stammen aus Chromium auf einer Cloud-Maschine mit gedrosseltem Profil. iPad und Safari sind nicht gemessen (Messung auf echten Geräten, offen).
- **Kurzlauf statt Messung.** Generator und Instanz teilen sich im Kurzlauf eine Maschine, der Lauf dauerte Minuten statt 45. Er zeigt, dass die Skripte funktionieren und die Instanz diese Last ohne Fehler trägt, aber nicht, wie sich der Server über 45 Minuten verhält.
- **Übersicht ohne laufenden Kanal.** k6 hält keine Server-Sent Events offen. Die Skripte rufen die Übersicht in festem Takt ab, die App hält dagegen je offener Übersicht einen Kanal. Wie viele offene Kanäle der Server trägt, misst der Lauf nicht.
- **Bilder nur eingereicht.** Freigabe durch die Lehrkraft, Abruf der Bilder und die Galeriewand gehören nicht zum Lauf. Ein Bild entsteht beim Abruf, der Arbeitsspeicher der API hält die letzten 48 (`CollageImages`). Diese Last fehlt im Lauf.
