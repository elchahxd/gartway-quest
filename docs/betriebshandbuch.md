# Betriebshandbuch

Dieses Handbuch beschreibt Installation, Einstellungen, Sicherung, Update und Überwachung von Gartway Quest auf einem eigenen Server. Es setzt Grundkenntnisse in Linux und Docker voraus, aber keine Kenntnis des Codes. Alle Befehle laufen im Verzeichnis des Quellstands, in dem `compose.yaml` liegt. Ob es dafür reicht, prüft die Nachbauprobe in `docs/nachbau-probe.md`.

Stand: 28. November 2026, Version 0.1.0.

## Überblick

Gartway Quest läuft in drei oder vier Containern, die `docker compose` aus `compose.yaml` startet.

| Dienst | Aufgabe                                                                                                                                 | Daten                                |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `db`   | PostgreSQL 18, die einzige Datenbank                                                                                                    | Volume `db-data`                     |
| `api`  | Schnittstelle unter `/api` und Gesundheitsprüfung unter `/health`. Prüft beim Start die Einstellungen und spielt Migrationen ein        | keine                                |
| `web`  | Caddy: liefert die Oberfläche aus, leitet `/api` und `/health` an die API weiter, holt mit einem Domänennamen selbst ein TLS-Zertifikat | Volumes `caddy-data`, `caddy-config` |
| `demo` | nur im Profil `demo`: spielt die Beispielklasse ein, entfernt abgelaufene Besucherkopien, setzt die Demo jede Nacht um 03:30 Uhr zurück | keine                                |

Alle Container laufen ohne Root-Rechte mit schreibgeschütztem Dateisystem. Nur Caddy ist von außen erreichbar. Die Anwendung ruft im Betrieb keine fremden Dienste auf. Einzige Ausnahme ist Caddy, der mit einem Domänennamen das Zertifikat bei einer Zertifizierungsstelle (Let's Encrypt oder ZeroSSL) holt und erneuert.

### Demo oder Schule

Vor der Installation steht die Wahl des Profils. Sie wird einmal in `.env` festgelegt (`COMPOSE_PROFILES`), danach lauten alle Befehle in diesem Handbuch gleich.

| Profil      | Enthält                                                                                                         | Einsatz                        |
| ----------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `demo`      | Beispielklasse mit erfundenen Daten, „Selbst ausprobieren“ mit Besucherkopien für 24 Stunden, nächtlicher Reset | öffentliche Vorführung         |
| ohne Profil | Karte, freies Spielen aller Orte, Galeriewand und offene Schnittstelle für übernommene oder freigegebene Bilder | Grundlage für den Schulbetrieb |

Für eine Instanz ohne Profil gilt in dieser Fassung: Angeschlossen ist nur die Demo-Anmeldung. Sie ist nur mit dem Profil `demo` eingeschaltet (`DEMO_LOGIN`, unten) und bleibt ohne Profil aus, auch wenn jemand die Beispielklasse in die Datenbank schreibt. Ohne Profil gibt es daher noch keine Anmeldung für Lehrkräfte und keine Lerngruppen. Für den Schulbetrieb wird ein Identitätsanbieter über OIDC oder SAML nach `docs/anmeldung.md` angeschlossen. Die Oberfläche ist die der Demo: Sie trägt auch ohne Profil das Zeichen „Demo mit Beispielinhalten“, zeigt „Demo-Funktion: Ort simulieren“, und der Knopf „Lehrkräfteansicht“ meldet „Die Beispielklasse ist auf diesem Server nicht eingerichtet.“ Das ist kein Fehler der Installation.

Der Demo-Dienst setzt nur die Beispielklasse und die Besucherkopien zurück, nie Daten von Schulen. Er gehört trotzdem nicht auf einen Schulserver.

## Voraussetzungen

| Was               | Anforderung                                                                                                                                                      |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server            | Linux auf x86_64. Geprüft unter Ubuntu 24.04 mit 4 vCPU und 15 GB Arbeitsspeicher. Andere Architekturen sind nicht geprüft.                                      |
| Arbeitsspeicher   | Gemessen nach dem Start mit Demo-Dienst: zusammen etwa 165 MB (db 45 MB, api 52 MB, web 11 MB, demo 56 MB). Empfohlen sind mindestens 2 GB für Bau und Betrieb.  |
| Platte            | Abbilder etwa 950 MB (API 425 MB, Caddy mit Oberfläche 95 MB, PostgreSQL 434 MB), dazu Zwischenspeicher des Baus. Empfohlen sind 20 GB.                          |
| Docker            | Docker Engine mit dem Compose-Plugin. Geprüft mit Docker Engine 29.9 und Docker Compose 5.7.                                                                     |
| Werkzeuge         | `git` oder `tar` für den Quellstand, `openssl` für Passwörter, `age` für die Sicherung (`apt install age`), `curl`, `unzip`, `cmp` und `sha256sum` für Prüfungen |
| Netz beim Bau     | Docker Hub (Basisabbilder `node`, `caddy`, `postgres`) und die npm-Registry (`registry.npmjs.org`)                                                               |
| Netz im Betrieb   | Mit Domänenname eingehend Port 80 und 443. Ohne Domänenname genügt der HTTP-Port (`HTTP_PORT`, Voreinstellung 8080). Ausgehend nur für das TLS-Zertifikat.       |
| Domäne (optional) | ein DNS-Eintrag (A oder AAAA) des Domänennamens auf den Server. Ohne Domäne läuft alles über HTTP, die Anmeldung von Lehrkräften dann nur über `localhost`.      |

## Installation

1. Quellstand auf den Server bringen, etwa nach `/srv/gartway-quest`, als Klon des Repositorys:

   ```bash
   git clone <adresse-des-repositorys> /srv/gartway-quest
   ```

   oder aus einem Archiv:

   ```bash
   mkdir -p /srv/gartway-quest && tar -xf gartway-quest-<version>.tar.gz -C /srv/gartway-quest --strip-components=1
   ```

   Danach `cd /srv/gartway-quest`.

2. Einstellungen anlegen. `.env.example` erklärt jede Variable, die Tabelle unter Einstellungen auch.

   ```bash
   cp .env.example .env
   chmod 600 .env
   ```

   In `.env` setzen:
   - `POSTGRES_PASSWORD`: ein eigenes Passwort, etwa die Ausgabe von `openssl rand -hex 32`. Es gilt ab dem ersten Start.
   - `COMPOSE_PROFILES=demo` für die öffentliche Demo. Für eine Schule die Zeile auskommentiert lassen (Abschnitt Demo oder Schule).
   - `EXTRA_CA_FILE`, wenn der Server hinter einem Proxy mit eigener Zertifizierungsstelle steht: Pfad zur Zertifikatsdatei im PEM-Format relativ zu diesem Verzeichnis, etwa `./deploy/firmen-ca.crt`. Ohne sie scheitert der Bau dort beim Herunterladen. Docker Compose baut über Bake und liest eine Datei außerhalb dieses Verzeichnisses nur mit Freigabe (`BUILDX_BAKE_ENTITLEMENTS_FS=0`).
   - mit Domänenname `SITE_ADDRESS`, `HTTP_PORT=80` und `HTTPS_PORT=443` (Abschnitt TLS und Domänen).
   - für eine zweite Instanz auf demselben Server `COMPOSE_PROJECT_NAME` und eigene Ports (Abschnitt Mehrere Instanzen).

3. Abbilder bauen und starten:

   ```bash
   docker compose build
   docker compose up -d
   ```

   Mit `COMPOSE_PROFILES=demo` in `.env` entspricht das dem Aufruf `COMPOSE_PROFILES=demo docker compose up -d` aus dem README. Der Schalter `--profile demo` allein reicht nicht: Er startet zwar den Demo-Dienst, schaltet aber die Demo-Anmeldung der API nicht ein. Beim allerersten Bau lädt Docker die Basisabbilder aus dem Netz. Auf dem Prüfrechner dauerte danach ein Bau ohne Zwischenspeicher 24 bis 26 Sekunden, der Start bis „gesund“ 13 Sekunden. Liegen Abbilder desselben Stands schon vor, kommt der Bau in wenigen Sekunden aus dem Zwischenspeicher. Im Protokoll des Baus erscheint `[WARN] Shared workspace lockfile detected but configuration forces legacy deploy implementation.` Diese Warnung ist erwartet.

4. Prüfen, ob alles läuft. Zuerst die Adresse dieser Instanz in die Variable `adresse` legen, mit dem eigenen `HTTP_PORT` aus `.env`, mit Domänenname `https://<domäne>`. Alle Prüfungen in diesem Handbuch verwenden sie. Ein fester Port träfe auf einem Server mit mehreren Instanzen womöglich eine andere und meldete dann falschen Erfolg.

   ```bash
   adresse=http://localhost:8080
   docker compose ps
   curl -fsS "$adresse/health/ready"
   docker compose logs api | grep Datenbankstand
   ```

   `ps` zeigt `db` und `api` als `healthy` und `web` als `Up`, mit Profil `demo` auch `demo` als `Up`. `web` hat keine eigene Gesundheitsprüfung. Die Gesundheitsprüfung antwortet mit `{"status":"ok"}`. Im Protokoll der API steht „Migrationen eingespielt, Datenbankstand 0004_retention.“: Die API legt die Tabellen beim ersten Start selbst an. Der Browser zeigt unter derselben Adresse die Karte, von einem anderen Rechner aus mit dem Namen des Servers statt `localhost`. `docker compose exec api node apps/api/dist/cli.js version` nennt Version und erwarteten Datenbankstand, etwa „Gartway Quest 0.1.0, Datenbankstand 0004_retention“.

## Betreiberangaben

Impressum und Datenschutzerklärung der Oberfläche nennen Gartway als Betreiber und Google Cloud als Hosting. Wie der Server der Demo eingerichtet ist, steht in `docs/betrieb.md`. Wer eine eigene Instanz öffentlich betreibt, ersetzt diese Angaben vor dem Bau, sonst erscheint ein fremdes Impressum:

- `apps/web/src/site/operator.ts`: Name, Anschrift, E-Mail-Adresse und zuständige Aufsichtsbehörde für Impressum und Datenschutzerklärung, dazu das Hosting mit Anschrift, Standort, Vertrag zur Auftragsverarbeitung und einer möglichen Übermittlung in ein Drittland
- `apps/web/src/views/info/InfoPages.tsx`: Text der Datenschutzerklärung, vor allem die Abschnitte Verantwortlich und Hosting, und die Erklärung zur Barrierefreiheit mit ihrem Kontakt

Danach neu bauen und starten:

```bash
docker compose build
docker compose up -d
```

## Einstellungen

Alle Einstellungen kommen aus Umgebungsvariablen. `docker compose` liest sie aus `.env` im selben Verzeichnis. Die API prüft sie beim Start und nennt bei einem Fehler die Variable, nie ihren Wert. Nach einer Änderung `docker compose up -d` erneut aufrufen.

| Variable                  | Voreinstellung        | Bedeutung                                                                                                                                                                                                                                   |
| ------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `COMPOSE_PROFILES`        | leer                  | `demo` für die öffentliche Demo, leer für eine Schule (Abschnitt Demo oder Schule). `compose.yaml` leitet daraus `DEMO_LOGIN` ab: eingeschaltet, sobald ein Profil gesetzt ist, sonst aus.                                                  |
| `COMPOSE_PROJECT_NAME`    | `gartway-quest`       | Name der Instanz. Bestimmt die Namen von Containern, Volumes, Abbildern und Sicherungsordnern. Nur für mehrere Instanzen auf einem Server ändern.                                                                                           |
| `POSTGRES_PASSWORD`       | `gartway-quest-lokal` | Passwort der Datenbank. Auf jedem Server ändern, und zwar vor dem ersten Start. Danach steht es in der Datenbank (Fehlersuche).                                                                                                             |
| `SITE_ADDRESS`            | `:80`                 | Adresse, unter der Caddy antwortet. `:80` für reines HTTP, ein Domänenname wie `quest.example.org` für HTTPS mit automatischem Zertifikat.                                                                                                  |
| `HTTP_PORT`               | `8080`                | Port auf dem Server für HTTP. Mit Domänenname `80`.                                                                                                                                                                                         |
| `HTTPS_PORT`              | `8443`                | Port auf dem Server für HTTPS. Mit Domänenname `443`. Ohne Domänenname wird er veröffentlicht, aber nicht genutzt, und muss nur frei sein.                                                                                                  |
| `PROXY_HOPS`              | `1`                   | Anzahl der Proxys vor der API, deren Angabe zur Adresse des Geräts gilt. `1` für Caddy. Steht vor Caddy ein weiterer Proxy des Hosters, `2`. Caddy übernimmt dessen Angabe nur von einer privaten Adresse oder einer aus `TRUSTED_PROXIES`. |
| `TRUSTED_PROXIES`         | leer                  | weitere Adressen, denen Caddy als Proxy vertraut, etwa `203.0.113.7/32`. Im Betrieb leer, nur für einen Lasttest von außen (`docs/leistung.md`).                                                                                            |
| `LOG_LEVEL`               | `info`                | Ausführlichkeit der Protokolle: `fatal`, `error`, `warn`, `info`, `debug`, `trace` oder `silent`                                                                                                                                            |
| `VISITOR_COPIES_PER_HOUR` | `5`                   | neue Besucherkopien („Selbst ausprobieren“) je Adresse und Stunde                                                                                                                                                                           |
| `VISITOR_COPIES_MAX`      | `500`                 | höchstens gleichzeitig aktive Besucherkopien                                                                                                                                                                                                |
| `SCHOOL_YEAR_END`         | `07-31`               | letzter Tag des Schuljahres als `MM-TT`. Ab dem Folgetag werden die Gruppendaten dieses Schuljahres gelöscht (Abschnitt Löschregeln).                                                                                                       |
| `EXTRA_CA_FILE`           | leer                  | nur beim Bau hinter einem Proxy mit eigener Zertifizierungsstelle: Pfad zur Zertifikatsdatei (PEM). Sie gelangt nicht ins Abbild.                                                                                                           |

Fest in `compose.yaml` oder im Abbild stehen: `DEMO_LOGIN` für API und Demo-Dienst aus `COMPOSE_PROFILES`, die Zeitzone `TZ=Europe/Berlin`, die Adresse der Datenbank (`DATABASE_URL`, aus `POSTGRES_PASSWORD` gebildet), `NODE_ENV=production`, `HOST`, `PORT=3100` und `CONTENT_DIR=/app/content` der API. Die Protokolle jedes Dienstes sind auf drei Dateien zu 10 MB begrenzt.

Für die Sicherung gelten außerdem `SICHERUNG_EMPFAENGER`, `SICHERUNG_SCHLUESSEL`, `SICHERUNG_TAGE` und `SICHERUNG_OHNE_RUECKFRAGE` (Abschnitt Sicherung und Rückspielung). Die Skripte lesen sie aus der Shell, nicht aus `.env`.

## Mehrere Instanzen auf einem Server

Jede Instanz bekommt ein eigenes Verzeichnis mit eigenem Quellstand und eigener `.env`. Darin `COMPOSE_PROJECT_NAME` und beide Ports setzen, etwa für eine Probe-Instanz neben der Demo:

```
COMPOSE_PROJECT_NAME=gartway-quest-probe
HTTP_PORT=8280
HTTPS_PORT=8643
```

Ohne eigenen Namen heißt jede Instanz `gartway-quest`, gleich in welchem Verzeichnis sie liegt. Ein `docker compose up -d` im zweiten Verzeichnis ersetzt dann die Container der ersten Instanz durch die des zweiten Quellstands. In der Nachbauprobe fiel die erste Instanz dabei aus, weil das Passwort der Datenbank aus der zweiten `.env` nicht passte. Mit eigenem Namen tragen Container, Volumes, Abbilder und Sicherungsordner den Projektnamen, ein Bau überschreibt keine Abbilder der anderen Instanz. Die Werte gehören in `.env` und nicht als Präfix vor einen einzelnen Befehl. Sonst trifft ein späterer Aufruf ohne Präfix, etwa `deploy/restore.sh`, die andere Instanz. Beide Skripte nennen vor der Arbeit den Namen der Instanz, die sie bearbeiten. Die Prüfungen laufen mit `adresse` auf dem Port dieser Instanz (Installation, Schritt 4).

## TLS und Domänen

1. DNS-Eintrag des Domänennamens auf den Server setzen und warten, bis er auflöst (`dig +short quest.example.org`).
2. In `.env` eintragen:

   ```
   SITE_ADDRESS=quest.example.org
   HTTP_PORT=80
   HTTPS_PORT=443
   ```

3. `docker compose up -d`. Caddy holt beim ersten Aufruf das Zertifikat, leitet HTTP auf HTTPS um und erneuert das Zertifikat selbst. Zertifikat und Schlüssel liegen im Volume `caddy-data`.
4. Prüfen: `curl -fsSI https://quest.example.org/health/ready`.

Port 80 und 443 müssen aus dem Internet erreichbar sein, sonst bekommt Caddy kein Zertifikat (Fehlersuche). Mehrere Domänennamen trennt `SITE_ADDRESS` mit Komma und Leerzeichen, etwa `quest.example.org, www.quest.example.org`.

Caddy setzt für jede Antwort Sicherheitskopfzeilen (Content-Security-Policy, HSTS, Schutz vor Einbettung, Permissions-Policy für Kamera und Standort) und entfernt die Kopfzeile `Server`. Werte und Begründung stehen in `docs/sicherheit.md`. HSTS wirkt erst über HTTPS. Steht vor Caddy ein weiterer Proxy, der eigene Kopfzeilen setzt, dürfen diese die Werte von Caddy nicht ersetzen.

Der Ablauf mit einem echten Domänennamen ist in dieser Fassung nicht geprüft, weil in der Prüfumgebung keiner zur Verfügung stand. Er folgt der Voreinstellung von Caddy (automatisches HTTPS). Geprüft ist der Betrieb über HTTP.

## Inhalte einspielen

Die Inhalte (Quest, Orte, Aufgaben, Items, Sachaussagen) liegen als Inhaltspakete in `content/`. Sie werden beim Bau in die Abbilder übernommen. Format und Prüfung beschreibt `docs/inhalte-einspielen.md`.

1. Paket unter `content/<paket>/` ändern und die Version in `quest.json` erhöhen.
2. Prüfen. Das braucht Node.js 26 und pnpm 12 auf einem Arbeitsrechner, nicht auf dem Server:

   ```bash
   pnpm install --frozen-lockfile
   pnpm content:check
   ```

3. Geänderten Quellstand auf den Server bringen, neu bauen und starten: `docker compose build`, dann `docker compose up -d`.

Gruppengeräte erhalten die neue Fassung, sobald die Gruppe „Neu laden“ wählt. Bildbeiträge behalten die Version, mit der sie entstanden sind, und werden unverändert ausgeliefert.

## Übergabepaket

Das Übergabepaket enthält Inhalte, eigene Grafiken, öffentliche Einstellungen und die freigegebenen Bildbeiträge von Schulen mit Prüfsummen, aber keine Gruppen, Ereignisse, Sitzungen oder Geheimnisse. Aufbau und Format beschreibt `docs/uebergabe.md`.

Erzeugen:

```bash
docker compose exec -T api node apps/api/dist/cli.js export:uebergabe - > uebergabe.zip
```

Die Meldung nennt die Prüfsumme von `SHA256SUMS`. Sie geht getrennt vom Paket an den Empfänger, etwa am Telefon (`docs/uebergabe.md`).

Einspielen in eine andere Instanz, die nach diesem Handbuch läuft. Das Paket dafür in deren Verzeichnis des Quellstands legen und für die Prüfungen danach in ein leeres Verzeichnis entpacken. Dort lassen sich die Prüfsummen auch vorher selbst prüfen:

```bash
unzip -q uebergabe.zip -d uebergabe-entpackt
(cd uebergabe-entpackt && sha256sum -c --quiet SHA256SUMS)
```

Dann einspielen:

```bash
docker compose exec -T api node apps/api/dist/cli.js import:uebergabe - --pruefsumme <sha256> < uebergabe.zip
```

`<sha256>` ist die Prüfsumme von `SHA256SUMS`, die getrennt vom Paket kam. Der Import prüft sie und alle Prüfsummen im Paket, prüft jeden Pfad und erzeugt jedes Bild zur Kontrolle neu. Stimmt etwas nicht, schreibt er nichts. Erwartete Meldungen, hier mit drei Beiträgen:

```
Übergabepaket geprüft, alle Prüfsummen stimmen.
Prüfsumme von SHA256SUMS: <sha256>, gleich wie die getrennt übermittelte.
Inhalt was-ist-saechsisch 1.1.2: gleich wie in dieser Instanz.
Bildbeiträge: 3 eingespielt, 0 schon vorhanden, 0 wegen abgelaufener Löschfrist ausgelassen. Jedes Bild entsteht hier bytegleich (3 von 3).
Einstellungen: keine Abweichung zum Paket.
```

Weichen Einstellungen ab, nennt der Import jede davon, etwa ein anderes Ende des Schuljahres (`SCHOOL_YEAR_END`). Er ändert keine Einstellung, sie kommen nur aus `.env`. Danach prüfen:

- `curl -fsS "$adresse/api/v1/contributions"` listet die Beiträge mit ihren Kennungen.
- `curl -fsS -o bild.png "$adresse/api/v1/contributions/<kennung>.png"`, dann meldet `cmp bild.png uebergabe-entpackt/beitraege/<kennung>.png` keinen Unterschied.
- Die Galeriewand unter `$adresse/galerie` zeigt die Bilder.

Übernommene Beiträge werden an dem Tag gelöscht, den das Paket je Beitrag nennt (`loeschenAm` in `manifest.json`), wie in der abgebenden Instanz. Paket, entpackte Kopie und heruntergeladene Bilder nach den Prüfungen löschen: `rm -r uebergabe.zip uebergabe-entpackt bild.png`.

## Sicherung und Rückspielung

Die Datenbank ist der einzige Zustand, der gesichert werden muss. Abbilder entstehen jederzeit neu aus dem Quellstand, das Zertifikat holt Caddy neu.

### Schlüssel einrichten

Die Sicherung wird mit `age` für einen öffentlichen Schlüssel verschlüsselt. Den privaten Schlüssel braucht nur die Rückspielung, er gehört nicht auf den Server. Deshalb das Schlüsselpaar auf einem anderen Rechner mit `age` erzeugen:

```bash
age-keygen -o sicherung.key
age-keygen -y sicherung.key > sicherung.pub
```

Nur `sicherung.pub` auf den Server in das Verzeichnis des Quellstands kopieren. `sicherung.key` an einem sicheren Ort aufbewahren, etwa in einem Passwortmanager und zusätzlich auf einem Datenträger im Tresor, und danach vom erzeugenden Rechner löschen, wenn er nicht selbst dieser Ort ist. Geht der Schlüssel verloren, sind alle Sicherungen unlesbar.

### Sicherung

```bash
deploy/backup.sh /var/backups/gartway-quest
```

Das Skript legt das Zielverzeichnis bei Bedarf an und darin einen Ordner `<instanz>-<Zeitpunkt in UTC>`, etwa `gartway-quest-2026-11-28T122237Z`, mit:

- `datenbank.dump.age`: verschlüsselter Abzug der Datenbank
- `loeschprotokoll.jsonl.age`: das Löschprotokoll als eigene, verschlüsselte Datei
- `SHA256SUMS`: Prüfsummen beider Dateien, von Hand prüfbar mit `cd <ordner> && sha256sum -c SHA256SUMS`

Welche Instanz es sichert, ergibt sich aus dem Verzeichnis, in dem es läuft, und dem Projektnamen in dessen `.env`. Es nennt sie in der ersten Zeile, bevor es etwas schreibt. Danach entfernt es Ordner derselben Instanz, die älter als 14 Tage sind. Es erkennt sie am Namen `<instanz>-20…` und das Alter an der Änderungszeit des Ordners. Ordner anderer Instanzen und andere Dateien im Ziel lässt es stehen, auch wenn ihr Name mit `gartway-quest` beginnt. Bei täglicher Sicherung stehen gelöschte Daten damit höchstens 15 Tage in einer Sicherung. Die Meldungen lauten etwa:

```
Sicherung der Instanz gartway-quest nach /var/backups/gartway-quest.
Löschprotokoll ausgegeben, Einträge: 0.
Sicherung der Instanz gartway-quest in /var/backups/gartway-quest/gartway-quest-2026-11-28T122237Z, 48K, Dauer 0,6 s.
```

Die zweite Zeile nennt, wie viele Löschungen das Protokoll enthält, das in die Sicherung geht.

| Variable                    | Voreinstellung  | Bedeutung                                                        |
| --------------------------- | --------------- | ---------------------------------------------------------------- |
| `SICHERUNG_EMPFAENGER`      | `sicherung.pub` | Datei mit einem oder mehreren öffentlichen Schlüsseln            |
| `SICHERUNG_TAGE`            | `14`            | Ordner dieser Instanz, die älter sind, werden entfernt           |
| `SICHERUNG_SCHLUESSEL`      | `sicherung.key` | privater Schlüssel, nur für die Rückspielung                     |
| `SICHERUNG_OHNE_RUECKFRAGE` | leer            | `ja` lässt die Rückfrage der Rückspielung weg, nur für Prüfläufe |

Täglich um 02:17 Uhr per cron (`crontab -e` eines Benutzers, der Docker bedienen darf):

```
17 2 * * * cd /srv/gartway-quest && deploy/backup.sh /var/backups/gartway-quest 2>> /var/log/gartway-quest-sicherung.log
```

Den Sicherungsordner zusätzlich auf einen zweiten Rechner oder Speicher kopieren, etwa mit `rsync`. Die Dateien sind verschlüsselt.

### Rückspielung

Die Rückspielung ersetzt die Datenbank der Instanz vollständig. Sie fragt deshalb vorher nach und nennt dabei den Namen der Instanz, auch wenn die Antwort über eine Pipe kommt. Stammt ein Ordner von einer anderen Instanz, sagt sie das dazu. Das ist gewollt, wenn eine Probe-Instanz die Sicherung der Produktion zurückspielt. Die Datenbank muss laufen (`docker compose ps` zeigt `db`).

1. Den privaten Schlüssel vorübergehend auf den Server bringen, etwa nach `/root/sicherung.key`, mit den Rechten 600.
2. Rückspielen:

   ```bash
   SICHERUNG_SCHLUESSEL=/root/sicherung.key deploy/restore.sh /var/backups/gartway-quest/gartway-quest-<Zeitpunkt>
   ```

3. Den Schlüssel wieder vom Server löschen: `rm /root/sicherung.key`.

Das Skript prüft die Prüfsummen, entschlüsselt, sichert das Löschprotokoll der laufenden Datenbank in einem temporären Verzeichnis, das es am Ende löscht, hält Oberfläche, API und Demo-Dienst an, legt die Datenbank neu an, spielt den Abzug zurück, liest alle Löschprotokolle ein, wendet sie an und startet die Dienste wieder. Den Demo-Dienst startet es nur, wenn er vorher lief oder `COMPOSE_PROFILES=demo` gesetzt ist. Was nach der Sicherung gelöscht wurde, bleibt gelöscht. Während der Rückspielung ist die Anwendung nicht erreichbar. Die Meldungen lauten etwa:

```
Die Datenbank der Instanz gartway-quest wird durch gartway-quest-2026-11-28T122237Z ersetzt.
Weiter? (ja/nein) ja
Löschprotokoll der laufenden Instanz übernommen, Einträge: 1.
Datenbank gartway-quest wird neu angelegt und zurückgespielt.
Löschprotokoll eingelesen, neue Einträge: 1, erneut gelöschte Datensätze: 1.
Rückspielung der Instanz gartway-quest aus /var/backups/gartway-quest/gartway-quest-2026-11-28T122237Z abgeschlossen, Dauer 9,8 s.
```

Dazwischen meldet `docker compose`, welche Container es anhält und startet, beim Start auch `web` als „Healthy“, obwohl `docker compose ps` dort nur `Up` zeigt. Das ist kein Fehler. Auf einer frisch aufgesetzten Instanz lautet die zweite Zeile „Einträge: 0“, weil ihre Datenbank noch nichts gelöscht hat. „Neue Einträge“ zählt Löschungen, die die zurückgespielte Datenbank noch nicht kannte, „erneut gelöschte Datensätze“ die Datensätze, die dadurch wieder verschwinden.

**Datenbank verloren.** Ist die laufende Datenbank verloren, etwa nach einem Wechsel des Servers, zuerst nach Abschnitt Installation eine Instanz mit leerer Datenbank aufsetzen und starten, mit demselben Projektnamen wie vorher. Dann den jüngsten Sicherungsordner dieser Instanz zurückspielen. Sein Löschprotokoll enthält alle Löschungen bis zu dieser Sicherung.

Muss ein älterer Ordner zurückgespielt werden, etwa weil der jüngste beschädigt ist, alle neueren Ordner derselben Instanz dahinter angeben. Ihre Löschprotokolle werden dann mit angewandt, die leere Datenbank hat ja keines. Das Skript nennt sie vor der Rückfrage („Zusätzlich gelten die Löschprotokolle aus: …“):

```bash
SICHERUNG_SCHLUESSEL=/root/sicherung.key deploy/restore.sh <älterer ordner> <neuerer ordner> <jüngster ordner>
```

Löschungen nach der jüngsten Sicherung sind in diesem Fall nicht bekannt. Diese Grenze nennt auch `docs/datenschutz-architektur.md`.

### Gemessene Dauer

Gemessen am 28. November 2026 auf dem Prüfrechner (4 vCPU, Ubuntu 24.04):

| Datenbestand                                          | Größe der Datenbank | Sicherung (Größe) | Rückspielung |
| ----------------------------------------------------- | ------------------- | ----------------- | ------------ |
| Demo nach dem Start (Beispielklasse, 203 Ereignisse)  | 8,7 MB              | 0,6 s (56 KB)     | 9 bis 19 s   |
| etwa 104.000 Ereignisse, mehr als eine Schule im Jahr | 35 MB               | 1,0 s (3,4 MB)    | 9,8 s        |

Die Rückspielung besteht vor allem aus dem Neustart von API und Caddy bis zur Meldung „gesund“. Die Werte stammen aus der Containerprüfung, aus der Nachbauprobe (8,9 s) und aus einem Lauf mit vervielfältigten Ereignissen.

Die Rückspielung einmal im Quartal in einer Probe-Instanz ausprobieren (Abschnitt Mehrere Instanzen).

## Update und Rückfall

Ein Update ist ein neuer Quellstand mit neuen Abbildern. Die API spielt neue Migrationen beim Start selbst ein. Migrationen gehen nur vorwärts, deshalb gehört vor jedes Update eine Sicherung.

1. Sicherung: `deploy/backup.sh /var/backups/gartway-quest`
2. Neuen Stand holen und den bisherigen aufheben:
   - mit git: `git rev-parse HEAD > ../vor-dem-update.txt`, dann `git fetch` und `git checkout <neue-version>`
   - aus einem Archiv: den neuen Stand in ein neues Verzeichnis entpacken, etwa `/srv/gartway-quest-<neue-version>`, `.env` und `sicherung.pub` hineinkopieren und dort weiterarbeiten. Das alte Verzeichnis bleibt für den Rückfall. Weil der Projektname gleich bleibt, verwendet der neue Stand dieselben Volumes.
3. Bauen und starten: `docker compose build`, dann `docker compose up -d`
   Vor einer Veröffentlichung, nicht auf dem Server: `pnpm audit --prod` und `pnpm licenses:check` im Quellstand. Meldet das Audit eine Schwachstelle in einer Laufzeit-Abhängigkeit, kommt der Stand erst mit Behebung oder Bewertung in `docs/sicherheit.md`.
4. Prüfen wie nach der Installation: `docker compose ps`, Gesundheitsprüfung, Datenbankstand im Protokoll, Karte im Browser. `docker compose exec api node apps/api/dist/cli.js version` muss die neue Version nennen. Nennt sie noch die alte, laufen die Container mit dem alten Abbild: `docker compose up -d --force-recreate`.

Rückfall, falls das Update nicht läuft:

1. Alten Stand zurückholen: `git checkout $(cat ../vor-dem-update.txt)` oder ins alte Verzeichnis wechseln.
2. `docker compose build`
3. Datenbank auf den Stand vor dem Update bringen: `SICHERUNG_SCHLUESSEL=/root/sicherung.key deploy/restore.sh <ordner der sicherung aus schritt 1>`

Die Rückspielung startet die Dienste mit dem alten Stand wieder. Daten, die zwischen Update und Rückfall entstanden sind, gehen dabei verloren, Löschungen bleiben bestehen.

## Überwachung

`$adresse` ist die Adresse dieser Instanz wie in Installation, Schritt 4: `https://<domäne>` oder ohne Domäne `http://<server>:<HTTP_PORT>`.

| Prüfung                     | Aufruf                                                                                                           | Erwartet                                   |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Prozess lebt                | `curl -fsS "$adresse/health/live"`                                                                               | `{"status":"ok"}`                          |
| Datenbank erreichbar        | `curl -fsS "$adresse/health/ready"`                                                                              | `{"status":"ok"}`, sonst Status 503        |
| Container                   | `docker compose ps`                                                                                              | `healthy` bei db und api, `Up` bei web     |
| Zähler im Prometheus-Format | `docker compose exec api node -e "fetch('http://127.0.0.1:3100/metrics').then(r => r.text()).then(console.log)"` | Zähler ohne Kennungen                      |
| Protokolle                  | `docker compose logs --since 1h api`                                                                             | JSON je Anfrage, ohne Adressen und Inhalte |
| Platz                       | `df -h` und `docker system df`                                                                                   | ausreichend frei                           |
| Sicherung                   | jüngster Ordner in `/var/backups/gartway-quest` nicht älter als einen Tag                                        |                                            |

`/metrics` ist nur im internen Netz der Container erreichbar, von außen antwortet Caddy darauf mit 404. Für eine externe Überwachung genügt `/health/ready`, etwa alle fünf Minuten.

## Instanz entfernen

Etwa eine Probe-Instanz nach der Probe-Rückspielung. Im Verzeichnis der Instanz:

```bash
docker compose down --volumes
docker image rm <projekt>-api:0.1.0 <projekt>-web:0.1.0
rm -r /var/backups/gartway-quest/<projekt>-20*
```

`down --volumes` entfernt Container, Netz und Volumes, also auch die Datenbank. Das Abbild `postgres` teilen sich alle Instanzen, es bleibt stehen. Deshalb nicht `docker compose down --rmi all`. Die Sicherungsordner der Instanz entfernt nur ihr eigenes `backup.sh`. Ohne Instanz blieben sie für immer liegen, deshalb löscht der letzte Befehl sie von Hand. Danach das Verzeichnis des Quellstands mit `.env` löschen.

## Löschregeln

Die API löscht selbst, beim Start und danach stündlich:

- eine Lerngruppe mit allen Gruppen, Beobachtungen, Einordnungen und Bildbeiträgen zwölf Wochen nach Abschluss der Quest. Abgeschlossen ist sie, wenn die Lehrkraft „Quest abschließen“ wählt oder ihr Ablaufdatum erreicht ist.
- spätestens zum Ende des Schuljahres, in dem sie angelegt wurde (`SCHOOL_YEAR_END`, Voreinstellung 31. Juli, gelöscht ab 1. August 00:00 Uhr).
- übernommene Bildbeiträge an dem Tag, den das Übergabepaket nennt.
- Besucherkopien der Demo nach 24 Stunden, alle Besucherkopien beim nächtlichen Reset.

Jede Löschung steht ohne Inhalt im Löschprotokoll (`deletion_log`). Die API wendet es bei jedem Start erneut an. Sicherungen bleiben 14 Tage (Abschnitt Sicherung). Sofort anwenden lässt sich die Regel mit:

```bash
docker compose exec api node apps/api/dist/cli.js retention:apply
```

Die Einzelheiten stehen in `docs/datenschutz-architektur.md`.

## Befehle der API

Alle Befehle laufen im Container mit `docker compose exec api node apps/api/dist/cli.js <befehl>`. Fließen Daten über die Standardein- oder -ausgabe (`-` statt eines Dateinamens), steht `-T` vor `api`.

| Befehl                                                                          | Wirkung                                                                                |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `version`                                                                       | Name, Version und erwarteter Datenbankstand                                            |
| `migrate`                                                                       | Migrationen einspielen (macht die API auch beim Start)                                 |
| `seed:demo`                                                                     | Beispielklasse einspielen, nur auf einer Demo-Instanz                                  |
| `demo:reset`                                                                    | Demo sofort zurücksetzen, nur auf einer Demo-Instanz                                   |
| `retention:apply`                                                               | Löschregel sofort anwenden                                                             |
| `deletion-log:export <datei\|->`                                                | Löschprotokoll als JSON-Zeilen ausgeben                                                |
| `deletion-log:apply [<datei\|->]`                                               | Löschprotokoll einlesen und alle Einträge anwenden                                     |
| `export:uebergabe <datei\|->`                                                   | Übergabepaket erzeugen, nennt die Prüfsumme von `SHA256SUMS`                           |
| `import:uebergabe <datei\|-> [--inhalte <verzeichnis>] [--pruefsumme <sha256>]` | Übergabepaket einspielen, mit `--pruefsumme` gegen die getrennt übermittelte Prüfsumme |

`seed:demo` und `demo:reset` laufen nur mit `DEMO_LOGIN`, also mit `COMPOSE_PROFILES=demo`, und brechen sonst mit „läuft nur auf einer Demo-Instanz“ ab. Auf eine Instanz für eine Schule gehören beide nicht. Die Demo-Anmeldung, über die sich jeder ohne Prüfung eine Kopie als Lehrkraft anlegt, bleibt dort auch dann aus, wenn die Beispielklasse in der Datenbank steht.

## Fehlersuche

| Beobachtung                                                                | Ursache                                                                                                                               | Abhilfe                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api` startet nicht, Protokoll nennt „Die Konfiguration ist unvollständig“ | ungültige Variable                                                                                                                    | genannte Variable in `.env` prüfen, `docker compose up -d`                                                                                                                                                                       |
| `api` bleibt `unhealthy`, `/health/ready` antwortet 503                    | Datenbank nicht erreichbar oder Passwort falsch                                                                                       | `docker compose logs db api`. Wurde `POSTGRES_PASSWORD` nach dem ersten Start geändert, gilt in der Datenbank noch das alte: alten Wert zurück in `.env` oder in der Datenbank ändern (`ALTER USER gartway_quest PASSWORD '…'`). |
| Geräte einer Klasse melden beim Beitreten „Zu viele Versuche“              | mehr als 20 Beitritte je Minute von derselben Adresse, oder `PROXY_HOPS` zu klein, sodass alle Anfragen die Adresse des Proxys tragen | eine Minute warten. Steht ein weiterer Proxy vor Caddy, `PROXY_HOPS=2` setzen und `docker compose up -d`                                                                                                                         |
| Bau bricht mit „429 Too Many Requests“ ab                                  | Docker Hub begrenzt Abrufe ohne Anmeldung, auch wenn alles im Zwischenspeicher liegt                                                  | eine Minute warten und neu bauen, bei häufigen Bauten `docker login`                                                                                                                                                             |
| Bau bricht beim Herunterladen ab, Fehler zum Zertifikat                    | Proxy mit eigener Zertifizierungsstelle                                                                                               | `EXTRA_CA_FILE` setzen und neu bauen                                                                                                                                                                                             |
| Kein HTTPS, Caddy meldet Fehler bei der Zertifikatsanfrage                 | DNS zeigt nicht auf den Server, Port 80 oder 443 gesperrt                                                                             | DNS prüfen, Firewall öffnen, `docker compose logs web`                                                                                                                                                                           |
| Port schon belegt beim Start                                               | anderer Dienst oder andere Instanz auf dem HTTP- oder HTTPS-Port                                                                      | anderen Dienst beenden oder `HTTP_PORT` und `HTTPS_PORT` ändern                                                                                                                                                                  |
| „Lehrkräfteansicht“ meldet, die Beispielklasse sei nicht eingerichtet      | Instanz läuft ohne Profil `demo`                                                                                                      | für die Demo `COMPOSE_PROFILES=demo` setzen und `docker compose up -d`. Für eine Schule siehe Abschnitt Demo oder Schule.                                                                                                        |
| „Selbst ausprobieren“ meldet zu viele neue Kopien                          | Begrenzung je Adresse                                                                                                                 | eine Stunde warten oder `VISITOR_COPIES_PER_HOUR` erhöhen                                                                                                                                                                        |
| „Selbst ausprobieren“ meldet, die Demo-Anmeldung sei ausgeschaltet         | API läuft ohne Profil `demo`, etwa nur mit dem Schalter `--profile demo` gestartet                                                    | `COMPOSE_PROFILES=demo` in `.env` setzen und `docker compose up -d`                                                                                                                                                              |
| Übersicht der Lehrkraft aktualisiert sich nicht                            | mehr als ein API-Container oder ein Proxy vor Caddy puffert                                                                           | nur einen API-Container betreiben, Pufferung im vorgeschalteten Proxy abschalten                                                                                                                                                 |
| `backup.sh` meldet „Öffentlicher Schlüssel fehlt“                          | `sicherung.pub` nicht im Verzeichnis                                                                                                  | Schlüssel nach Abschnitt Schlüssel einrichten anlegen oder `SICHERUNG_EMPFAENGER` setzen                                                                                                                                         |
| `restore.sh` meldet „Privater Schlüssel fehlt“                             | `SICHERUNG_SCHLUESSEL` nicht gesetzt oder Datei nicht da                                                                              | Schlüssel vorübergehend auf den Server bringen und die Variable setzen (Abschnitt Rückspielung)                                                                                                                                  |
| `restore.sh` meldet „Abgebrochen, nichts wurde verändert.“                 | Rückfrage nicht mit `ja` beantwortet, etwa in cron                                                                                    | im Terminal aufrufen und mit `ja` bestätigen                                                                                                                                                                                     |
| `restore.sh` meldet „Die Datenbank dieser Instanz läuft nicht“             | `db` angehalten                                                                                                                       | `docker compose up -d db`, dann erneut aufrufen                                                                                                                                                                                  |
| `restore.sh` meldet „Prüfsummen stimmen nicht“                             | Sicherung beschädigt oder unvollständig kopiert                                                                                       | eine andere Sicherung nehmen, Kopie wiederholen                                                                                                                                                                                  |
| Import des Übergabepakets bricht ab                                        | Paket verändert, oder die Instanz kennt einen Grafikstand nicht                                                                       | Paket erneut erzeugen, Instanz auf mindestens die Version der abgebenden bringen                                                                                                                                                 |
| Platte voll                                                                | Abbilder und Zwischenspeicher alter Bauten                                                                                            | `docker image prune` und `docker builder prune`, Sicherungen woanders ablegen                                                                                                                                                    |

## Bekannte Grenzen

- **Ein API-Prozess.** Die laufende Übersicht der Lehrkräfte (Server-Sent Events) verteilt Änderungen nur im Prozess der API. Mehrere API-Container hintereinander würden Änderungen anderer Container nicht melden. Auch die Anfragebegrenzung zählt je Prozess im Arbeitsspeicher. Gartway Quest läuft deshalb mit genau einem API-Container.
- **Anmeldung und Oberfläche.** Angeschlossen ist nur die Demo-Anmeldung. Ohne Profil `demo` gibt es daher keine Anmeldung für Lehrkräfte, und die Oberfläche zeigt weiter die Hinweise der Demo (Abschnitt Demo oder Schule).
- **Inhalte nur über den Bau.** Neue Inhalte brauchen einen neuen Bau der Abbilder, ein Hochladen im laufenden Betrieb gibt es nicht.
- **Rückspielung mit Ausfall.** Während der Rückspielung ist die Anwendung nicht erreichbar, bei den gemessenen Beständen 9 bis 19 Sekunden.
- **Keine Hochverfügbarkeit.** Datenbank und API laufen je einmal auf einem Server.
- **TLS mit Domänennamen** ist in dieser Fassung nicht in der Prüfumgebung erprobt (Abschnitt TLS und Domänen).

## Supportende und geplante Upgrades

| Komponente | Version im Einsatz         | Supportende laut Projekt | Geplantes Upgrade                                                                |
| ---------- | -------------------------- | ------------------------ | -------------------------------------------------------------------------------- |
| Node.js    | 26 (LTS seit Oktober 2026) | 30. April 2029           | bis Ende Februar 2029 auf die dann aktuelle LTS-Linie                            |
| PostgreSQL | 18.7                       | 14. November 2030        | in den Sommerferien 2029 auf die dann aktuelle Hauptversion, spätestens vor 2030 |

Quellen, geprüft am 28. November 2026: der Zeitplan des Node.js-Projekts (nodejs.org, „Node.js Releases“ und die Ankündigung „Evolving the Node.js Release Schedule“) und die Versionsrichtlinie von PostgreSQL (postgresql.org/support/versioning, fünf Jahre je Hauptversion). Ab Node.js 27 erscheint nach dieser Ankündigung eine Hauptversion je Jahr im April, die im Oktober zur LTS-Linie wird.

### Upgrade von Node.js

Node.js steckt nur im Abbild der API, die Datenbank ist nicht betroffen.

1. Im Quellstand die Version anheben: `NODE_IMAGE` im `Dockerfile`, `engines` in `package.json`, `.nvmrc`.
2. Auf einem Arbeitsrechner mit der neuen Version `pnpm install` und `pnpm check` ausführen. Der Prüflauf enthält Einheitentests, alle Browser und die Containerprüfung.
3. Auf dem Server nach Abschnitt Update und Rückfall vorgehen, mit Sicherung vorher.
4. Rückfall nach demselben Abschnitt. Enthält das Update keine Migration, genügt der alte Quellstand mit neuem Bau, die Rückspielung ist dann nicht nötig.

### Upgrade von PostgreSQL

Eine neue Hauptversion kann das Datenverzeichnis der alten nicht lesen. Der Weg führt über Sicherung und Rückspielung. In den Befehlen steht `gartway-quest` für den Projektnamen.

1. Im Quellstand das Abbild in `compose.yaml` (`postgres:<neu>-alpine`) und für die Tests in `apps/api/test/support/database.ts` anheben. `pnpm check` muss grün sein, darin prüft `apps/api/test/migrations.test.ts`, dass alle Migrationen auf der neuen Version durchlaufen.
2. Auf dem Server: `deploy/backup.sh /var/backups/gartway-quest`.
3. Alles anhalten: `docker compose down` (ohne `--volumes`).
4. Das alte Volume als Rückfall aufheben: `docker volume create gartway-quest_db-data-alt`, mit `docker run --rm -v gartway-quest_db-data:/von -v gartway-quest_db-data-alt:/nach alpine cp -a /von/. /nach/` kopieren, dann `docker volume rm gartway-quest_db-data`.
5. Neuen Quellstand holen und bauen, dann nur die Datenbank starten: `docker compose up -d db`.
6. Sicherung zurückspielen: `SICHERUNG_SCHLUESSEL=/root/sicherung.key deploy/restore.sh <ordner aus schritt 2>`. Das Skript meldet „API nicht erreichbar, es gelten die Löschprotokolle der Sicherungen.“ Das ist hier richtig, das Löschprotokoll steckt in der Sicherung aus Schritt 2. Danach startet es alle Dienste.
7. Prüfen wie nach der Installation, dazu `docker compose exec db psql -U gartway_quest -d gartway_quest -c 'select version()'`.

Rückfall: Zuerst das Löschprotokoll der neuen Datenbank sichern (`docker compose exec -T api node apps/api/dist/cli.js deletion-log:export - > loeschprotokoll.jsonl`). Dann `docker compose down`, alten Quellstand auschecken, das Volume `gartway-quest_db-data` löschen, aus `gartway-quest_db-data-alt` zurückkopieren, bauen und starten. Zuletzt das gesicherte Protokoll anwenden: `docker compose exec -T api node apps/api/dist/cli.js deletion-log:apply - < loeschprotokoll.jsonl`.
