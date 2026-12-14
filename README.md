# Gartway Quest

Offline-fähige Web-App für ortsbasierte Lern-Quests mit Schulklassen. Gruppen der Klassenstufen 4 bis 8 besuchen Orte in Sachsen in freier Reihenfolge, spielen dort kurze Minigames, sammeln Items und gestalten daraus nach der finalen Quest ein gemeinsames Bild für eine Galeriewand. Lehrkräfte sehen Beobachtungen auf Ebene der Gruppe, ohne Noten und ohne Datensätze über einzelne Kinder.

Diese Fassung ist eine Demo von Gartway mit Beispielinhalten.

![Startbildschirm: Leitfrage „Was ist sächsisch?“ mit der Hauptaktion „An der Bastei ausprobieren“ auf einer Papierfläche, daneben Sachsen als Pop-up-Karte aus geschichtetem Papier mit Elbe und vier Orten](docs/bilder/konzept/karte-schnellweg.png)

![Schätzfrage an der Bastei: links Frage, Regler und Zahlenfeld, rechts das erspielbare Item Sandstein](docs/bilder/konzept/spielansicht-item.png)

![Gruppenansicht im Lehrkräftebereich: Beobachtungen zu Teamleistung, Problemlösung und Beteiligung, jeder Satz mit der Ereignisart, aus der er stammt](docs/bilder/konzept/dashboard-herkunft.png)

## Was die Anwendung kann

| Aussage                                                                                                                                   | Beleg                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Ein Tipp auf „An der Bastei ausprobieren“ öffnet eine echte Schätzfrage, ohne Klasse, ohne Ereignis und ohne Anfrage an die Schnittstelle | `e2e/schnellweg.spec.ts`                                                                                                        |
| Gruppen spielen offline weiter, auch nach einem Neustart der App, und jedes Ereignis kommt genau einmal an                                | `e2e/offline.spec.ts`, `apps/api/test/events.test.ts`, `e2e/container/durchstich.spec.ts`                                       |
| Die Datenbank kennt Gruppen, keine einzelnen Kinder: keine Namen, Kennungen oder Koordinaten von Kindern                                  | `docs/datenschutz-architektur.md`, `apps/api/test/migrations.test.ts`, `e2e/container/koeder.spec.ts`                           |
| Vorlesen, einfache Sprache, Schrift bis 200 Prozent, hoher Kontrast, jedes Minigame mit Tastatur                                          | `docs/barrierefreiheit.md`, `e2e/accessibility.spec.ts`, `e2e/formats.spec.ts`, `e2e/speech.spec.ts`, `e2e/darstellung.spec.ts` |
| Das Dashboard bewertet nicht, jede Aussage nennt die Ereignisse, aus denen sie stammt, die Einordnung trifft die Lehrkraft                | `apps/api/test/dashboard.test.ts`, `e2e/dashboard.spec.ts`                                                                      |
| Ein freigegebenes Bild erscheint auf der Galeriewand und über die Schnittstelle, ein widerrufenes verschwindet aus Wand, Liste und ZIP    | `e2e/gallery.spec.ts`, `apps/api/test/teacher.test.ts`                                                                          |
| Der Werkstatt-Modus sammelt freiwillige Rückmeldungen der Gruppen und hält je Aufgabe Entscheidung und geänderten Stand fest              | `docs/co-entwicklung.md`, `e2e/workshop.spec.ts`, `apps/api/test/workshop.test.ts`                                              |
| Inhalte, Grafiken und freigegebene Bilder lassen sich mit Prüfsummen in eine leere Instanz übernehmen                                     | `docs/uebergabe.md`, `e2e/container/leer/uebergabe.spec.ts`, `docs/nachbau-probe.md`                                            |

Ein Video ohne Ton zeigt in rund 50 Sekunden den Schnellweg, die Lehrkräfteansicht mit der Beispielklasse und die Galeriewand (`docs/bilder/rundgang.webm`, neu aufnehmen mit `pnpm rundgang`). Weitere Bilder aller Bereiche stehen mit Alternativtexten in [`docs/bilder/README.md`](docs/bilder/README.md).

## Schnellstart

Voraussetzung ist Docker mit Compose.

```bash
COMPOSE_PROFILES=demo docker compose up -d
```

Danach läuft die Demo unter http://localhost:8080 mit PostgreSQL 18, Schnittstelle, Caddy und der Beispielklasse. Die Ports 8080 und 8443 müssen frei sein. Das Profil `demo` muss in `COMPOSE_PROFILES` stehen, weil es auch die Demo-Anmeldung der Lehrkräfte einschaltet. Über reines HTTP bekommt das Cookie der Lehrkraft kein `Secure`, damit es auch Safari auf `localhost` speichert, über HTTPS immer. Beim ersten Aufruf baut Docker die Abbilder. Hinter einem Proxy mit eigener Zertifizierungsstelle braucht dieser Bau die Variable `EXTRA_CA_FILE`. Nach einer Änderung am Quellstand baut `COMPOSE_PROFILES=demo docker compose up -d --build` neu, sonst startet der alte Stand. Einstellungen stehen in `.env.example`. Läuft auf dem Rechner schon eine Instanz, ersetzt dieser Aufruf ihre Container, weil beide `gartway-quest` heißen. Dann vorher einen eigenen Projektnamen und eigene Ports setzen ([Betriebshandbuch, Mehrere Instanzen auf einem Server](docs/betriebshandbuch.md#mehrere-instanzen-auf-einem-server)).

Für die Entwicklung mit Node.js 26 und pnpm 12 beschreibt `CONTRIBUTING.md` Einrichtung und Prüfungen.

## Übergabe und Betrieb

Betrieb auf einem eigenen Server, Demo oder Schule, TLS, Sicherung, Update und Fehlersuche beschreibt `docs/betriebshandbuch.md`. Dort steht das Profil einmal in `.env` (`COMPOSE_PROFILES=demo`), der Aufruf oben entspricht dann `docker compose up -d`. Ohne Profil startet eine leere Instanz ohne Demo-Daten und ohne Demo-Anmeldung. Lehrkräfte können sich dort erst anmelden, wenn ein Identitätsanbieter über OIDC oder SAML angeschlossen ist (`docs/anmeldung.md`). Wie eine andere Stelle Inhalte, Grafiken und freigegebene Bilder mit Prüfsummen übernimmt, steht in `docs/uebergabe.md`.

## Tests

```bash
pnpm check
```

`pnpm check` prüft Lint, Typen, Einheitentests mit Abdeckung der Kernmodule, Lizenzen, Kontraste, Inhalte, interne Verweise und Bau, dann alle End-to-End-Tests in Chromium, Firefox und WebKit und zuletzt den Container mit dem Hauptweg von der Freigabe bis zum Widerruf. `pnpm check:schnell` lässt Abdeckung und Container weg und fährt von den End-to-End-Tests nur den kurzen Hauptweg in Chromium. Wie viele Tests auf welcher Ebene laufen, steht in `docs/tests.md`. Beide Prüfungen brauchen ein Git-Repository, für einen entpackten Stand ohne `.git` steht in `CONTRIBUTING.md`, was vorher nötig ist. Sie laufen unter Linux und unter Windows 11 (PowerShell oder Git Bash), jeweils mit Node.js 26.13, pnpm 12.23, Docker und `reuse`, mit derselben Zahl von Tests. WebKit läuft außerhalb von Linux als Linux-Fassung in einem Container (`e2e/webkit-im-container.ts`).

## Dokumentation

| Thema                                                       | Datei                                                          |
| ----------------------------------------------------------- | -------------------------------------------------------------- |
| Aufbau, Datenfluss, Abgleich, Datenmodell, Pflege bis 2030  | `docs/architektur.md`                                          |
| Entscheidungen mit Datum und Begründung                     | `docs/entscheidungen.md`                                       |
| Betrieb, Sicherung, Update, Fehlersuche                     | `docs/betriebshandbuch.md`                                     |
| Server der öffentlichen Demo                                | `docs/betrieb.md`                                              |
| Übergabepaket an eine andere Stelle                         | `docs/uebergabe.md`                                            |
| Nachbau nur mit der Dokumentation                           | `docs/nachbau-probe.md`                                        |
| Datenschutz durch Architektur                               | `docs/datenschutz-architektur.md`                              |
| Sicherheit, Rollen und Bedrohungen                          | `docs/sicherheit.md`                                           |
| Anmeldung von Lehrkräften und Anschluss schulischer Dienste | `docs/anmeldung.md`                                            |
| Barrierefreiheit, Selbstprüfung nach WCAG 2.1 AA            | `docs/barrierefreiheit.md`                                     |
| Erprobung auf echten Geräten                                | `docs/erprobung.md`                                            |
| Gestaltungssystem „Sachsen aus Papier“                      | `docs/gestaltung.md`, `docs/illustrationen/stilbrief.md`       |
| Werkstatt-Modus und Co-Entwicklung                          | `docs/co-entwicklung.md`                                       |
| Inhalte einspielen und prüfen                               | `docs/inhalte-einspielen.md`, `docs/inhaltsformat.schema.json` |
| Quellen der Beispielinhalte                                 | `content/quellen.md`                                           |
| Leistung und Lasttests                                      | `docs/leistung.md`                                             |
| Tests je Ebene und Abdeckung                                | `docs/tests.md`                                                |
| Abhängigkeiten mit Alternativen                             | `docs/abhaengigkeiten.md`                                      |
| Lizenzen der Kartendaten                                    | `docs/lizenzen-daten.md`                                       |
| Schnittstelle als OpenAPI                                   | `docs/openapi.json`                                            |
| Bilder mit Alternativtexten                                 | `docs/bilder/README.md`                                        |
| Mitarbeit                                                   | `CONTRIBUTING.md`                                              |
| Änderungen je Fassung                                       | `CHANGELOG.md`                                                 |

## Stand der Prüfung

| Stand                           | Was                                                                                                                                                                                                                                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| maschinell geprüft              | alles, was `pnpm check` umfasst, mit den Zahlen aus `docs/tests.md`. End-to-End in Chromium, Firefox und WebKit unter Linux, WebKit mit iPad-Profil. axe läuft in Chromium und WebKit. Ein grüner axe-Lauf ist keine WCAG-Konformität.                                |
| von Hand geprüft                | auf dem Prüfrechner unter Linux, ohne Protokoll im Repository: Gestaltung in zwei Durchgängen anhand von Bildschirmfotos, Nachbauprobe des Betriebshandbuchs, Lasttest-Kurzlauf. Die Darstellung bei 200 Prozent Schrift und bei Zoom prüft `e2e/darstellung.spec.ts` |
| auf echten Geräten geprüft      | Bedienung von Hand am 7.12.2026 auf iPad, MacBook und Google Pixel, ohne Auffälligkeiten, siehe `docs/erprobung.md`. WebKit unter Linux ist kein Test auf iPadOS.                                                                                                     |
| Screenreader und Kontrastdesign | Selbstprüfung am 14.12.2026 auf dem Prüfrechner unter Windows 11: NVDA mit Firefox und Chrome, per Skript gesteuert, und erzwungene Farben mit dem Kontrastdesign in Edge, siehe `docs/barrierefreiheit.md`                                                           |
| offen                           | Offline-Ablauf mit Flugmodus und Vorlesen offline auf Geräten, VoiceOver und TalkBack auf Geräten, TLS mit Domänennamen, Anschluss eines Identitätsanbieters über OIDC oder SAML, Workshops mit Klassen, Lasttest gegen den Server im Netz, Penetrationstest          |

## Lizenzen

Der Code steht unter der EUPL-1.2 (`LICENSE`), Inhalte, Illustrationen und Item-Grafiken unter CC BY-SA 4.0. Die Schriften Fraunces und Atkinson Hyperlegible Next kommen als Pakete unter der OFL-1.1 dazu, die Kartendaten von Natural Earth sind gemeinfrei. Welche Datei unter welcher Lizenz steht, regelt `REUSE.toml`, die Texte liegen in `LICENSES/`, die Urheberangabe in `NOTICE`. Drittkomponenten nennt `THIRD_PARTY_LICENSES.md`, die Stückliste im Format CycloneDX liegt in `docs/sbom/`.

Sicherheitslücken bitte vertraulich an kontakt@gartway.de melden, Ablauf in `SECURITY.md`.
