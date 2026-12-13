# Architektur

## Bausteine

Gartway Quest besteht aus drei Programmteilen in einem pnpm-Workspace, den Inhalten und den Werkzeugen. Im Betrieb kommen PostgreSQL und Caddy dazu.

| Teil              | Ort               | Aufgabe                                                                                               |
| ----------------- | ----------------- | ----------------------------------------------------------------------------------------------------- |
| Oberfläche        | `apps/web`        | React-PWA, läuft offline, hält Spielstand und Warteschlange in IndexedDB                              |
| Schnittstelle     | `apps/api`        | Fastify mit PostgreSQL, nimmt Ereignisse an, verwaltet Lerngruppen, erzeugt Bilder                    |
| Gemeinsames Paket | `packages/shared` | zod-Schemata der Ereignisse und des Inhaltsformats, Minigame-Motor, Item-Grafiken, Collage-Renderer   |
| Inhalte           | `content/`        | Inhaltspakete als JSON mit Quellen je Sachaussage, geprüft mit `pnpm content:check`                   |
| Werkzeuge         | `tools/`          | Kartenaufbereitung, Prüfungen, Lizenzen, Icons, Aufnahmen zum Vorlesen, Lasttest, Containerprüfung    |
| Datenbank         | `compose.yaml`    | PostgreSQL 18, einziger Zustand, der gesichert werden muss                                            |
| Auslieferung      | `deploy/`         | Caddy liefert die gebaute Oberfläche aus, leitet `/api` weiter, setzt Kopfzeilen und holt Zertifikate |

Oberfläche und Schnittstelle teilen sich Schemata, Motor und Renderer über `packages/shared`. Was das Gerät prüft, prüft der Server mit demselben Code noch einmal, und ein Bild entsteht im Browser und auf dem Server aus derselben Funktion.

## Datenfluss offline und online

```mermaid
flowchart LR
  subgraph Gerät["Gerät der Gruppe"]
    UI["Oberfläche"]
    IDB[("IndexedDB<br/>Zugang, Fortschritt,<br/>Warteschlange")]
    SW["Service Worker"]
    CACHE[("Cache<br/>App-Rahmen, Inhaltspakete,<br/>Aufnahmen")]
    UI <--> IDB
    UI --> SW
    SW <--> CACHE
  end
  subgraph Server
    CADDY["Caddy"]
    API["Schnittstelle"]
    DB[("PostgreSQL")]
    CADDY --> API --> DB
  end
  LK["Lehrkräftebereich"]
  WAND["Galeriewand"]
  SW -- "App-Rahmen und Pakete,<br/>nur mit Netz" --> CADDY
  UI -- "Ereignisse, Rückmeldungen,<br/>Bildbeiträge, nur mit Netz" --> CADDY
  LK -- "Übersicht und Kanal" --> CADDY
  WAND -- "freigegebene Bilder" --> CADDY
```

| Schritt                                           | ohne Netz                                              | mit Netz                                               |
| ------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| Karte, Orte, alle Minigames einer geladenen Quest | aus dem Cache des Service Workers                      | ebenso, das Paketverzeichnis wird neu geprüft          |
| Abschluss eines Minigames                         | Fortschritt, Item und Ereignisse in IndexedDB          | ebenso, danach sofort Abgleich                         |
| Abgleich der Ereignisse                           | wartet in der Warteschlange, Probe alle 10 s           | Stapel an die Schnittstelle, genau einmal je Ereignis  |
| Sammelkiste und Vorschau im Studio                | vollständig auf dem Gerät                              | ebenso                                                 |
| Beitreten, Bildbeitrag einreichen                 | nicht möglich, die Oberfläche sagt das                 | über die Schnittstelle                                 |
| Lehrkräftebereich, Galeriewand                    | nicht möglich, die Galeriewand zeigt den letzten Stand | über die Schnittstelle, die Übersicht über einen Kanal |

Ohne beigetretene Gruppe (Schnellweg, Ausprobieren ohne Klasse) entsteht weder ein Ereignis noch eine Warteschlange. Wie das Gerät offline speichert und abgleicht, steht im Abschnitt „Offline und Ablage auf dem Gerät“, wie der Server annimmt, im Abschnitt „Abgleich“.

### Abgleich als Sequenz

```mermaid
sequenceDiagram
  participant G as Spielansicht
  participant D as IndexedDB
  participant M as SyncManager
  participant A as Schnittstelle
  participant P as PostgreSQL
  participant L as Lehrkräftebereich
  G->>D: Fortschritt, Item und Ereignisse in einer Transaktion
  G->>M: neues Ereignis
  M->>D: Warteschlange lesen
  alt ohne Netz
    M-->>M: warten, Probe alle 10 s, Abstand bis 60 s
  else mit Netz
    M->>A: POST /api/v1/groups/{id}/events, bis 200 Ereignisse, Bearer-Token
    A->>A: Zugang, Ablauf, Kernzielgruppe, Einwilligung und Freigabe prüfen
    A->>P: INSERT … ON CONFLICT DO NOTHING
    A-->>M: accepted, duplicates, discarded
    M->>D: alle drei Listen aus der Warteschlange entfernen
    A-)L: Kanal meldet „changed“
    L->>A: Gesamtstand neu laden
  end
```

Bricht die Verbindung nach dem Schreiben und vor der Antwort ab, sendet das Gerät denselben Stapel noch einmal. Die Datenbank kennt die Kennungen schon und meldet sie als `duplicates`, es entsteht kein Ereignis doppelt. Nach einer Offline-Phase entsteht genau ein E10. Antwortet der Server mit 410, entfernt das Gerät alle Daten der Gruppe.

## Grundsatz Datenschutz

Die kleinste Einheit im ganzen System ist die Gruppe. Es gibt keine Tabelle, keine Spalte und keinen Speicherort im Browser für einzelne Kinder. Lehrkräfte erscheinen nur mit dem Pseudonym ihres Identitätsanbieters. Die Tests in `apps/api/test/migrations.test.ts` prüfen maschinell, dass das Schema keine Spalten für E-Mail-Adressen, Koordinaten, Stimmen oder Kinder kennt.

## Datenmodell

```mermaid
erDiagram
  teacher ||--o{ workspace : "besitzt"
  teacher ||--o{ class_session : "leitet"
  teacher ||--o{ teacher_session : "meldet sich an"
  workspace ||--o{ class_session : "enthält"
  workspace ||--o{ teacher_session : "gilt für"
  workspace ||--o{ workshop_feedback : "sammelt"
  class_session ||--o{ group : "hat"
  class_session ||--o{ quest_release : "gibt frei"
  class_session ||--o{ group_event : "bündelt"
  class_session ||--o{ image_contribution : "bündelt"
  group ||--o{ group_event : "erzeugt"
  group ||--o{ image_contribution : "gestaltet"
  group ||--o{ group_assessment : "wird eingeordnet"
  image_contribution ||--o{ release_decision : "wird entschieden"
  teacher ||--o{ release_decision : "entscheidet"

  teacher {
    uuid id PK
    text provider
    text subject "Pseudonym des Identitätsanbieters"
    timestamptz created_at
  }
  workspace {
    uuid id PK
    workspace_kind kind "sample, visitor, school"
    boolean read_only
    uuid owner_id FK
    text gallery_key UK "Schlüssel der eigenen Galeriewand"
    timestamptz expires_at "Besucherkopien nach 24 Stunden"
  }
  class_session {
    uuid id PK
    uuid workspace_id FK
    uuid teacher_id FK
    text label
    boolean core_target_group
    timestamptz consent_confirmed_at
    text class_code UK
    boolean workshop_mode
    time_budget time_budget
    timestamptz expires_at
  }
  group {
    uuid id PK
    uuid class_session_id FK
    text name
    boolean free_name
    text figure
    text access_token_hash UK "nur SHA-256"
    timestamptz access_expires_at
  }
  quest_release {
    uuid id PK
    uuid class_session_id FK
    text quest_id
    text place_id
    boolean classroom_variant
    timestamptz revoked_at
  }
  group_event {
    uuid id PK "UUIDv7 vom Gerät"
    uuid group_id FK
    uuid class_session_id FK
    event_type type "E1 bis E10"
    text quest_id
    text place_id
    text station_id
    text task_id
    jsonb payload
    timestamptz occurred_at
  }
  image_contribution {
    uuid id PK
    uuid group_id FK
    text_array item_ids
    jsonb params
    text content_version
    int graphics_version
    int renderer_version
  }
  release_decision {
    uuid id PK
    uuid contribution_id FK
    release_decision_kind decision "released, rejected, revoked"
    uuid teacher_id FK
    timestamptz decided_at
  }
  workshop_feedback {
    uuid id PK
    uuid workspace_id FK
    text task_id
    text format
    smallint fun
    smallint difficulty
    smallint understandable
    text_array tags
    date recorded_on "nur der Tag"
  }
  group_assessment {
    uuid id PK
    uuid group_id FK
    text task_id
    competence_level level "gewählt von der Lehrkraft"
    timestamptz updated_at
  }
  deletion_log {
    uuid id PK
    deletion_entity entity
    uuid entity_id
    deletion_reason reason
    timestamptz deleted_at
  }
  teacher_session {
    text id PK "Hash des Sitzungs-Tokens"
    uuid teacher_id FK
    uuid workspace_id FK
    text csrf_token_hash
    timestamptz expires_at
  }
```

Erläuterungen zu einzelnen Tabellen:

- `workspace` trennt Mandanten. Die öffentliche Beispielklasse liegt in einem schreibgeschützten Mandanten der Art `sample`. „Selbst ausprobieren“ legt einen Mandanten der Art `visitor` an, der nach 24 Stunden abläuft.
- `group.access_token_hash` speichert nur den SHA-256-Hash des Tokens, das ein Gerät beim Beitritt erhält. Ein Gerät je Gruppe.
- `image_contribution` speichert keine Bilddatei, sondern sortierte Item-Kennungen, Reglerwerte und die Versionen von Inhalt, Grafik und Renderer. Das Bild entsteht daraus jederzeit gleich.
- `release_decision` hält jede Entscheidung fest. Es gilt die jüngste.
- `workshop_feedback` trägt weder Gruppe noch Rolle noch Lerngruppe, nur den Mandanten und den Tag.
- `deletion_log` enthält nur Art, Kennung, Grund (`teacher`, `visitor_expired`, `retention`) und Zeitpunkt einer Löschung. Die API wendet alle Einträge bei jedem Start erneut an, ebenso nach einer Wiederherstellung aus der Sicherung (siehe Löschfristen).

Die Migrationen liegen in `apps/api/drizzle/` und entstehen mit `pnpm --filter @gartway-quest/api db:generate` aus `apps/api/src/db/schema.ts`. Die API spielt sie beim Start ein, ebenso `pnpm cli migrate`.

## Ereignisse

Es gibt ausschließlich die Ereignisse E1 bis E10. Ihre Schemata stehen in `packages/shared/src/events/schema.ts`. Jedes Schema ist streng, ein zusätzliches Feld macht den ganzen Stapel ungültig. Jedes Ereignis trägt eine UUIDv7, die das Gerät erzeugt, und die Kennungen von Quest, Ort, Station und Aufgabe aus dem Inhaltspaket.

| Art | Bedeutung                                        | Nutzdaten                                                 |
| --- | ------------------------------------------------ | --------------------------------------------------------- |
| E1  | Beginn und Abschluss einer Station               | `phase`: `started` oder `completed`                       |
| E2  | Abschlussstatus je Station                       | `status`: `completed`, `aborted` oder `open`              |
| E3  | Zahl der Lösungsversuche je Aufgabe              | `attempts`                                                |
| E4  | Abfolge gewählter Lösungswege                    | `steps`: Kennungen der im Inhalt vorgesehenen Wege        |
| E5  | Abruf einer Hilfe                                | `level`: `hint`, `strong_hint` oder `solution_path`       |
| E6  | Wechsel des Vorgehens nach einem Fehlversuch     | `changed`: ja oder nein                                   |
| E7  | Summe der Eingaben je unbenannter Rollenposition | `inputs`: Summen für `navigation`, `protocol`, `research` |
| E8  | Gruppenentscheidung genutzt                      | `used`: immer `true`, keine Einzelstimmen                 |
| E9  | Aktive Bearbeitungszeit je Station               | `activeSeconds`                                           |
| E10 | Offline-Phase und Synchronisation                | `offlineFrom`, `offlineUntil`, `queuedEvents`             |

### Minigame-Motor

Jedes Format ist ein Modul in `packages/shared/src/engine/formats/` mit derselben Schnittstelle: Start, Eingabe, Weg der Eingabe, Abgabe und Bewertung. Die Module sind reine Funktionen ohne Oberfläche. Die Sitzung in `packages/shared/src/engine/session.ts` führt für alle Formate gleich Versuche, gestufte Hilfen, die Position am Gerät und die Lösungswege und liefert die Ereignisentwürfe E3 bis E8.

| Ereignis | Wann es entsteht                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------------- |
| E3       | bei der Auflösung, mit der Zahl der Versuche                                                          |
| E4       | bei der Auflösung, mit der Abfolge der genutzten Wege, bei der Schätzfrage `slider` und `number`      |
| E5       | bei jeder geöffneten Hilfe                                                                            |
| E6       | bei jedem Versuch nach einem Fehlversuch, `changed` ist wahr bei neuer Hilfe oder anderem Weg         |
| E7       | bei der Auflösung, mit der Summe der Eingaben je Position Navigation, Protokoll und Recherche         |
| E8       | bei der Auflösung, wenn die Gruppe sich vor der Abgabe geeinigt hat (Formate mit Gruppenentscheidung) |

### Formate

| Format      | Modul                 | Bedienung                                         | Wege für E4        | Gruppenentscheidung (E8) | Versuche          |
| ----------- | --------------------- | ------------------------------------------------- | ------------------ | ------------------------ | ----------------- |
| Schätzfrage | `formats/estimate.ts` | Regler oder Zahlenfeld                            | `slider`, `number` | ja                       | 3                 |
| Puzzle      | `formats/puzzle.ts`   | Teil wählen, Ziel wählen, tauschen, oder ziehen   | `select`, `drag`   | nein                     | 3                 |
| Zeitstrahl  | `formats/timeline.ts` | „nach oben“ und „nach unten“ oder ziehen am Griff | `buttons`, `drag`  | nein                     | 3                 |
| Zuordnen    | `formats/matching.ts` | erst links wählen, dann rechts, Paare lösbar      | `select`           | nein                     | 3                 |
| Dilemma     | `formats/dilemma.ts`  | Stimmen am Gerät, dann gemeinsame Wahl            | keine              | ja                       | 1, jede Wahl gilt |

- Ziehen ist immer ein zusätzlicher Weg (`apps/web/src/games/useDrag.ts`, Zeiger für Maus, Stift und Finger). Jede Aktion geht ohne Ziehen über Knöpfe und Tastatur, ohne Gesten mit mehreren Fingern.
- Nach einem Fehlversuch zeigen Puzzle, Zeitstrahl und Zuordnen, was schon stimmt, mit Haken und Text, nie nur über Farbe. Nach drei Versuchen oder auf Wunsch folgt die Auflösung. Das Item kommt in jedem Fall in die Kiste.
- Screenreader hören bei jedem Tausch, jeder Verschiebung und jedem Paar eine Ansage. Jedes Puzzleteil nennt Platz und Inhalt.
- **Stimmen beim Dilemma.** Die Stimmen liegen nur im Zustand der offenen Seite. `countsAsInput` nimmt sie aus E7 heraus, `conclude` verwirft sie mit der Auflösung. Gespeichert und gesendet wird nur E8 `used: true`. Der End-to-End-Test „beim Dilemma taucht keine Stimme in IndexedDB oder einer Anfrage auf“ durchsucht alle Speicher des Geräts und jede gesendete Anfrage nach Kennungen und Titeln der Möglichkeiten.

Ob Ereignisse entstehen, entscheidet `mayRecord` vor dem ersten Ereignis. Nur eine Gruppe einer Lerngruppe der Kernzielgruppe mit bestätigter Einwilligung und Freigabe des Ortes erzeugt welche. Sonst erzeugt die Sitzung keinen einzigen Entwurf (Test `packages/shared/test/engine.test.ts`).

### Inhaltspakete in der Oberfläche

Beim Bau schreibt ein Vite-Plugin (`apps/web/plugins/content-packages.ts`) jedes geprüfte Inhaltspaket als `pakete/<paket>-<version>.json` und ein Verzeichnis `pakete/index.json` mit Größe und SHA-256-Prüfsumme. Die Oberfläche lädt das Paket zur Laufzeit, prüft Größe, Prüfsumme und Schema und baut daraus die Minigames auf.

### Abgleich

`POST /api/v1/groups/{id}/events` nimmt bis zu 200 Ereignisse je Stapel an. Das Gerät weist sich mit dem Zugangs-Token der Gruppe aus (`Authorization: Bearer`).

1. Ist die Gruppe gelöscht oder ihr Zugang, die Lerngruppe oder der Mandant abgelaufen, antwortet die API mit 410 und legt nichts an.
2. Gehört die Lerngruppe nicht zur Kernzielgruppe oder fehlt die Bestätigung der Einwilligung, werden alle Ereignisse verworfen.
3. Ereignisse an Orten ohne gültige Freigabe werden verworfen.
4. Die übrigen Ereignisse werden in einer Anweisung mit `ON CONFLICT DO NOTHING` geschrieben.

Die Antwort nennt die Kennungen in drei Listen: `accepted` (neu angelegt), `duplicates` (schon bekannt) und `discarded` (verworfen, mit Grund). Das Gerät entfernt alle drei aus seiner Warteschlange. Derselbe Stapel kann beliebig oft und in beliebiger Reihenfolge ankommen, jedes Ereignis entsteht genau einmal (Test `apps/api/test/events.test.ts`).

### Klassenweg

Kinder geben unter `/beitreten` den Klassencode ein (`GET /api/v1/classes/{code}`), wählen ihre vorab angelegte Gruppe und eine Gruppenfigur. `POST /api/v1/classes/{code}/groups/{groupId}/join` gelingt je Gruppe nur einmal und gibt einmalig ein Zugangs-Token aus, gespeichert wird nur sein Hash. `GET /api/v1/groups/{id}/session` liefert dem Gerät Kernzielgruppe, Einwilligung und Freigaben je Ort. Freitext gibt es auf diesem Weg nicht.

### Offline und Ablage auf dem Gerät

Das Gerät einer Gruppe hält in IndexedDB (`apps/web/src/offline/store.ts`) nur Daten der Gruppe: den Zugang, den Fortschritt je Minigame mit gewonnenem Item, die Warteschlange der Ereignisse und den Stand der Stationen (Beginn, aktive Zeit). Einen Speicherort für einzelne Kinder gibt es nicht. Ohne beigetretene Gruppe („Ausprobieren ohne Klasse“) wird nichts gespeichert, und es entsteht weder ein Ereignis noch eine Warteschlange.

- **Ein Schritt, eine Transaktion.** Fortschritt, Item, Ereignisse und Stationsstand eines Abschlusses werden gemeinsam in einer Transaktion gesichert (`saveEntry`). Scheitert ein Teil, wird die Transaktion ausdrücklich abgebrochen. Was nicht gesichert ist, hält `CompletionKeeper` im Speicher, die Oberfläche nennt es und bietet „Noch einmal sichern“ an (Test `apps/web/test/offline.test.ts`).
- **Stationen.** Öffnet eine Gruppe die erste Aufgabe einer Station, entsteht E1 mit `started`. Mit dem ersten Abschluss des letzten offenen Minigames einer Station entstehen E1 mit `completed`, E2 und E9. E9 zählt nur die Zeit, in der eine Aufgabe der Station offen und die Seite sichtbar ist.
- **Abgleich.** `SyncManager` (`apps/web/src/offline/sync.ts`) sendet die Warteschlange gestapelt beim Öffnen, nach jedem neuen Ereignis, bei Netzrückkehr und über „Jetzt abgleichen“. Ein Ereignis verlässt die Warteschlange erst, wenn der Server es angenommen, als bekannt gemeldet oder verworfen hat. Bei Fehlern wächst der Abstand bis zum nächsten Versuch bis auf 60 Sekunden. Solange das Gerät offline scheint, prüft eine Probe alle 10 Sekunden, ob der Server wieder erreichbar ist. Nach einer Offline-Phase entsteht genau ein E10. Antwortet der Server mit 410, entfernt das Gerät alle Daten der Gruppe. Das gilt auch beim Öffnen ohne Netz, wenn das in der Sitzung genannte Ende des Zugangs vorbei ist. Antwortet er mit 401, etwa nachdem die Lehrkraft ein neues Gerät zugelassen hat, merkt sich das Gerät die Ablehnung (`access-revoked` in `meta`), fragt nicht weiter nach und zeigt „Neu anmelden“. Tritt es derselben Gruppe wieder bei, gehen Warteschlange und Rückmeldungen mit dem neuen Zugang an den Server. Eine andere Gruppe löscht sie, erst nach einer Rückfrage.
- **Service Worker** (`apps/web/src/sw.ts`, Workbox). Der App-Rahmen mit Schriften, Grafiken und allen Routen wird beim Installieren vollständig geladen. Navigationen fallen auf `index.html` zurück. `/api`, `/health` und `/metrics` gehen nie durch einen Cache, damit auch widerrufene Bildbeiträge sofort verschwinden. Inhaltspakete liegen in einem eigenen Cache: das Verzeichnis zuerst aus dem Netz, versionierte Pakete aus dem Cache. Eine neue Fassung wartet, bis die Gruppe „Neu laden“ wählt, bis dahin bleibt die alte nutzbar.
- **Paket nach dem ersten Besuch.** Sobald der Service Worker die Seite zum ersten Mal steuert, holt die App das Paket der Demo (unter 100 KB) noch einmal durch ihn, damit es im Cache liegt. Liegt es dort geprüft vor, zeigt das Ortsprofil gleich „Bereit für unterwegs“.
- **Für unterwegs laden.** Lädt das Questpaket vollständig mit Fortschrittsanzeige, prüft Größe und SHA-256 und legt es in den Cache. „Bereit für unterwegs“ erscheint erst, wenn der Service Worker die Seite steuert, das Paket geprüft im Cache liegt und der Service Worker bestätigt, dass jede vorab geladene Datei vorhanden ist. Danach fragt die App `navigator.storage.persist()` an und zeigt das Ergebnis, ohne darauf zu warten.
- **Aufnahmen zum Vorlesen.** Auf Geräten ohne deutsche Stimme lädt die App `/vorlesen/index.json`, das jedem Satz der Vorleseleiste eine MP3-Datei zuordnet. Wird dort Vorlesen eingeschaltet, legt sie alle Aufnahmen in den Cache `gartway-quest-vorlesen-v1`. Der Service Worker beantwortet Anfragen daraus, auch Teilanfragen (`workbox-range-requests`). Die Aufnahmen entstehen vorab mit `tools/speech/` (`docs/barrierefreiheit.md`).

### Karte und Schnellweg

- **Karte.** `/` zeigt Sachsen aus der aufbereiteten Geometrie (`apps/web/src/map/saxony-map.ts`), die vier Orte als Verweise mit Zustand. `/?ansicht=liste` zeigt dieselben Orte als Liste. Der Zustand folgt aus dem Fortschritt auf dem Gerät (`placeState` in `views/map/MapView.tsx`).
- **Schnellweg.** „An der Bastei ausprobieren“ öffnet `/ausprobieren/bastei`, die Schätzfrage ohne Klasse. Nach dem Gewinn führt „Meinen Sandstein im Bild ansehen“ nach `/ausprobieren/studio`. Auf diesem Weg entsteht weder ein Ereignis noch eine Warteschlange, und die Oberfläche fragt die Schnittstelle nicht an (End-to-End `e2e/schnellweg.spec.ts`, von Hand geprüft in Chromium, Firefox und WebKit mit iPad-Profil).
- **Seiten.** `/ueber`, `/impressum` und `/datenschutz` laden erst bei Bedarf. Jede Seite trägt `noindex` über die gemeinsame HTML-Vorlage.

### Ganze Quest

Alle drei Orte haben je fünf Minigames, eines je Format, die Albrechtsburg Meißen als finale Quest den Zeitstrahl zu Schloss und Porzellan. Nach der Auflösung der finalen Quest erscheint der Abschlussmoment mit Papierschnipseln, dem Weg „Unser Bild gestalten“ ins Studio und dem Satz, dass die Lehrkraft das Bild für die Galeriewand freigeben kann (`views/play/FinalMoment.tsx`). Der End-to-End-Test `e2e/quest.spec.ts` spielt mit einer Gruppe alle 15 Minigames und die finale Quest, prüft „5 von 5 Spielen erledigt“ je Ort, das geöffnete Studio mit allen 16 Items und acht gemeldete Stationsabschlüsse (E2) in der Datenbank.

### Sammelkiste und Gruppenfigur

- `/kiste` zeigt die Kiste der beigetretenen Gruppe als Papierkiste mit einem Fach je Ort. Gewonnene Items öffnen eine Detailansicht mit Text in der gewählten Sprachfassung und dem Spiel, das sie gebracht hat. Offene Plätze nennen das Item und das Spiel, das es bringt. Kein Zufall, keine Punkte, kein Vergleich mit anderen Gruppen.
- Die Gruppenfigur trägt freigeschaltete Ausrüstung: Hut (mit dem Bergmannshut), Seil (mit dem Kletterseil), Lampe (mit der Grubenlampe), Anhänger (mit der Porzellanschale). Die Wahl liegt in der Ablage der Gruppe auf dem Gerät und bleibt über die Quest hinaus erhalten (`apps/web/src/graphics/equipment.tsx`, Ankerpunkte in `figures.tsx`).
- Die Karte zeigt je Ort „begonnen, 2 von 5“ und auf der Lesefläche, wie viele Items in der Kiste liegen. Der Gewinn wird beim Flug in die Kiste angesagt (`role="status"`).
- End-to-End `e2e/box.spec.ts`: Minigame abschließen, Item in der Kiste, Detailansicht, Seil anziehen, neu laden, Item und Seil sind noch da, die Karte zeigt den Fortschritt.

### Ortsbestätigung

- Das Ortsprofil fragt „Seid ihr am Ort?“ (`views/place/PlaceCheck.tsx`). Die Kamera startet erst nach dem Antippen von „Kamera einschalten und QR-Code lesen“ mit Erklärung. Gelesen wird nativ über `BarcodeDetector`, wenn `getSupportedFormats()` `qr_code` enthält, sonst auf dem Gerät mit `jsqr` (`place/QrScanner.tsx`). Kamerabilder bleiben flüchtig. Nach dem Fund, beim Ausschalten und beim Verlassen der Ansicht werden alle Kameraspuren gestoppt.
- Der QR-Code am Ort enthält nur die Adresse des Ortes mit seiner Kennung (`/ort/bastei?ort=gq-bastei`). Ein Handy ohne App öffnet damit den Ort, die App nimmt die Kennung als bestätigt an.
- Der Standort ist optional. `checkLocation` vergleicht die Position einmal mit dem Umkreis des Ortes und gibt nur „im Umkreis“ oder „nicht im Umkreis“ zurück. Festgehalten wird auf dem Gerät nur, dass die Station erreicht ist und auf welchem Weg, ohne Koordinaten. Übertragen wird davon nichts, die Lehrkraft sieht den Beginn der Station wie bisher über E1.
- Verweigert die Gruppe die Kamera oder den Standort, bietet die Ansicht sofort die Klassenzimmer-Variante an und setzt den Fokus darauf. Hat die Lehrkraft den Ort mit Klassenzimmer-Variante freigegeben, entfällt die Bestätigung.
- „Ort simulieren“ ist als Demo-Funktion gekennzeichnet.
- Die Bestätigung sperrt keine Spiele, damit eine Gruppe nie an Kamera oder Standort hängen bleibt.
- Der Druckbogen `/lehrkraefte/qr-codes` zeigt die QR-Codes aller Orte als druckfertiges SVG im Format A4, zum Drucken oder Herunterladen.
- Tests: `e2e/camera-qr.spec.ts` (erzeugtes QR-Bild als Eingabe einer nachgebildeten Kamera in Chromium, danach keine laufende Kameraspur), `e2e/camera-leave.spec.ts` (Kamera aus nach dem Verlassen), `e2e/place-check.spec.ts` (Standort ohne Koordinate in Ereignissen, IndexedDB, `localStorage` und Anfragen, verweigerte Kamera, Demo-Funktion, Druckbogen) in Chromium, Firefox und WebKit.

### Collage und Bildbeiträge

Der Renderer `renderCollageSvg` in `packages/shared/src/collage/` ist eine reine Funktion. Aus der Kennung der Quest, den sortierten Items, den Reglerwerten (Anordnung, Größe in fünf Stufen, Stimmung, Startwert) und den Versionen von Inhalt, Grafik und Renderer entsteht ein kanonisches SVG mit 1.024 × 1.024 Einheiten. Zahlen werden fest auf zwei Stellen geschrieben, Zufallszahlen kommen aus dem Startwert. Dieselbe Eingabe ergibt im Browser und auf dem Server bytegleich dasselbe SVG. Das Bild enthält keine Schrift, keine Namen und keine Gruppenbezeichnung. Jede Szene hat drei Papierebenen mit Licht von links oben.

| Anordnung | Aufbau                                                                 |
| --------- | ---------------------------------------------------------------------- |
| Mosaik    | Raster aus Papierkacheln, jede leicht gedreht                          |
| Kreis     | Items auf einem Papierring, gleichmäßig verteilt                       |
| Schichten | drei Reihen wie in einem Pop-up-Buch, hinten klein, vorn groß          |
| Streuung  | frei aus dem Startwert, je Item unter 24 Kandidaten der freieste Platz |

Stimmungen sind Elbmorgen, Erzgebirgsnacht, Sandstein und Kobalt. Steigt die Grafik- oder Rendererversion, bleibt der alte Stand im Archiv (`packages/shared/src/graphics/archive.ts`), damit ein freigegebener Beitrag nach einem Inhaltsupdate unverändert ausgeliefert wird. Ein Test hält die Fingerabdrücke des aktuellen Stands fest (`packages/shared/test/collage.test.ts`).

- **Studio.** `/studio` öffnet sich für eine beigetretene Gruppe nach der finalen Quest. Die Vorschau rendert der Browser mit derselben Funktion, sie reagiert sofort und funktioniert offline. Labormessung in Playwright mit Chromium unter Linux, CPU vierfach gedrosselt, 16 Items: vom Klick bis zum gezeichneten Bild im Median 92 ms, längstens 135 ms (in der Sitzung gemessen, nicht auf echten Geräten). Der Entwurf liegt auf dem Gerät der Gruppe. `/ausprobieren/studio` zeigt einen gekennzeichneten vorbereiteten Spielstand, der nichts speichert und nichts einreicht.
- **Einreichen.** `POST /api/v1/groups/{id}/contributions` speichert nur Parameter und Versionen, mit einer Kennung vom Gerät. Ein zweites Senden ändert nichts, je Gruppe gehen höchstens drei Beiträge. `GET /api/v1/groups/{id}/contributions` nennt den Stand jedes eigenen Beitrags nach der jüngsten Entscheidung der Lehrkraft.
- **Bilder.** Der Server erzeugt das maßgebliche PNG mit 2.048 × 2.048 Pixeln über `@resvg/resvg-js` und die WebP-Vorschau mit 512 × 512 Pixeln über `@jsquash/webp` (`apps/api/src/services/collage-image.ts`). Beides ist reproduzierbar (Test `apps/api/test/contributions.test.ts`) und wird nicht gespeichert.
- **Metadaten.** `describeCollage` liefert Kennung, Zeitpunkt, die Art der Erzeugung `item-collage`, die Items, die Reglerwerte, die Versionen, Maße von Bild und Vorschau und die Lizenz CC BY-SA 4.0, ohne Gruppenbezeichnung.

## Lehrkräftebereich

Der Lehrkräftebereich liegt unter `/lehrkraefte` in derselben App, gestaltet nach „Zwei Welten“: dieselben Farben, aber ruhige Tabellen, Karten mit feinen Linien und keine Spielelemente. Die Anmeldung beschreibt `docs/anmeldung.md`.

- **Beispielklasse.** Ohne Anmeldung zeigt der Bereich die schreibgeschützte „Klasse 6b (Beispiel)“ mit erfundenen Daten (`apps/api/src/demo/sample.ts`). Ihr lässt sich nicht beitreten.
- **Besucherkopie.** „Selbst ausprobieren“ legt einen eigenen Mandanten mit einer Kopie der Beispielklasse an: neue Kennungen, neuer Klassencode, Gruppen ohne Gerät, Ereignisse und Bildbeiträge mit ihren Entscheidungen. Die Kopie läuft nach 24 Stunden ab und verschwindet sofort, wenn die Besucherin sie löscht.
- **F1 Gruppenverwaltung.** Gruppen anlegen, umbenennen, löschen, für ein neues Gerät freigeben. Namen aus der Vorschlagsliste (`GROUP_NAME_SUGGESTIONS` in `packages/shared/src/teacher/schema.ts`) gehen direkt, ein frei gewählter Name erst nach dem Hinweis, dass er keinen Namen eines Kindes enthalten darf. Die API verlangt dafür `freeNameConfirmed: true` und antwortet sonst mit 422.
- **F2 Questfreigabe.** Bezeichnung, Orte, Zeitbudget, Klassenzimmer-Variante, Werkstatt-Modus, Kernzielgruppe und die Bestätigung der Einwilligungen. Daraus entsteht der Klassencode, die Oberfläche zeigt ihn mit QR-Code (`qrcode`) und der Adresse `/beitreten?code=…`. Neben der Freigabe steht der konkrete Ablauf des gewählten Zeitbudgets aus dem Inhaltspaket, bei der Unterrichtsstunde 45 Minuten mit zehn Minuten Besprechung.
- **Freigabe der Bildbeiträge.** Freigeben, nicht freigeben und widerrufen, einzeln oder gesammelt. Jede Entscheidung ist eine neue Zeile in `release_decision`, es gilt die jüngste. Übergänge: freigeben aus jedem anderen Stand, nicht freigeben nur aus „wartet“, widerrufen nur aus „freigegeben“.
- **Inhalte in der API.** Die API liest die Inhaltspakete beim Start aus `CONTENT_DIR` (`apps/api/src/content/catalog.ts`) und prüft damit freigegebene Orte.

## Dashboard

Das Dashboard zeigt Beobachtungen auf Ebene der Gruppe und bewertet nicht. Auf jeder Ansicht steht der feste Hinweis `DASHBOARD_NOTICE`. Die Sätze entstehen als reine Funktion in `packages/shared/src/dashboard/indicators.ts`, jeder mit den Ereignisarten, aus denen er stammt.

- **F3 Laufende Übersicht** (`/lehrkraefte/klasse/:id/uebersicht`). Der Gesamtstand kommt über `GET /api/v1/teacher/classes/{id}/overview`: je Gruppe die offene Station aus E1 und E2, abgeschlossene Stationen und die letzte Aktivität, ohne Niveaustufen und ohne Standort. Ein SSE-Kanal `GET /api/v1/teacher/classes/{id}/stream` meldet mit `changed` nur, dass sich etwas geändert hat (nach angenommenen Ereignissen, Beitritten und eingereichten Bildbeiträgen, `services/live.ts`). Danach lädt die Oberfläche den Gesamtstand neu. Der Bereich „Bildbeiträge“ hört auf denselben Kanal, ein neu eingereichtes Bild erscheint dort ohne Neuladen. Nach Wiederverbindung, Rückkehr in den Tab oder Netzrückkehr lädt sie ebenfalls neu. Bricht der Kanal ab oder geht das Gerät offline, fragt sie alle fünf Sekunden nach und zeigt „zuletzt aktualisiert“. Dargestellt als ruhige Karten je Ort und als Liste aller Gruppen. Caddy komprimiert und puffert den Kanal nicht.
- **F4 Gruppenansicht** nach Teamleistung (E1, E2), Problemlösung (E3, E4, E5, E6) und Beteiligung (E7, E8). Die Zuordnung steht in `INDICATOR_EVENT_TYPES` (`packages/shared/src/dashboard/indicators.ts`). Jeder Satz nennt eine Handlung der Gruppe und seine Herkunft, etwa „Die Gruppe hat 6 Stationen begonnen und 6 abgeschlossen.“ aus E1 und E2 unter Teamleistung. Ohne Daten steht „Dazu liegt keine Beobachtung vor.“ Bearbeitungszeit (E9) und Offline-Phasen (E10) gehören zu keinem der drei Bereiche. Sie stehen getrennt darunter als „Hinweise zum Kontext“, in der Gruppenansicht wie im Gruppenbericht, und fehlen ganz, wenn es keine solchen Ereignisse gibt.
- **F5 Kompetenzraster** mit drei getrennten Spalten: Lernziel aus dem Inhaltspaket mit Stufe, Beobachtung je Aufgabe mit Herkunft, Einordnung durch die Lehrkraft. Die Einordnung wählt die Lehrkraft selbst aus der Stufenfolge, das System schlägt keine vor. Gespeichert in `group_assessment` (`PUT /api/v1/teacher/groups/{id}/assessments`), gelöscht mit der Gruppe.
- **F6 Gruppenbericht** (`/lehrkraefte/klasse/:classId/gruppe/:groupId/bericht`) als Druckansicht mit eigenem Druck-Stylesheet (A4, ohne Kopfleiste, Hinweisband und Bedienelemente): Lerngruppe, Quest mit Inhaltsstand, Datum, Demohinweis, Beobachtungen mit Herkunft, je Aufgabe Lernziel, Beobachtung und Einordnung, am Ende eine Legende der Ereignisarten. Keine Noten, keine Punkte, kein Vergleich. „Drucken oder als PDF speichern“ öffnet den Druckdialog des Browsers, ein PDF entsteht dort. Die Quest kommt mit `GET /api/v1/teacher/groups/{id}/observations` (Feld `quest`). Im Druck läuft der Bericht als Blockfluss, weil Chromium Rasterelemente über Seitengrenzen nicht sauber umbricht.
- **F7 Formulierungsentwürfe** (`packages/shared/src/dashboard/drafts.ts`). Aus der Stufe, die die Lehrkraft gewählt hat, entsteht ein Satz: Was die Gruppe auf dieser Stufe gezeigt hat, und ob das der Stufe des Lernziels entspricht, darüber hinausreicht oder darunter liegt. Ohne Einordnung kein Entwurf. Die Beobachtungen fließen nicht ein. Im Bericht steht der Entwurf als „Entwurf“ gekennzeichnet in einem Textfeld, Änderungen gelten nur für den Druck in diesem Tab und werden nicht gespeichert.
- **F8 Löschen** einer Gruppe aus der Gruppenverwaltung und der Gruppenansicht, jeweils mit Rückfrage. `DELETE /api/v1/teacher/groups/{id}` löscht in einer Transaktion die Gruppe, über Fremdschlüssel Ereignisse, Einordnungen und Bildbeiträge, und schreibt `deletion_log`. Danach meldet der Kanal der Lerngruppe eine Änderung, offene Übersichten entfernen die Gruppe ohne Neuladen.
- Tests: `apps/api/test/dashboard.test.ts` prüft die tatsächlich erzeugten Sätze für drei feste Fälle (aktive Gruppe Fischotter, zögerliche Gruppe Eisvogel, Gruppe ohne Beobachtung Wanderfalke) gegen eine Sperrliste wertender Wörter (`JUDGING_WORDS`), gegen Prozente, Noten und Plätze, dazu Übersicht, Raster, Einordnung und den Kanal. Für dieselben drei Fälle prüft er jeden Formulierungsentwurf jeder Aufgabe auf jeder Stufe gegen die Sperrliste, dazu das Löschen mit Datenbank, Löschprotokoll, Bildabruf und Kanal. `e2e/report.spec.ts` erzeugt in Chromium ein PDF aus der Druckansicht und fotografiert die Druckansicht in Firefox und WebKit, dazu Löschen mit Rückfrage und zweitem Tab. `e2e/dashboard.spec.ts` und `e2e/container/dashboard.spec.ts` (über Caddy) zeigen mit zwei Browserkontexten und einer unterbrochenen Verbindung die neue Station ohne Neuladen.

## Werkstatt-Modus

Der Werkstatt-Modus wird in der Freigabe einer Lerngruppe eingeschaltet und steht in der Sitzung des Gruppengeräts (`workshopMode`). Das Workshop-Format beschreibt `docs/co-entwicklung.md`.

- Nach jedem Minigame zeigt die Spielansicht unter dem Ergebnis eine freiwillige Rückmeldung zum Antippen: Spaß, Schwierigkeit, verständlich, je drei Antworten, dazu Stichworte aus der festen Liste in `packages/shared/src/workshop/schema.ts`. Es gibt kein Textfeld. Ohne Werkstatt-Modus wird das Feld nicht gezeigt.
- Das Gerät legt eine Rückmeldung als Eintrag `workshop/<uuid>` in `meta` ab und sendet sie beim Abgleich an `POST /api/v1/groups/{id}/workshop-feedback`. Nach der Annahme wird der Eintrag gelöscht. Die UUID ist zufällig und dient nur gegen doppeltes Senden. Ist der Modus inzwischen aus, löscht der Abgleich wartende Einträge, ohne sie zu senden.
- Die Schnittstelle prüft Token, Werkstatt-Modus und Freigabe des Ortes und speichert in `workshop_feedback` nur Mandant, Quest, Aufgabe, Format (aus dem Inhaltspaket des Servers), Inhaltsversion, die drei Antworten, die Stichworte und den Tag. Gruppe, Rolle, Sitzung und Uhrzeit kommen in der Tabelle nicht vor (Test `apps/api/test/migrations.test.ts`).
- Die Werkstatt-Auswertung (`/lehrkraefte/werkstatt`, `GET /api/v1/teacher/workshop`) zählt je Aufgabe und Inhaltsversion und je Format. Die gemeinsame Entscheidung je Aufgabe (beibehalten, ändern, streichen, noch offen) mit Änderung und geändertem Stand liegt in `workshop_decision`, eine Zeile je Mandant und Aufgabe (`PUT /api/v1/teacher/workshop/decisions`).
- `GET /api/v1/teacher/workshop/report.md` und `report.csv` erzeugen den Änderungsbericht aus Auswertung und Entscheidungen (`packages/shared/src/workshop/report.ts`). Der Befund nimmt die Rückmeldungen zum letzten Stand vor der Änderung, der Nachtest die zum geänderten Stand. Die CSV folgt RFC 4180 mit Komma, Anführungszeichen und CRLF in UTF-8.
- Der Bewertungsbogen (`/lehrkraefte/werkstatt/bogen`) ist eine Druckansicht mit Spielversion und je Aufgabe denselben Fragen zum Ankreuzen. Ein PDF entsteht über den Druckdialog des Browsers.
- Der Versionsvergleich auf der Werkstatt-Seite ist ein Musterablauf (`packages/shared/src/workshop/sample-flow.ts`). Seine beiden Texte sind die Stände 1.0.0 und 1.1.0 der Rückmeldung im Zeitstrahl an der Bastei, seine Zahlen sind erfunden. Er trägt sichtbar die Kennzeichnung „Musterablauf“.

## Löschfristen

Die Löschregel (`apps/api/src/services/retention.ts`) läuft beim Start und danach stündlich in jedem API-Prozess. Sie löscht eine Lerngruppe mit allen Gruppen, Ereignissen, Einordnungen, Freigaben und Bildbeiträgen, sobald einer von zwei Zeitpunkten erreicht ist:

- zwölf Wochen nach Abschluss der Quest, also nach `class_session.expires_at`. Die Lehrkraft setzt es mit „Quest abschließen“ (`POST /api/v1/teacher/classes/{id}/complete`) auf den Zeitpunkt des Klicks.
- das Ende des Schuljahres, in dem die Lerngruppe angelegt wurde. Voreingestellt ist der 31. Juli (`SCHOOL_YEAR_END=07-31`), gelöscht wird ab dem 1. August, 00:00 Uhr Europe/Berlin.

Ausgenommen ist die Beispielklasse. Jede Löschung steht mit Grund `retention` in `deletion_log`. Rückmeldungen und Entscheidungen der Werkstatt hängen am Mandanten und bleiben.

- **Abgeschlossene Lerngruppe.** Geräte erhalten 410 und senden nichts mehr. Ändern, Gruppen anlegen und Geräte freigeben antwortet mit 409 `quest_completed`. Gruppen löschen, Lerngruppe löschen und Bildbeiträge widerrufen bleiben möglich. Die Lerngruppenansicht nennt das Datum, an dem spätestens gelöscht wird (`deletesAt`).
- **Ende des Zugangs.** Die Sitzung eines Gerätes nennt in `accessExpiresAt` das früheste Ende aus Gruppe, Lerngruppe und Mandant. Das Gerät räumt beim Öffnen danach alles ab, auch ohne Netz.
- **Wiederherstellung.** `pnpm cli deletion-log:export <datei>` sichert das Löschprotokoll als JSON-Zeilen. Nach dem Einspielen einer Sicherung liest `pnpm cli deletion-log:apply <datei>` die gesicherten Einträge ein und wendet alle erneut an. `pnpm cli retention:apply` wendet die Löschregel sofort an.
- **Protokolle.** Docker hält je Dienst höchstens drei Dateien zu 10 MB (`compose.yaml`). Caddy schreibt keine Zugriffsprotokolle und entfernt aus Fehlereinträgen Adresse, Pfad und Kopfzeilen der Anfrage (`deploy/Caddyfile`).
- Tests: `apps/api/test/retention.test.ts` mit gestellter Uhr für beide Fristen, Gerät nach F8 und nach Ablauf, wirksames Ende des Zugangs und Wiederherstellung aus der Sicherung. `e2e/retention.spec.ts` zeigt das Aufräumen auf dem Gerät nach Ablauf ohne Netz, nach F8 und nach „Quest abschließen“. Der Köder-Test (`e2e/container/koeder.spec.ts`) sucht im laufenden Container nach Gruppenname und Lehrkraftpseudonym, siehe `docs/datenschutz-architektur.md`.

## Galeriewand

`/galerie` (öffentlich) und `/galerie?wand=<schlüssel>` (Besucherkopie) zeigen die freigegebenen Beiträge als Mosaik aus Papierrahmen für Bildschirme im Raum, ohne die Kopfleiste der App, mit „Vollbild“ (Fullscreen API, wo vorhanden). `views/gallery/GalleryWall.tsx` fragt `GET /api/v1/contributions` alle 10 Sekunden ohne Cache ab, berechnet mit `fitMosaic` die größte Kachel, bei der alle Bilder ohne Scrollen passen, und lädt je Rahmen WebP (512) oder PNG (2.048) über `srcset`. Neue Bilder senken sich ein, widerrufene verschwinden beim nächsten Abruf. Eine Live-Region meldet beides. Höchstens 48 Bilder hängen gleichzeitig.

## Offene Schnittstelle für Bildbeiträge

| Abruf                                  | Inhalt                                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------------------------- |
| `GET /api/v1/contributions`            | Liste der freigegebenen Beiträge mit Verweisen auf PNG, WebP und JSON                       |
| `GET /api/v1/contributions/{id}.png`   | maßgebliches Bild, 2.048 × 2.048 Pixel                                                      |
| `GET /api/v1/contributions/{id}.webp`  | Vorschau, 512 × 512 Pixel                                                                   |
| `GET /api/v1/contributions/{id}.json`  | Metadaten mit Art der Erzeugung `item-collage`, Items, Reglerwerten, Versionen und Lizenz   |
| `GET /api/v1/contributions/export.zip` | alle freigegebenen Beiträge als PNG und JSON mit Lizenzhinweis, bei jedem Abruf neu erzeugt |

- Ohne Freigabe oder nach Widerruf antworten alle Einzelabrufe mit 404 und `Cache-Control: no-store`. Liste und ZIP lassen den Beitrag weg.
- Bilder und Metadaten tragen `Cache-Control: no-cache` und ein ETag. Zwischenspeicher müssen vor jeder Nutzung nachfragen, ein Widerruf wirkt deshalb sofort.
- Ohne Parameter erscheinen die Beispielklasse und Schulen. Besucherkopien erscheinen nur mit dem Schlüssel ihrer eigenen Galeriewand (`?wand=<schlüssel>`), damit sich Kopien nicht gegenseitig sehen.
- Keine Antwort nennt eine Gruppe, einen Namen oder eine Lerngruppe (Test „Metadaten und Liste nennen keine Gruppe“).

## Container

`COMPOSE_PROFILES=demo docker compose up -d` startet vier Container aus `compose.yaml`. Derselbe Aufruf steht im README und im Betriebshandbuch und wird auf dem Server verwendet. Ohne Profil starten nur `db`, `api` und `web`.

| Dienst | Abbild                                           | Aufgabe                                                                                                             | Benutzer        |
| ------ | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | --------------- |
| `db`   | `postgres:18.7-alpine`                           | Datenbank, Daten im Volume `db-data`                                                                                | `postgres` (70) |
| `api`  | `gartway-quest-api` aus `Dockerfile`, Ziel `api` | prüft beim Start die Konfiguration, spielt Migrationen ein, beantwortet `/api` und `/health`                        | `node` (1000)   |
| `web`  | `gartway-quest-web` aus `Dockerfile`, Ziel `web` | Caddy mit der gebauten Oberfläche, leitet `/api` und `/health` weiter, TLS bei einem Domänennamen                   | 1000            |
| `demo` | wie `api`, nur mit Profil `demo`                 | spielt die Beispielklasse ein, entfernt stündlich abgelaufene Kopien, setzt die Demo jede Nacht um 03:30 Uhr zurück | `node` (1000)   |

- Alle Container laufen ohne Root-Rechte, mit schreibgeschütztem Dateisystem (`read_only`), ohne Linux-Capabilities und mit `no-new-privileges`. Beschreibbar sind nur Volumes und `/tmp` im Arbeitsspeicher. Caddy darf ohne Root an Port 80 und 443 binden, weil `net.ipv4.ip_unprivileged_port_start` nur im eigenen Netz-Namensraum des Containers auf 0 steht.
- `/metrics` ist nur im internen Netz erreichbar, Caddy leitet es nicht weiter.
- Caddy setzt für jede Antwort Content-Security-Policy ohne `unsafe-inline` und ohne `eval`, HSTS, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, Permissions-Policy, `Cross-Origin-Opener-Policy` und `X-Robots-Tag: noindex` und entfernt `Server`. Die Werte stehen in `apps/web/security-headers.ts`, Begründung und Bedrohungen in `docs/sicherheit.md`. Beim Bau entstehen zu jeder Datei der Oberfläche Fassungen mit Brotli und gzip (`tools/build/precompress.ts`), Caddy liefert sie mit `precompressed` aus. Dateien unter `/assets/` sind unveränderlich zwischengespeichert, `index.html`, `sw.js` und das Paketverzeichnis werden vor jeder Nutzung neu geprüft.
- `pnpm test:container` (`tools/container/durchstich.ts`) baut die Abbilder, startet mit demselben Aufruf unter eigenem Projektnamen und Port und prüft in zwei Teilen. Erst gegen die Demo: Kopfzeilen und Lizenztexte (`e2e/container/auslieferung.spec.ts`), Dashboard über Caddy, Durchstich, Köder-Test mit Übergabepaket und Sicherung mit Rückspielung (`e2e/container/sicherung.spec.ts`). Dann startet eine leere Instanz ohne Demo-Profil. Dort prüft `e2e/container/leer/zugang.spec.ts`, dass die Demo-Anmeldung auch mit Beispielklasse abgelehnt wird, `e2e/container/leer/protokolle.spec.ts`, dass Fehlereinträge von Caddy keine Anfragedaten enthalten, und `e2e/container/leer/uebergabe.spec.ts` spielt das Übergabepaket aus dem ersten Teil ein.
- Der Durchstich-Test (`e2e/container/durchstich.spec.ts`) spielt den ganzen Weg: Freigabe der Bastei in einer Kopie, Beitritt, Schätzfrage offline, Neustart der Seite ohne Netz, Abgleich mit genau einem Eintrag je Ereignis in der Datenbank, Sandstein in der Kiste, Collage aus dem vorbereiteten Finalstand, Freigabe, Abruf des PNG über `/api/v1/contributions/{id}.png` und Widerruf.

### Demo-Betrieb

Ob eine Instanz die Demo ist, entscheidet allein das Profil: `compose.yaml` setzt für API und Demo-Dienst `DEMO_LOGIN` aus `COMPOSE_PROFILES`. Ohne `DEMO_LOGIN` lehnt die API die Demo-Anmeldung mit 403 `demo_login_off` ab, auch wenn die Beispielklasse in der Datenbank steht, und der Dienst `demo` sowie `seed:demo` und `demo:reset` verweigern den Start, damit nichts davon je eine Schulinstanz zurücksetzt (Tests in `apps/api/test/teacher.test.ts` und `e2e/container/leer/zugang.spec.ts`). Der nächtliche Reset (`resetDemo` in `apps/api/src/demo/operations.ts`) entfernt alle Besucherkopien, spielt die Beispielklasse mit denselben Kennungen neu ein und wendet danach alle Einträge aus `deletion_log` erneut an. Fällig ist er zwischen 03:30 und 03:59 Uhr Europe/Berlin, einmal je Tag, auch über die Zeitumstellung (Test `apps/api/test/demo.test.ts`). `pnpm cli demo:reset` setzt sofort zurück.

## Übergabe und Sicherung

- **Übergabepaket** (`apps/api/src/services/handover.ts`, `docs/uebergabe.md`). `export:uebergabe` schreibt ein ZIP mit Inhaltspaketen im Quellformat, eigenen SVG, Item-Grafiken je Grafikstand, öffentlichen Einstellungen, freigegebenen Schulbeiträgen als PNG und JSON mit Löschdatum, Lizenzen, `manifest.json` und `SHA256SUMS`. `import:uebergabe` prüft alle Prüfsummen, rendert jeden Beitrag neu und vergleicht Byte für Byte, bevor es in einem eigenen Mandanten je Löschdatum eine Lerngruppe anlegt, die zwölf Wochen vor diesem Datum endet. So löscht die Löschregel jeden Beitrag genau an seinem Löschdatum. Die Gruppe der Beiträge hat keinen gültigen Zugang. Test `apps/api/test/handover.test.ts`.
- **Sicherung** (`deploy/backup.sh`, `deploy/restore.sh`, Betriebshandbuch). Abzug mit `pg_dump` und Löschprotokoll als eigene Datei, beide mit `age` für einen öffentlichen Schlüssel verschlüsselt, in Ordnern `<projekt>-<Zeitpunkt>` je Instanz, 14 Tage aufbewahrt. Die Rückspielung fragt mit dem Namen der Instanz nach, legt die Datenbank neu an und wendet die Löschprotokolle der laufenden Datenbank, der Sicherung und neuerer Sicherungen an, bevor die API startet.

## Betrieb

- Installation, Einstellungen, TLS, Update, Überwachung und Fehlersuche beschreibt `docs/betriebshandbuch.md`.

- `/health/live` meldet, dass der Prozess läuft. `/health/ready` prüft zusätzlich die Datenbank und antwortet sonst mit 503.
- `/metrics` liefert Zähler im Prometheus-Textformat, ohne Kennungen als Label. Caddy antwortet von außen darauf mit 404, die Zähler sind nur im internen Netz der Container abrufbar.
- Protokolle schreibt pino als JSON. Sie enthalten Methode, Routenmuster, Status und Dauer, aber weder die Adresse mit Kennungen noch Kopfzeilen, Nutzdaten, Token, Gruppennamen oder Lehrkraftpseudonyme (Test `apps/api/test/logging.test.ts`).
- Die Konfiguration kommt nur aus Umgebungsvariablen und wird beim Start mit zod geprüft. Fehlermeldungen nennen die Variable, nie ihren Wert.
- Anfragebegrenzung mit `@fastify/rate-limit` im Arbeitsspeicher. Anfragen mit Zugangs-Token zählen je Gruppe (`apps/api/src/routes/limits.ts`), Klassencode-Abfrage, Beitritt und Lehrkräftebereich je Adresse. Als Adresse gilt die Angabe der letzten `PROXY_HOPS` Proxys in `X-Forwarded-For` (Test `apps/api/test/limits.test.ts`).
- Leistung: Die Oberfläche teilt sich in Bündel je Ansicht. Karte, Spielansicht, Abschlussmoment und die Merkmale für Bewegung laden erst, wenn sie gebraucht werden, das Inhaltspaket per Preload parallel zum JavaScript. Budget, Labormessung und Lasttests in `docs/leistung.md`.
- Lizenzen: Angaben in `REUSE.toml`, Texte in `LICENSES/`, Liste der Drittkomponenten in `THIRD_PARTY_LICENSES.md`, Stückliste in `docs/sbom/`. `pnpm licenses:write` erzeugt Liste und Stückliste, `pnpm licenses:check` und `pnpm licenses:reuse` prüfen sie in jedem Lauf. Begründung der Abhängigkeiten in `docs/abhaengigkeiten.md`.
- Das OpenAPI-Dokument entsteht beim Bau aus den Schemata der Routen und liegt in `docs/openapi.json`.

## Warum eine PWA statt nativer Apps

Ausschlaggebend ist die Offline-Fähigkeit. Eine Gruppe spielt an einem Ort ohne Netz, schließt die App, öffnet sie wieder und spielt weiter. Das leistet eine PWA mit Service Worker, Cache und IndexedDB vollständig:

- **Offline nach dem ersten Laden.** Der Service Worker legt App-Rahmen, Schriften, Grafiken und Routen beim Installieren ab, „Für unterwegs laden“ dazu das geprüfte Questpaket. Danach braucht kein Spiel, keine Kiste und keine Vorschau im Studio das Netz.
- **Verlustfreier Abgleich ohne Hintergrunddienst.** Ereignisse liegen in einer Warteschlange in IndexedDB und gehen beim Öffnen, bei Netzrückkehr und nach einer Probe hinaus. Ein Abgleich im Hintergrund bei geschlossener App ist dafür nicht nötig. Den bieten nicht alle Browser an, unter iPadOS gibt es ihn nicht.
- **Ein Code für alle Geräte.** Dieselbe Anwendung läuft auf Schul-iPads, Android-Tablets, Smartphones und Rechnern im Browser oder vom Home-Bildschirm. Native Apps bräuchten zwei getrennte Codebasen, Konten in zwei App-Stores, deren Prüfung bei jedem Update und auf verwalteten Schulgeräten die Freigabe über die Geräteverwaltung.
- **Updates ohne Store.** Eine neue Fassung wartet im Service Worker, bis die Gruppe „Neu laden“ wählt. Eine laufende Quest wird nie mitten im Spiel umgestellt.

Was eine native App mehr könnte, braucht Gartway Quest nicht: Standort im Hintergrund, Benachrichtigungen, Zugriff auf Dateien. Wo Browser sich unterscheiden, gibt es einen zweiten Weg: QR-Codes liest die App mit `jsqr`, wenn `BarcodeDetector` fehlt, und Vorlesen nutzt Aufnahmen, wenn das Gerät keine deutsche Stimme hat. Browser dürfen Daten einer Website bei Speichermangel räumen. Die App fragt deshalb dauerhafte Speicherung an und gleicht bei jedem Öffnen ab, damit wenig auf dem Gerät wartet. Geprüft sind diese Wege in Chromium, Firefox und WebKit unter Linux, auf echten Geräten mit iPadOS oder Android noch nicht.

## Anmeldung über einen Identitätsanbieter

Lehrkräfte melden sich über die Schnittstelle `IdentityProvider` an, die nur ein Pseudonym und eine Rolle liefert. Angeschlossen ist die Demo-Anmeldung. Wie ein Identitätsanbieter über OpenID Connect oder SAML 2.0 angeschlossen wird, auch über einen Vermittlungsdienst, ohne Routen, Datenmodell oder Oberfläche zu ändern, beschreibt `docs/anmeldung.md`. Dieser Anschluss ist beschrieben, aber nicht umgesetzt. Kinder melden sich nie an, ihre Gruppe tritt mit Klassencode bei.

## Pflege bis 2030

| Bereich        | Was regelmäßig anfällt                                                                       | Geschätzter Aufwand    |
| -------------- | -------------------------------------------------------------------------------------------- | ---------------------- |
| Node.js        | Wechsel auf die nächste LTS-Linie vor dem Supportende am 30. April 2029                      | 0,5 Tage je Wechsel    |
| PostgreSQL     | Wechsel der Hauptversion über Sicherung und Rückspielung, geplant für die Sommerferien 2029  | 0,5 Tage je Wechsel    |
| Abhängigkeiten | Sicherheitsupdates, `pnpm audit`, danach `pnpm check` mit allen Browsern und Container       | etwa 1 Tag je Quartal  |
| Browser        | neue Fassungen von Safari, Chrome und Firefox mit `pnpm check` und auf echten Geräten prüfen | etwa 1 Tag je Halbjahr |
| Inhalte        | neue Orte oder Fassungen nach `docs/inhalte-einspielen.md`, je Sachaussage zwei Quellen      | je nach Umfang         |

Die Schätzungen setzen Kenntnis des Codes voraus und sind nicht gemessen. Die Abläufe der beiden Wechsel stehen im Betriebshandbuch (Abschnitt Supportende und geplante Upgrades), Alternativen für jede Komponente mit Aufwand für einen Austausch in `docs/abhaengigkeiten.md`. Weil die Prüfungen vollständig im Repository liegen (`pnpm check`) und keinen fremden Dienst brauchen, lässt sich jedes Update vor dem Einspielen auf einem Arbeitsrechner prüfen.

## Übernahme durch Dritte

Eine andere Stelle kann Gartway Quest ohne die bisherige Betreiberin weiterführen:

- **Software.** Quellcode unter EUPL-1.2, Inhalte und Grafiken unter CC BY-SA 4.0, Lizenz je Pfad in `REUSE.toml`, alle Drittkomponenten in `THIRD_PARTY_LICENSES.md` und als Stückliste in `docs/sbom/`.
- **Betrieb.** Das Betriebshandbuch beschreibt Installation, Einstellungen, Sicherung, Update und Fehlersuche. Ein Durchlauf ohne Kenntnis des Codes hat danach eine Instanz aufgesetzt, ein Übergabepaket eingespielt, gesichert und zurückgespielt (`docs/nachbau-probe.md`).
- **Daten.** Das Übergabepaket enthält Inhalte, Grafiken, öffentliche Einstellungen und freigegebene Bildbeiträge mit Löschdatum und Prüfsummen. Der Import in eine leere Instanz prüft jeden Beitrag Byte für Byte (`docs/uebergabe.md`, Containerprüfung `e2e/container/leer/uebergabe.spec.ts`).
- **Schnittstellen.** HTTP mit JSON nach `docs/openapi.json`, Inhaltsformat nach `docs/inhaltsformat.schema.json`, Bilder als PNG und WebP mit Metadaten in JSON.
- **Keine Bindung an Anbieter.** Im Betrieb ruft die Anwendung keinen fremden Dienst auf. Sie läuft auf jedem Linux-Server mit Docker auf x86_64 (`docs/betriebshandbuch.md`, Voraussetzungen).
- **Betreiberangaben.** Impressum und Datenschutzerklärung nennen Gartway. Wer übernimmt, ersetzt sie vor dem Bau (`docs/betriebshandbuch.md`, Abschnitt Betreiberangaben).

## Barrierefreiheit

Barrierefreiheit ist Teil des Aufbaus und kein nachträglicher Zusatz. Die Einstellungen (Vorlesen, einfache Sprache, Schrift bis 200 Prozent, hoher Kontrast, Abendstimmung, Tempo, weniger Bewegung) liegen auf dem Gerät und wirken über Attribute am Wurzelelement und Variablen des Gestaltungssystems auf jede Ansicht. Jedes Minigame hat neben dem Ziehen einen Weg über Knöpfe und Tastatur, und der Minigame-Motor kennt Ziehen nur als zusätzlichen Weg. Texte in einfacher Sprache stehen im Inhaltspaket neben der Standardfassung. Die Selbstprüfung nach WCAG 2.1 AA mit Stand je Erfolgskriterium steht in `docs/barrierefreiheit.md`. Sie ist maschinell und in der Sitzung geprüft, nicht mit Hilfsmitteln auf echten Geräten.

## Kosten

Es fallen keine Lizenzkosten an, jede Komponente steht unter einer freien Lizenz. Kosten entstehen für einen Linux-Server, einen Domänennamen und den Betrieb. Nach dem Start mit Demo-Dienst brauchen die Container zusammen etwa 165 MB Arbeitsspeicher, empfohlen sind mindestens 2 GB Arbeitsspeicher und 20 GB Platte (Betriebshandbuch, Voraussetzungen). Geprüft ist der Betrieb auf einem Rechner mit 4 vCPU. Einen kleineren Server hat diese Fassung nicht geprüft. Für den Betrieb fallen vor allem Sicherungen, Updates nach „Pflege bis 2030“ und die Freigabe der Bildbeiträge durch Lehrkräfte an.

## Schnittstelle für eine spätere Bilderzeugung (nicht umgesetzt)

In dieser Fassung entsteht jedes Bild als Item-Collage aus der reinen Funktion `renderCollageSvg`. Eine spätere Bilderzeugung, etwa mit einem Bildmodell auf einem eigenen Server, ist vorgesehen, aber nicht umgesetzt. Der Aufbau lässt Platz dafür:

- Die Metadaten jedes Beitrags nennen die Art der Erzeugung im Feld `generation`, heute immer `item-collage` (`packages/shared/src/collage/params.ts`). Ein anderer Erzeuger bekäme einen eigenen Wert und eine eigene Versionsnummer, wie heute Grafik und Renderer.
- Ein Erzeuger bekäme dieselbe Eingabe wie der Renderer: die sortierten Item-Kennungen, die Reglerwerte und die Versionen. Freitext gibt es nicht, weil Kinder nichts schreiben. Daten über die Gruppe verlassen den Server nicht.
- Die Collage bliebe der Rückfall. Ist der Erzeuger nicht erreichbar, zu langsam oder lehnt die Lehrkraft sein Bild ab, gilt das Collage-Bild aus denselben Parametern. Die Freigabe durch die Lehrkraft und der Widerruf gelten für jede Art der Erzeugung gleich.
- Weil ein Bildmodell nicht bytegleich reproduzierbar ist, müsste ein erzeugtes Bild gespeichert werden. Heute speichert die Schnittstelle nur Parameter. Speicherort, Löschfrist und Übergabe eines gespeicherten Bilds wären vor der Umsetzung festzulegen.
