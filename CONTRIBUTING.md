# Mitarbeit

Beiträge sind willkommen: Fehlerberichte, Verbesserungen an Code, Inhalten und Dokumentation. Sicherheitslücken bitte nicht öffentlich melden, sondern wie in `SECURITY.md` beschrieben.

## Einrichten

Voraussetzungen: Node.js 26 (`.nvmrc`), pnpm 12, Docker und das Werkzeug `reuse` für die Lizenzprüfung (`pipx install reuse`, unter Windows `pipx install "reuse[charset-normalizer]"`). `pnpm test:container` prüft auch Sicherung und Rückspielung mit `deploy/backup.sh` und `deploy/restore.sh` und braucht dafür `age` (`apt install age`, unter Windows `winget install FiloSottile.age`). Unter Windows startet der Test die Skripte mit der bash von Git for Windows. Die Prüfbefehle laufen unter Linux und unter Windows 11 in PowerShell oder Git Bash, `pnpm licenses:write` nur unter Linux (`docs/abhaengigkeiten.md`). Die Beispiele unten sind für die Bash geschrieben. Die Tests der Schnittstelle und die End-to-End-Tests starten PostgreSQL 18 selbst in einem Container, die Container-Prüfung baut die ganze Instanz. Außerhalb von Linux starten die End-to-End-Tests WebKit als Linux-Fassung im Abbild `mcr.microsoft.com/playwright` derselben Fassung wie `@playwright/test` (`e2e/webkit-im-container.ts`). Die WebKit-Fassungen für Windows und macOS erreichen mit der Tabulatortaste keine Links.

```bash
pnpm install
```

```bash
pnpm exec playwright install --with-deps chromium firefox webkit
```

Für `pnpm dev` braucht die Schnittstelle eine PostgreSQL-Datenbank. Eine eigene im Container:

```bash
docker run -d --name gartway-quest-dev-db -e POSTGRES_PASSWORD=entwicklung -p 127.0.0.1:5433:5432 postgres:18.7-alpine
```

```bash
export DATABASE_URL=postgres://postgres:entwicklung@127.0.0.1:5433/postgres
export DEMO_LOGIN=true
pnpm cli migrate
pnpm cli seed:demo
pnpm dev
```

`pnpm dev` startet Schnittstelle und Oberfläche mit Neuladen bei Änderungen, die Oberfläche unter http://localhost:5173. `migrate` legt die Tabellen an, `seed:demo` die Beispielklasse für die Lehrkräfteansicht. `DEMO_LOGIN=true` schaltet die Demo-Anmeldung ein, ohne sie verweigern Schnittstelle und `seed:demo` die Beispielklasse. Über reines HTTP bekommt das Cookie der Lehrkraft kein `Secure`, über HTTPS schon.

## Prüfen

```bash
pnpm check:schnell
```

Lint, Typprüfung, Einheitentests, Lizenzen, Kontraste, Inhalte, Bau und ein kurzer Hauptweg in Chromium. Vor jedem Beitrag grün.

```bash
pnpm check
```

Dazu Abdeckung der Kernmodule, alle End-to-End-Tests in Chromium, Firefox und WebKit und der Hauptweg gegen den Container. Was wo geprüft wird, steht in `docs/tests.md`.

Beide Prüfungen brauchen ein Git-Repository. REUSE und die Prüfung der Verweise richten sich nach den Dateien, die Git kennt, und lassen ignorierte Verzeichnisse wie `node_modules/` aus. In einem entpackten Stand ohne `.git` deshalb vorher `git init` und `git add -A` aufrufen.

## Regeln

- Bezeichner im Code, Tabellen und Spalten auf Englisch. Oberfläche, Inhalte, Dokumentation und Commit-Nachrichten auf Deutsch.
- Jede Entscheidung mit Folgen für Betrieb, Datenschutz oder Barrierefreiheit kommt mit Datum und Begründung nach `docs/entscheidungen.md`.
- Neue Abhängigkeiten nur mit einer der Lizenzen aus `docs/abhaengigkeiten.md`. `pnpm licenses:check` prüft das, `pnpm licenses:write` schreibt Liste und Stückliste neu.
- Jede neue Datei braucht Urheber und Lizenz. `REUSE.toml` regelt das nach Pfad, `pnpm licenses:reuse` prüft es.
- Änderungen an der Oberfläche halten WCAG 2.1 AA ein. `docs/barrierefreiheit.md` nennt die Prüfungen. Ändert sich eine Tabulatorfolge gewollt, wird sie mit `pnpm exec playwright test tabulatorfolge --update-snapshots` neu aufgezeichnet.
- Inhalte stehen in `content/` und werden mit `pnpm content:check` geprüft. Jede Sachaussage hat zwei Quellen. Wie neue Inhalte eingespielt werden, steht in `docs/inhalte-einspielen.md`.
- Ändern sich Texte des Schnellwegs oder der Bastei, die Aufnahmen zum Vorlesen erneuern (`docs/barrierefreiheit.md`, Abschnitt Vorlesen mit Aufnahmen).

## Lizenz der Beiträge

Beiträge zum Code stehen unter der EUPL-1.2, Beiträge zu Inhalten und Grafiken unter CC BY-SA 4.0, wie in `REUSE.toml` nach Pfad festgelegt.
