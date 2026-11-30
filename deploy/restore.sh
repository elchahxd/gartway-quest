#!/usr/bin/env bash
# Rückspielung einer Sicherung von Gartway Quest.
#
#   deploy/restore.sh <sicherungsordner> [<neuerer sicherungsordner> ...]
#
# Aufruf im Verzeichnis mit compose.yaml. Die Datenbank muss laufen
# (docker compose up -d oder docker compose up -d db). Ablauf:
#
#   1. Rückfrage mit dem Namen der Instanz, weil ihre Datenbank ersetzt wird. Stammt ein
#      Ordner von einer anderen Instanz, sagt das Skript es dazu. Ohne Rückfrage mit
#      SICHERUNG_OHNE_RUECKFRAGE=ja, etwa in einem Prüflauf.
#   2. Prüfsummen aller angegebenen Ordner prüfen, Abzug und Löschprotokolle entschlüsseln
#      (privater Schlüssel in SICHERUNG_SCHLUESSEL, Voreinstellung ./sicherung.key).
#   3. Das Löschprotokoll der laufenden Datenbank sichern, falls die API erreichbar ist.
#      Es liegt wie die entschlüsselten Dateien in einem temporären Verzeichnis, das am
#      Ende gelöscht wird.
#   4. Oberfläche, API und Demo-Dienst anhalten, die Datenbank neu anlegen und den Abzug
#      aus dem ersten Ordner zurückspielen.
#   5. Alle Löschprotokolle einlesen und anwenden: das der laufenden Datenbank, das der
#      Sicherung und das jedes weiteren, neueren Ordners. Was nach der Sicherung gelöscht
#      wurde, bleibt damit gelöscht.
#   6. Die Dienste wieder starten, den Demo-Dienst nur, wenn er vorher lief oder
#      COMPOSE_PROFILES=demo gesetzt ist. Die API wendet das Löschprotokoll beim Start
#      noch einmal an.
#
# Einzelheiten im Betriebshandbuch, Abschnitt Sicherung und Rückspielung.
set -euo pipefail

backup=${1:?Aufruf: deploy/restore.sh <sicherungsordner> [<neuerer sicherungsordner> ...]}
identity=${SICHERUNG_SCHLUESSEL:-sicherung.key}

command -v age >/dev/null || { echo "age fehlt, etwa mit: apt install age" >&2; exit 1; }
[ -s "$identity" ] || { echo "Privater Schlüssel fehlt: $identity" >&2; exit 1; }
db=$(docker compose ps --quiet db)
[ -n "$db" ] || { echo "Die Datenbank dieser Instanz läuft nicht: docker compose up -d db" >&2; exit 1; }
project=$(docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' "$db")

# Instanz, von der ein Sicherungsordner stammt: sein Name ohne den Zeitpunkt.
source_of() { basename "$1" | sed -E 's/-[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{6}Z$//'; }

echo "Die Datenbank der Instanz $project wird durch $(basename "$backup") ersetzt." >&2
for dir in "$@"; do
  [ "$(source_of "$dir")" = "$project" ] ||
    echo "Achtung: $(basename "$dir") ist eine Sicherung der Instanz $(source_of "$dir")." >&2
done
if [ $# -gt 1 ]; then
  echo "Zusätzlich gelten die Löschprotokolle aus: $(for dir in "${@:2}"; do basename "$dir"; done | paste -sd ' ')." >&2
fi
if [ "${SICHERUNG_OHNE_RUECKFRAGE:-}" != "ja" ]; then
  printf 'Weiter? (ja/nein) ' >&2
  answer=
  read -r answer || true
  [ "$answer" = "ja" ] || { echo "Abgebrochen, nichts wurde verändert." >&2; exit 1; }
fi

started=$(date +%s%N)
umask 077
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

for dir in "$@"; do
  (cd "$dir" && sha256sum --check --quiet SHA256SUMS) || {
    echo "Prüfsummen stimmen nicht in $dir, nichts wurde verändert." >&2
    exit 1
  }
done
age --decrypt --identity "$identity" --output "$work/datenbank.dump" "$backup/datenbank.dump.age"
: > "$work/loeschprotokoll.jsonl"
for dir in "$@"; do
  age --decrypt --identity "$identity" "$dir/loeschprotokoll.jsonl.age" >> "$work/loeschprotokoll.jsonl"
done
if docker compose exec -T api node apps/api/dist/cli.js deletion-log:export - \
  > "$work/laufend.jsonl" 2>/dev/null; then
  cat "$work/laufend.jsonl" >> "$work/loeschprotokoll.jsonl"
  echo "Löschprotokoll der laufenden Instanz übernommen, Einträge: $(grep -c . "$work/laufend.jsonl" || true)." >&2
else
  echo "API nicht erreichbar, es gelten die Löschprotokolle der Sicherungen." >&2
fi

# Lief die Demo, startet sie danach wieder als Demo. Das Profil muss in
# COMPOSE_PROFILES stehen, nur so schaltet Compose auch die Demo-Anmeldung ein.
demo_running=false
if COMPOSE_PROFILES=demo docker compose ps --services --status running | grep -qx demo; then
  demo_running=true
fi
COMPOSE_PROFILES=demo docker compose stop web api demo

echo "Datenbank $project wird neu angelegt und zurückgespielt." >&2
docker compose exec -T db psql --quiet --username=gartway_quest --dbname=postgres -v ON_ERROR_STOP=1 \
  -c 'drop database if exists gartway_quest with (force)' -c 'create database gartway_quest' > /dev/null
docker compose exec -T db pg_restore --username=gartway_quest --dbname=gartway_quest \
  --no-owner --exit-on-error < "$work/datenbank.dump"
docker compose run --rm --no-deps -T api node apps/api/dist/cli.js deletion-log:apply - \
  < "$work/loeschprotokoll.jsonl"

# Sonst gilt COMPOSE_PROFILES aus .env oder der Umgebung unverändert.
if [ "$demo_running" = true ]; then
  COMPOSE_PROFILES=demo docker compose up -d --wait
else
  docker compose up -d --wait
fi
ms=$(( ($(date +%s%N) - started) / 1000000 ))
printf 'Rückspielung der Instanz %s aus %s abgeschlossen, Dauer %d,%d s.\n' "$project" "$backup" \
  $((ms / 1000)) $((ms % 1000 / 100)) >&2
