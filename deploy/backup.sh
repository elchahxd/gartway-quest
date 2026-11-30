#!/usr/bin/env bash
# Sicherung von Gartway Quest.
#
#   deploy/backup.sh <zielverzeichnis>
#
# Aufruf im Verzeichnis mit compose.yaml, während die Instanz läuft. Legt im
# Zielverzeichnis (bei Bedarf neu) einen Ordner <projekt>-<Zeitpunkt in UTC> an,
# etwa gartway-quest-2026-11-28T121212Z, mit
#
#   datenbank.dump.age         Abzug der Datenbank (pg_dump, Format custom)
#   loeschprotokoll.jsonl.age  Löschprotokoll als eigene Datei, eine Zeile JSON je Löschung
#   SHA256SUMS                 Prüfsummen beider Dateien
#
# <projekt> ist der Projektname der Instanz (COMPOSE_PROJECT_NAME, sonst gartway-quest).
# Beide Dateien sind mit age für die öffentlichen Schlüssel in SICHERUNG_EMPFAENGER
# verschlüsselt (Voreinstellung ./sicherung.pub). Der private Schlüssel liegt nicht
# auf dem Server. Danach entfernt das Skript Ordner derselben Instanz, die älter als
# SICHERUNG_TAGE Tage sind (Voreinstellung 14). Es erkennt sie am Namen
# <projekt>-20…, das Alter an der Änderungszeit. Andere Ordner im Ziel bleiben.
# Einzelheiten im Betriebshandbuch, Abschnitt Sicherung.
set -euo pipefail

target=${1:?Aufruf: deploy/backup.sh <zielverzeichnis>}
recipients=${SICHERUNG_EMPFAENGER:-sicherung.pub}
keep_days=${SICHERUNG_TAGE:-14}

command -v age >/dev/null || { echo "age fehlt, etwa mit: apt install age" >&2; exit 1; }
[ -s "$recipients" ] || {
  echo "Öffentlicher Schlüssel fehlt: $recipients (anlegen mit age-keygen, siehe Betriebshandbuch)" >&2
  exit 1
}
db=$(docker compose ps --quiet db)
[ -n "$db" ] || { echo "Die Datenbank dieser Instanz läuft nicht." >&2; exit 1; }
project=$(docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' "$db")

started=$(date +%s%N)
umask 077
dir="$target/$project-$(date -u +%Y-%m-%dT%H%M%SZ)"
echo "Sicherung der Instanz $project nach $target." >&2
mkdir -p "$dir"

docker compose exec -T db pg_dump --username=gartway_quest --dbname=gartway_quest --format=custom \
  | age --encrypt --recipients-file "$recipients" > "$dir/datenbank.dump.age"
docker compose exec -T api node apps/api/dist/cli.js deletion-log:export - \
  | age --encrypt --recipients-file "$recipients" > "$dir/loeschprotokoll.jsonl.age"
(cd "$dir" && sha256sum datenbank.dump.age loeschprotokoll.jsonl.age > SHA256SUMS)

find "$target" -mindepth 1 -maxdepth 1 -type d -name "$project-20*" \
  -mmin +$((keep_days * 24 * 60)) -exec rm -rf {} +

ms=$(( ($(date +%s%N) - started) / 1000000 ))
printf 'Sicherung der Instanz %s in %s, %s, Dauer %d,%d s.\n' "$project" "$dir" \
  "$(du -sh "$dir" | cut -f1)" $((ms / 1000)) $((ms % 1000 / 100)) >&2
