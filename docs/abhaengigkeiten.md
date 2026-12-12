# Abhängigkeiten

Diese Übersicht nennt jede Komponente, von der Gartway Quest im Betrieb oder im Bau abhängt, mit Anbieter, Lizenz, Zweck, einer möglichen Alternative und dem geschätzten Aufwand für einen Austausch. Die vollständige Liste aller Pakete mit Version und Urheber steht in `THIRD_PARTY_LICENSES.md`, die Stückliste im Format CycloneDX in `docs/sbom/`.

Stand: 28. November 2026, Version 0.1.0.

## Grundsätze

- **Kein Cloud-Dienst.** Gartway Quest läuft vollständig auf einem eigenen Server mit Docker. Es ruft im Betrieb keinen fremden Dienst auf, keine Schriften, Karten, Analysen oder Schnittstellen Dritter. Einzige Verbindung nach außen ist das TLS-Zertifikat, das Caddy mit einem Domänennamen bei einer Zertifizierungsstelle über das offene Protokoll ACME holt. Ohne Domänennamen entfällt auch das.
- **Keine proprietäre Schnittstelle.** Alle Schnittstellen sind offen beschrieben: HTTP mit JSON (`docs/openapi.json`), PostgreSQL, PNG, WebP, SVG, CSV und ZIP. Die Anmeldung von Lehrkräften ist für OpenID Connect vorbereitet (`docs/anmeldung.md`).
- **Keine laufenden Lizenzkosten.** Jede Komponente steht unter einer freien Lizenz. Kosten entstehen nur für Server, Domäne und Betrieb.
- **Erlaubte Lizenzen** prüft `pnpm licenses:check` bei jedem Prüflauf: für Laufzeit-Pakete MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, 0BSD, MPL-2.0, Unlicense und CC0-1.0, für Schriften OFL-1.1. Für reine Werkzeuge zusätzlich CC-BY-4.0 (Daten wie `caniuse-lite`) und BlueOak-1.0.0. Keine Laufzeit-Abhängigkeit steht unter einer Copyleft-Lizenz, die den eigenen Code erfassen würde. MPL-2.0 gilt nur dateiweise für die Bibliothek selbst.
- **Liste und Stücklisten** (`THIRD_PARTY_LICENSES.md`, `docs/sbom/`) beschreiben die Pakete so, wie pnpm sie unter Linux auf x64 mit glibc installiert, dem System der Abbilder. Einige Pakete gibt es je System mit eigener Binärdatei, etwa für esbuild, Rollup, Lightning CSS und resvg. Sie tragen im Lockfile `os`, `cpu` oder `libc`. `pnpm licenses:write` schreibt die Dateien deshalb nur unter Linux auf x64. Auf anderen Systemen, etwa unter Windows, vergleicht `pnpm licenses:check` sie ohne diese Pakete und prüft die Lizenzen aller installierten Pakete wie unter Linux.

Der Aufwand ist in Personentagen geschätzt, einschließlich Anpassung der Tests. Er setzt Kenntnis des Codes voraus.

## Betrieb

| Komponente      | Anbieter                            | Lizenz                  | Zweck                                               | Mögliche Alternative                | Aufwand für Austausch                                    |
| --------------- | ----------------------------------- | ----------------------- | --------------------------------------------------- | ----------------------------------- | -------------------------------------------------------- |
| Docker, Compose | Docker Inc., Moby-Projekt           | Apache-2.0              | Abbilder bauen und Dienste starten                  | Podman mit podman-compose           | 1 Tag, `compose.yaml` bleibt weitgehend gleich           |
| Node.js 26      | OpenJS Foundation                   | MIT                     | Laufzeit der API                                    | nächste LTS-Linie von Node.js       | 0,5 Tage je Upgrade (Betriebshandbuch, Supportende)      |
| PostgreSQL 18   | PostgreSQL Global Development Group | PostgreSQL              | einzige Datenbank                                   | nächste Hauptversion von PostgreSQL | 0,5 Tage je Upgrade, über Sicherung und Rückspielung     |
| Caddy 2.11      | Caddy-Projekt                       | Apache-2.0              | Auslieferung, Weiterleitung, TLS mit ACME           | nginx mit certbot, Traefik          | 1 bis 2 Tage, Kopfzeilen und Weiterleitungen nachbilden  |
| Debian, Alpine  | Debian-Projekt, Alpine Linux        | freie Lizenzen je Paket | Grundlage der Abbilder                              | andere schlanke Grundabbilder       | 0,5 Tage                                                 |
| age             | Filippo Valsorda und Mitwirkende    | BSD-3-Clause            | verschlüsselte Sicherung mit öffentlichem Schlüssel | GnuPG mit öffentlichem Schlüssel    | 0,5 Tage, nur `deploy/backup.sh` und `deploy/restore.sh` |

## API

| Komponente                | Anbieter                       | Lizenz     | Zweck                                      | Mögliche Alternative                                  | Aufwand für Austausch                                 |
| ------------------------- | ------------------------------ | ---------- | ------------------------------------------ | ----------------------------------------------------- | ----------------------------------------------------- |
| Fastify 5                 | OpenJS Foundation              | MIT        | HTTP-Server der API                        | Hono, Express                                         | 3 bis 5 Tage, Routen, Prüfung und Begrenzung umziehen |
| @fastify/rate-limit       | Fastify-Projekt                | MIT        | Anfragebegrenzung je Adresse               | eigene Zählung, Begrenzung im Proxy                   | 1 Tag                                                 |
| @fastify/cookie           | Fastify-Projekt                | MIT        | Sitzungs-Cookie der Lehrkräfte             | eigene Auswertung der Kopfzeile                       | 0,5 Tage                                              |
| @fastify/swagger          | Fastify-Projekt                | MIT        | OpenAPI-Dokument aus den Schemata          | Dokument aus zod mit eigenem Werkzeug                 | 1 Tag                                                 |
| fastify-type-provider-zod | Mitwirkende auf GitHub         | MIT        | zod-Schemata als Prüfung der Routen        | eigene Anbindung, JSON Schema                         | 1 Tag                                                 |
| drizzle-orm               | Drizzle Team                   | Apache-2.0 | Abfragen und Schema der Datenbank          | Kysely, SQL mit `pg` direkt                           | 5 bis 8 Tage, alle Abfragen und Migrationen           |
| pg                        | Brian Carlson und Mitwirkende  | MIT        | Treiber für PostgreSQL                     | postgres.js                                           | 1 Tag                                                 |
| pino                      | Matteo Collina und Mitwirkende | MIT        | Protokolle als JSON                        | Protokolle der Laufzeit, winston                      | 0,5 Tage, Felder und Filter bleiben                   |
| @resvg/resvg-js           | resvg-Projekt                  | MPL-2.0    | Bildbeiträge aus SVG bytegleich als PNG    | sharp mit librsvg                                     | 2 bis 3 Tage, Grafikstand und Bytegleichheit prüfen   |
| @jsquash/webp             | Jamie Sinclair                 | Apache-2.0 | kleinere Vorschau als WebP                 | sharp, nur PNG ausliefern                             | 1 Tag                                                 |
| fflate                    | Arjun Barrett                  | MIT        | ZIP für Übergabepaket und Bilderpaket      | JSZip, Archiv über die Kommandozeile                  | 0,5 Tage                                              |
| qrcode                    | Ryan Day                       | MIT        | QR-Codes der Orte und Klassencodes         | node-qrcode-Nachfolger, eigener Kodierer              | 0,5 Tage                                              |
| uuid                      | Mitwirkende auf GitHub         | MIT        | zeitlich sortierbare Kennungen (Version 7) | `crypto.randomUUID` mit eigener Zeitstempel-Kodierung | 0,5 Tage                                              |

## Oberfläche

| Komponente                                        | Anbieter                                                | Lizenz     | Zweck                                              | Mögliche Alternative                   | Aufwand für Austausch                          |
| ------------------------------------------------- | ------------------------------------------------------- | ---------- | -------------------------------------------------- | -------------------------------------- | ---------------------------------------------- |
| React 19, React DOM                               | Meta und Mitwirkende                                    | MIT        | Aufbau der Oberfläche                              | Preact mit Kompatibilitätsschicht      | 2 bis 3 Tage, vor allem Tests                  |
| React Router                                      | Remix Software                                          | MIT        | Seiten und Adressen                                | TanStack Router, eigene Weiche         | 2 Tage                                         |
| TanStack Query                                    | TanStack                                                | MIT        | Abruf und Zwischenspeicher der Lehrkräfteansichten | SWR, eigene Hooks                      | 2 Tage                                         |
| motion                                            | Motion Division                                         | MIT        | Bewegung mit Rücksicht auf „weniger Bewegung“      | CSS-Übergänge und Web Animations API   | 2 bis 3 Tage                                   |
| idb                                               | Jake Archibald                                          | ISC        | Spielstand und Warteschlange in IndexedDB          | IndexedDB direkt, Dexie                | 1 Tag                                          |
| Workbox (window, Service Worker)                  | Google Chrome-Team und Mitwirkende                      | MIT        | Offline-Betrieb und Aktualisierung mit „Neu laden“ | eigener Service Worker                 | 2 bis 3 Tage                                   |
| jsQR                                              | Cosmo Wolfe und Mitwirkende                             | Apache-2.0 | QR-Codes mit der Kamera lesen                      | BarcodeDetector des Browsers, zxing-js | 1 Tag                                          |
| Fraunces, Atkinson Hyperlegible Next (Fontsource) | Undercase Type, Braille Institute; Paket von Fontsource | OFL-1.1    | Schriften, lokal ausgeliefert                      | andere Schriften unter OFL             | 0,5 Tage, Kontraste und Bildschirmfotos prüfen |
| zod                                               | Colin McDonnell und Mitwirkende                         | MIT        | Prüfung von Daten in Oberfläche, API und Inhalten  | Valibot                                | 3 bis 4 Tage, alle Schemata                    |

## Bau und Prüfung

Diese Werkzeuge werden nicht ausgeliefert.

| Komponente                           | Anbieter                              | Lizenz                           | Zweck                                                             | Mögliche Alternative                                                                 | Aufwand für Austausch                                      |
| ------------------------------------ | ------------------------------------- | -------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| pnpm                                 | pnpm-Projekt                          | MIT                              | Pakete, Workspace, Lizenzliste, Stückliste                        | npm mit Workspaces                                                                   | 1 Tag                                                      |
| TypeScript                           | Microsoft                             | Apache-2.0                       | Typprüfung                                                        | keine sinnvolle                                                                      | –                                                          |
| Vite, vite-plugin-pwa, Workbox Build | Vite-Projekt, Anthony Fu, Google      | MIT                              | Bau der Oberfläche und des Service Workers                        | Rspack, eigenes Bauskript                                                            | 3 Tage                                                     |
| tsx, esbuild                         | Hiroki Osame, Evan Wallace            | MIT                              | TypeScript direkt ausführen, API bauen                            | Typen-Entfernung von Node.js                                                         | 0,5 Tage                                                   |
| drizzle-kit                          | Drizzle Team                          | MIT                              | Migrationen erzeugen                                              | Migrationen von Hand schreiben                                                       | 0,5 Tage                                                   |
| Vitest                               | Vitest-Projekt                        | MIT                              | Einheitentests                                                    | Testlauf von Node.js                                                                 | 2 Tage                                                     |
| Playwright                           | Microsoft                             | Apache-2.0                       | End-to-End in Chromium, Firefox und WebKit                        | WebdriverIO                                                                          | 5 Tage                                                     |
| Playwright-Abbild                    | Microsoft                             | Apache-2.0, Ubuntu-Pakete        | WebKit außerhalb von Linux, `mcr.microsoft.com/playwright`        | Tests unter Linux ausführen                                                          |
| axe-core mit Playwright              | Deque Systems                         | MPL-2.0                          | automatische Prüfung der Barrierefreiheit                         | Pa11y                                                                                | 1 Tag                                                      |
| ESLint, Prettier                     | OpenJS Foundation, Prettier-Projekt   | MIT                              | Stil und Fehlerprüfung                                            | Biome                                                                                | 1 Tag                                                      |
| SVGO                                 | SVGO-Projekt                          | MIT                              | eigene SVG verkleinern                                            | von Hand                                                                             | 0,5 Tage                                                   |
| k6                                   | Grafana Labs                          | AGPL-3.0-only                    | Lasttests, als Abbild `grafana/k6:2.4.0`, nur zum Prüfen          | Locust, Gatling                                                                      | 2 Tage, Szenarien nachbauen                                |
| Piper mit der Stimme Thorsten        | Open Home Foundation, Thorsten Müller | GPL-3.0-or-later, Stimme CC0-1.0 | Aufnahmen zum Vorlesen für Geräte ohne deutsche Stimme, nur lokal | andere lokale Synthese mit freier Stimme, Aufnahmen mit Sprecherin oder Sprecher     | 0,5 Tage, `tools/speech/record.ts`, Aufnahmen neu erzeugen |
| reuse                                | Free Software Foundation Europe       | GPL-3.0-or-later                 | Prüfung der Lizenzangaben, nur lokal                              | Prüfung mit eigenem Skript                                                           | 1 Tag                                                      |
| Natural Earth                        | Natural-Earth-Projekt                 | gemeinfrei                       | Umrisse der Karte, einmalig im Build aufbereitet                  | Verwaltungsgrenzen VG250 des Bundesamts für Kartographie und Geodäsie (dl-de/by-2-0) | 1 Tag, Namensnennung beachten                              |

## Bekannte Befunde von `pnpm audit`

`pnpm audit --prod` meldet am 28. November 2026 keine bekannte Schwachstelle in den Laufzeit-Abhängigkeiten. Für Werkzeuge im Bau meldet `pnpm audit` drei mittlere Befunde. Keiner betrifft die Auslieferung, die Bewertung steht in `docs/sicherheit.md`.
