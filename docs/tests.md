# Tests

Diese Datei erzeugt `pnpm tests:bericht`. `pnpm check` prüft, dass die Zahl der Tests hier aktuell ist. Zahlen an anderer Stelle stammen von hier.

## Zahl der Tests je Ebene

### Einheiten und Schnittstelle (Vitest)

| Bereich                                                                       | Tests |
| ----------------------------------------------------------------------------- | ----: |
| `packages/shared`: Ereignisse, Formate, Inhaltsformat, Renderer, Indikatoren  |    72 |
| `apps/api` gegen PostgreSQL: Schnittstelle, Löschregeln, Übergabe, Sicherheit |   125 |
| `apps/web` mit jsdom: Ablage, Abgleich, Karte, Vorlesen, Skalierung           |    86 |
| `tools`: Inhaltsprüfung, Kontraste, Lizenzregeln, Lasttest-Skripte            |    64 |
| Zusammen                                                                      |   347 |

### End-to-End (Playwright), je Engine

| Ebene                                                                                         | Chromium | Firefox | WebKit, iPad quer |
| --------------------------------------------------------------------------------------------- | -------: | ------: | ----------------: |
| Gegen API und gebaute Oberfläche (`pnpm test:e2e`)                                            |      216 |     216 |               216 |
| Gegen den Container mit Demo-Daten (`pnpm test:container`)                                    |        8 |       1 |                 1 |
| Gegen eine leere Instanz ohne Demo: Zugang, Protokolle, Übergabepaket (`pnpm test:container`) |        4 |       0 |                 0 |

Gezählt sind die angelegten Tests. Diese überspringen sich selbst, mit dem Grund aus dem Test:

- `e2e/camera-leave.spec.ts`: Nachgebildete Kamera nur in Chromium.
- `e2e/camera-qr.spec.ts`: Nachgebildete Kamera mit eigenem Video gibt es nur in Chromium.
- `e2e/formats.spec.ts`: Die Textteile des Barrierebaums liefert nur Chromium.
- `e2e/performance.spec.ts`: Die Größe hängt nicht von der Engine ab.
- `e2e/speech.spec.ts`: Die Sätze sind in jeder Engine gleich.
- `e2e/studio.spec.ts`: CPU-Drosselung gibt es nur über Chromium DevTools
- `e2e/studio.spec.ts`: `browserName` kann erzwungene Farben nicht nachbilden.
- `e2e/teacher.spec.ts`: Die Textteile des Barrierebaums liefert nur Chromium.
- `e2e/update.spec.ts`: braucht die lokal gebaute Fassung

## Abdeckung der Kernmodule

`pnpm test:abdeckung` misst die Zeilen der Kernmodule mit V8 und scheitert, sobald eine Datei unter 90 Prozent liegt. `pnpm check` führt diesen Lauf aus. Die Werte unten stammen aus dem Lauf, mit dem diese Datei erzeugt wurde.

| Modul           | Dateien                                                                                                                                                                  | Zeilen zusammen | Schwächste Datei |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------: | ---------------: |
| Ereignisse      | `packages/shared/src/events/schema.ts`, `packages/shared/src/engine/events.ts`, `apps/api/src/services/events.ts`, `apps/api/src/routes/events.ts`                       |         100,0 % |          100,0 % |
| Synchronisation | `apps/web/src/offline/sync.ts`, `apps/web/src/offline/store.ts`                                                                                                          |          95,5 % |           91,3 % |
| Renderer        | `packages/shared/src/collage/render.ts`, `packages/shared/src/collage/params.ts`, `apps/api/src/services/collage-image.ts`                                               |         100,0 % |          100,0 % |
| Indikatoren     | `packages/shared/src/dashboard/indicators.ts`, `packages/shared/src/dashboard/drafts.ts`, `packages/shared/src/dashboard/views.ts`, `apps/api/src/services/dashboard.ts` |         100,0 % |          100,0 % |
| Löschregeln     | `apps/api/src/services/retention.ts`, `apps/api/src/services/deletion-log.ts`                                                                                            |         100,0 % |          100,0 % |
| Übergabe        | `apps/api/src/services/handover.ts`                                                                                                                                      |          96,7 % |           96,7 % |

## Was die Ebenen prüfen

| Ebene                       | Befehl                             | Was sie belegt                                                                                                                                                                                                                                              |
| --------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Statische Prüfungen         | `pnpm check:schnell`               | Lint, strenge Typprüfung, Lizenzen der Abhängigkeiten, REUSE, Kontraste aller festgelegten Farbpaare, Inhaltsprüfung mit zwei Quellen je Sachaussage, keine Actions-Dateien                                                                                 |
| Einheiten und Schnittstelle | `pnpm test`, `pnpm test:abdeckung` | Formate, Ereignisse und ihre Idempotenz, Renderer bytegleich und gegen festgehaltene Stände, Indikatoren, Löschregeln mit gestellter Uhr, Übergabepaket, Schnittstelle gegen eine echte PostgreSQL-Datenbank                                                |
| End-to-End                  | `pnpm test:e2e`                    | Alle Ansichten in drei Engines, Tastaturbedienung, axe-core, Offline-Neustart mit Abgleich, Dashboard ohne Neuladen, Galeriewand und Widerruf                                                                                                               |
| Container                   | `pnpm test:container`              | Start mit `COMPOSE_PROFILES=demo docker compose up -d`, Hauptweg in drei Engines, Durchstich, Köder-Test, Sicherung und Rücksicherung, in einer leeren Instanz Ablehnung der Demo-Anmeldung, Fehlereinträge ohne Anfragedaten und Import des Übergabepakets |
| Hauptweg kurz               | `pnpm check:schnell`               | Die mit `@schnell` markierten End-to-End-Tests in Chromium                                                                                                                                                                                                  |

`pnpm check:schnell` läuft nach jedem Arbeitsschritt, `pnpm check` mit allen Engines und dem Container vor jeder Veröffentlichung. Beide laufen unter Linux und unter Windows 11, jeweils mit Node.js 26.13, pnpm 12.23, Docker und `reuse`, `pnpm check` dazu mit `age` für den Test der Sicherung. Die Zahl der Tests ist auf beiden Systemen gleich, und `pnpm tests:bericht` schreibt diese Datei auf beiden Systemen bytegleich. WebKit läuft außerhalb von Linux als Linux-Fassung in einem Container (`e2e/webkit-im-container.ts`).

## Hauptweg

`e2e/container/hauptweg.spec.ts` läuft gegen den Container in Chromium, Firefox und WebKit mit dem Profil iPad quer, in WebKit mit Touch-Eingabe. Die Lehrkraft gibt in einer eigenen Kopie alle Orte frei und legt eine Gruppe an. Die Gruppe tritt bei, lädt die Bastei für unterwegs, spielt sie offline mit allen fünf Formaten, schließt die App, öffnet sie ohne Netz wieder und gleicht danach ab, jedes Ereignis genau einmal. Freiberg und Bautzen spielt sie online, dann die finale Quest in Meißen, und reicht ihr Bild ein. Die Lehrkraft sieht Übersicht, Gruppenansicht und Kompetenzraster, ordnet eine Aufgabe ein, druckt den Gruppenbericht und gibt das Bild frei. Galeriewand und Schnittstelle zeigen es, nach dem Widerruf fehlt es überall.

## Was die Tests nicht belegen

- WebKit unter Linux mit dem Profil iPad quer ist kein Test auf iPadOS. Auf echten Geräten ist nur die Bedienung von Hand geprüft, siehe `docs/erprobung.md`.
- Ein Lauf ohne axe-Verstoß ist keine Konformität mit WCAG 2.1. Die Tests prüfen keinen Screenreader, die Selbstprüfung mit NVDA steht in `docs/barrierefreiheit.md`.
- Der Lasttest lief nur als lokaler Kurzlauf, siehe `docs/leistung.md`.
