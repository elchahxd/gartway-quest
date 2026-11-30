# Betrieb der Demo

Die öffentliche Demo läuft unter <https://demo-quest.gartway.de>. Der Server wird aus diesem Repository eingerichtet, mit dem Aufruf aus dem [Betriebshandbuch](betriebshandbuch.md) und `COMPOSE_PROFILES=demo` in `.env`. Was dabei für Schulen gilt, steht dort unter „Demo oder Schule“.

## Server

| Punkt          | Einrichtung                                                                                                     |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| Anbieter       | Google Cloud, Vertragspartner Google Cloud EMEA Limited ([Datenschutz-Architektur](datenschutz-architektur.md)) |
| Region         | `europe-west3`, Frankfurt am Main                                                                               |
| Maschine       | VM `e2-medium`                                                                                                  |
| Betriebssystem | Ubuntu 24.04                                                                                                    |
| Firewall       | `ufw` auf der VM                                                                                                |
| Anmeldung      | SSH nur mit Schlüssel                                                                                           |
| Sicherung      | täglich um 02:17 Uhr mit `deploy/backup.sh` nach `/var/backups/gartway-quest`                                   |
| Demo-Reset     | jede Nacht um 03:30 Uhr Europe/Berlin im Dienst `demo`                                                          |

`deploy/backup.sh` verschlüsselt jede Sicherung mit dem öffentlichen Schlüssel. Der private Schlüssel gehört nach dem [Betriebshandbuch](betriebshandbuch.md#sicherung-und-rückspielung) nicht auf den Server und kommt nur für eine Rückspielung dorthin.

## Prüfen nach einer Änderung

Von einem beliebigen Rechner:

```bash
curl -fsS https://demo-quest.gartway.de/health/ready
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' http://demo-quest.gartway.de/
curl -sSI https://demo-quest.gartway.de/ | grep -iE 'strict-transport-security|content-security-policy|x-frame-options|x-content-type-options|referrer-policy|permissions-policy|cross-origin-opener-policy|x-robots-tag'
```

Erwartet: `ok`, eine Weiterleitung auf HTTPS und die Kopfzeilen aus `deploy/Caddyfile`. Ohne Anmeldung setzt die Seite kein Cookie. Nach „Selbst ausprobieren“ im Lehrkräftebereich trägt das Cookie `gq_lehrkraft` das Attribut `Secure`.

Auf dem Server, im Verzeichnis der Instanz:

```bash
docker compose ps
docker compose exec api node apps/api/dist/cli.js demo:reset
ls -l /var/backups/gartway-quest
```

Der Reset entfernt alle Besucherkopien und spielt die Beispielklasse neu ein. Die Galeriewand zeigt danach wieder die drei Beiträge der Beispielklasse.

Der Hauptweg der Tests (`e2e/container/hauptweg.spec.ts`) prüft die Ereignisse mit `docker compose exec db psql` direkt in der Datenbank. Gegen die Demo braucht er deshalb Zugriff auf Docker des Servers unter demselben Projektnamen, etwa über SSH:

```bash
DOCKER_HOST=ssh://<benutzer>@<server> BASE_URL=https://demo-quest.gartway.de pnpm exec playwright test -c playwright.container.config.ts hauptweg
```

Er legt je Engine eine Besucherkopie an, drei der fünf, die je Adresse und Stunde erlaubt sind.
