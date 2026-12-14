# Datenschutz-Architektur

Dieses Dokument beschreibt, welche Daten Gartway Quest verarbeitet, wo sie liegen und wann sie verschwinden. Es gilt für den Stand im Repository. Die Datenschutzerklärung der Demo (`/datenschutz`, `apps/web/src/views/info/InfoPages.tsx`) fasst dasselbe für Lehrkräfte, Eltern und Kinder zusammen.

## Rollen

| Einsatz                                                                | Verantwortlich          | Rolle von Gartway                                                                                   |
| ---------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------- |
| Öffentliche Demo unter einer Adresse von Gartway                       | Gartway als Betreiber   | Verantwortlicher nach Art. 4 Nr. 7 DSGVO. Der Hosting-Anbieter verarbeitet als Auftragsverarbeiter. |
| Schulbetrieb, die Schule oder ihr Träger betreibt die Anwendung selbst | Schule oder Schulträger | keine, Gartway hat keinen Zugriff                                                                   |
| Schulbetrieb, Gartway betreibt die Anwendung für eine Schule           | Schule oder Schulträger | Auftragsverarbeiter nach Art. 28 DSGVO, mit Vertrag, Weisungen der Schule und den Maßnahmen unten   |

**Hosting der Demo.** Die öffentliche Demo läuft bei Google Cloud in der Region `europe-west3` (Frankfurt am Main). Vertragspartner ist die Google Cloud EMEA Limited, Velasco, Clanwilliam Place, Dublin 2, Irland. Sie verarbeitet die Daten als Auftragsverarbeiter nach dem Cloud Data Processing Addendum (Art. 28 DSGVO). Eine Übermittlung an Google LLC in die USA ist nicht ausgeschlossen, sie ist über das EU-US Data Privacy Framework und Standardvertragsklauseln abgesichert. Die Datenschutzerklärung nennt das im Abschnitt „Hosting“, die Einrichtung des Servers steht in `docs/betrieb.md`. Eine Schulinstanz wählt ihren Anbieter selbst und prüft ihn für sich.

Die Beispielklasse der Demo enthält nur erfundene Daten. Eine Besucherkopie übernimmt ihre Einstellungen, auch die Bestätigung der Einwilligungen, damit sich das Dashboard ausprobieren lässt. Die Lehrkraft der Kopie sieht diese Bestätigung in der Freigabe und kann sie abwählen. Tritt ein echtes Gerät einer Kopie bei, entstehen deshalb Beobachtungen auf Ebene der Gruppe, bis die Kopie nach 24 Stunden mit allen Daten verschwindet. Die Demo ist zum Ausprobieren für Erwachsene gedacht, nicht für Klassen. Echte Klassen gehören in den Schulbetrieb. Dafür braucht es einen Identitätsanbieter über OIDC oder SAML (`docs/anmeldung.md`), die Einwilligungen der Erziehungsberechtigten für die Kernzielgruppe und im Fall der Auftragsverarbeitung einen Vertrag mit der Schule. Dieses Dokument ersetzt weder Verzeichnis von Verarbeitungstätigkeiten noch Datenschutz-Folgenabschätzung der Schule, liefert aber die Angaben dafür.

## Datenflüsse

```mermaid
flowchart LR
  subgraph Geraet[Gruppengerät]
    IDB[(IndexedDB: Zugang, Spielstand,<br/>Warteschlange, Notizen)]
    LS[(localStorage: Einstellungen)]
  end
  subgraph Lehrkraft[Browser der Lehrkraft]
    Cookie[[Cookie gq_lehrkraft]]
  end
  subgraph Server[Server des Betreibers]
    Caddy[Caddy: Auslieferung, TLS,<br/>keine Zugriffsprotokolle]
    API[API: Prüfung, Zählung,<br/>Protokoll ohne Kennungen]
    DB[(PostgreSQL)]
  end
  Galerie[Galeriewand und<br/>offene Schnittstelle]
  Geraet -- Beitritt, Ereignisse, Bildbeitrag,<br/>Werkstatt-Rückmeldung, Token im Kopf --> Caddy
  Lehrkraft -- Freigabe, Gruppen, Einordnung,<br/>Entscheidungen, Cookie --> Caddy
  Caddy --> API --> DB
  API -- nur freigegebene Bilder,<br/>ohne Gruppe --> Galerie
  Standort[Standort und Kamera] -. bleiben auf dem Gerät .-> Geraet
```

- Standort, Kamerabild und QR-Inhalt werden nur auf dem Gerät ausgewertet. Übrig bleibt dort, dass eine Station erreicht ist und auf welchem Weg. Nichts davon geht an den Server.
- Ohne Klassencode bleibt alles in der geöffneten Seite. Der Server sieht nur die Abrufe von Seiten und Inhaltspaketen.
- Mit Klassencode sendet das Gerät beim Abgleich Ereignisse E1 bis E10, aber nur, wenn die Lerngruppe Kernzielgruppe mit bestätigter Einwilligung ist. Sonst verwirft der Server sie, und das Gerät entfernt sie aus der Warteschlange.
- Die Lehrkraft sieht Beobachtungen auf Ebene der Gruppe, nie auf Ebene eines Kindes. Rollen am Gerät sind unbenannte Positionen.
- Öffentlich wird nur ein Bildbeitrag nach Freigabe durch die Lehrkraft, ohne Gruppe und ohne Namen.
- Die Anwendung lädt nichts von fremden Servern: Schriften, Bilder, Inhaltspakete und Programmteile kommen von derselben Adresse. Es gibt keine Analyse- oder Zähldienste. Vorlesen nutzt nur Stimmen auf dem Gerät.

## Gespeicherte Felder auf dem Server

Dauer „Lerngruppe“ heißt: bis zur Löschregel unten, beim Löschen einer Gruppe (F8, die Funktionen F1 bis F8 beschreibt `docs/architektur.md` im Abschnitt Lehrkräftebereich) sofort, in einer Besucherkopie spätestens nach 24 Stunden.

| Tabelle              | Feld                                                                                                                                                               | Zweck                                                                                                          | Dauer                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `teacher`            | `id`, `provider`, `subject`, `created_at`                                                                                                                          | Pseudonym des Identitätsanbieters, um Kopie oder Mandant zuzuordnen. Kein Name, keine E-Mail.                  | bis der letzte Mandant der Lehrkraft gelöscht ist        |
| `teacher_session`    | `id` (SHA-256 des Sitzungs-Tokens), `teacher_id`, `workspace_id`, `csrf_token_hash`, `created_at`, `expires_at`                                                    | serverseitige Sitzung und CSRF-Schutz                                                                          | bis zum Ablauf, höchstens bis zum Ende des Mandanten     |
| `workspace`          | `id`, `kind`, `read_only`, `owner_id`, `gallery_key`, `created_at`, `expires_at`                                                                                   | Mandant: Beispielklasse, Besucherkopie oder Schule                                                             | Besucherkopie 24 Stunden, Schule bis zur Kündigung       |
| `class_session`      | `id`, `workspace_id`, `teacher_id`, `label`, `core_target_group`, `consent_confirmed_at`, `class_code`, `workshop_mode`, `time_budget`, `created_at`, `expires_at` | Lerngruppe mit Freigabe, Klassencode und Abschluss der Quest (`expires_at`)                                    | Lerngruppe                                               |
| `quest_release`      | `id`, `class_session_id`, `quest_id`, `place_id`, `classroom_variant`, `released_at`, `revoked_at`                                                                 | welche Orte die Lerngruppe spielt                                                                              | Lerngruppe                                               |
| `group`              | `id`, `class_session_id`, `name`, `free_name`, `figure`, `access_token_hash`, `joined_at`, `access_expires_at`, `created_at`                                       | Gruppe mit Bezeichnung aus der Vorschlagsliste oder frei gewählt (mit Hinweis), Figur und Prüfwert des Zugangs | Lerngruppe                                               |
| `group_event`        | `id`, `group_id`, `class_session_id`, `type`, `quest_id`, `place_id`, `station_id`, `task_id`, `payload`, `occurred_at`, `received_at`                             | Beobachtungen E1 bis E10 auf Ebene der Gruppe, nur Kernzielgruppe mit Einwilligung                             | Lerngruppe                                               |
| `group_assessment`   | `id`, `group_id`, `task_id`, `level`, `teacher_id`, `updated_at`                                                                                                   | Einordnung der Lehrkraft je Aufgabe (F5)                                                                       | Lerngruppe                                               |
| `image_contribution` | `id`, `group_id`, `class_session_id`, `quest_id`, `item_ids`, `params`, `content_version`, `graphics_version`, `renderer_version`, `created_at`                    | Bildbeitrag als Eingabe, das Bild entsteht daraus                                                              | Lerngruppe                                               |
| `release_decision`   | `id`, `contribution_id`, `decision`, `teacher_id`, `decided_at`                                                                                                    | Freigabe, Ablehnung, Widerruf                                                                                  | mit dem Beitrag                                          |
| `workshop_feedback`  | `id`, `workspace_id`, `quest_id`, `task_id`, `format`, `content_version`, `fun`, `difficulty`, `understandable`, `tags`, `recorded_on`                             | Rückmeldung im Werkstatt-Modus, ohne Gruppe und ohne Uhrzeit                                                   | mit dem Mandanten                                        |
| `workshop_decision`  | `id`, `workspace_id`, `task_id`, `decision`, `change`, `changed_version`, `updated_at`                                                                             | gemeinsame Entscheidung zu einer Aufgabe                                                                       | mit dem Mandanten                                        |
| `deletion_log`       | `id`, `entity`, `entity_id`, `reason`, `deleted_at`                                                                                                                | Nachweis und erneutes Anwenden von Löschungen, ohne Inhalte                                                    | dauerhaft, enthält nur Art, Kennung, Grund und Zeitpunkt |

## Gespeichert auf dem Gerät

| Ort                                   | Inhalt                                                                                                                               | Dauer                                                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| IndexedDB `access`                    | Zugangs-Token und Sicht auf die Lerngruppe (Name der Gruppe, Figur, Bezeichnung der Lerngruppe, Freigaben, Ende des Zugangs)         | bis zum Ende des Zugangs, entfernt beim nächsten Öffnen danach, nach F8 oder „Quest abschließen“ beim nächsten Kontakt |
| IndexedDB `progress`                  | erledigte Aufgaben und gewonnene Items                                                                                               | wie `access`                                                                                                           |
| IndexedDB `queue`                     | noch nicht abgeglichene Ereignisse                                                                                                   | bis zum Abgleich, sonst wie `access`                                                                                   |
| IndexedDB `meta`                      | Beginn und aktive Zeit je Station, Notizen der Gruppe zu Aufgaben, wartende Werkstatt-Rückmeldungen, Zeitpunkt des letzten Abgleichs | wie `access`                                                                                                           |
| localStorage `gartway-quest.settings` | Einstellungen zur Barrierefreiheit                                                                                                   | bis die Nutzenden sie im Browser löschen                                                                               |
| Cache Storage                         | Programmteile und Inhaltspakete für den Betrieb ohne Netz                                                                            | bis zum nächsten Update                                                                                                |
| Cookie `gq_lehrkraft`                 | Sitzungs-Token der Lehrkraft, `HttpOnly`, `SameSite=Lax`, `Path=/api`, über HTTPS `Secure`                                           | bis zum Ende der Sitzung oder Kopie                                                                                    |

Gruppengeräte nutzen kein Cookie.

## Ausdrücklich nicht erfasst

- Namen, Fotos, Stimmen oder Texte von Kindern. Es gibt kein Textfeld für Kinder, auch nicht im Werkstatt-Modus.
- Standortdaten, Koordinaten, Kamerabilder, QR-Inhalte, WLAN- oder Bluetooth-Kennungen.
- Kennungen einzelner Kinder oder Rollen. Eingaben am Gerät zählen je unbenannter Position (E7).
- E-Mail-Adressen, Klarnamen und Schulzugehörigkeit von Lehrkräften.
- IP-Adressen und Gerätekennungen in Datenbank oder Protokollen. Die Anfragebegrenzung zählt Adressen höchstens eine Stunde lang im Arbeitsspeicher.
- Analyse, Reichweitenmessung, Werbung, Fingerprinting, Anfragen an fremde Server.
- Stimmungen, Noten oder Bewertungen von Kindern. Das Dashboard schlägt keine Stufe vor (`packages/shared/src/dashboard`).

Ein Test prüft, dass die Datenbank keine Spalte für Namen von Kindern, E-Mail-Adressen oder Koordinaten kennt (`apps/api/test/migrations.test.ts`).

Erfasst wird dagegen die Einordnung der Lehrkraft je Gruppe und Aufgabe (`group_assessment`, F5) und daraus der Formulierungsentwurf im Gruppenbericht (F7). Das ist eine Einschätzung der Gruppe, nicht eines Kindes. Bei kleinen Gruppen, deren Zusammensetzung die Lehrkraft kennt, lässt sie sich aber einzelnen Kindern zuordnen und ist dann ein personenbezogenes Datum. Sie unterliegt denselben Löschfristen wie die Lerngruppe, nur die Lehrkraft der Lerngruppe sieht sie, und sie erscheint weder auf dem Gruppengerät noch öffentlich noch im Übergabepaket.

## Löschfristen

| Was                           | Wann                                                                                                                         | Umsetzung                                                      |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Gruppendaten einer Lerngruppe | zwölf Wochen nach Abschluss der Quest oder zum Ende des Schuljahres, in dem sie angelegt wurde, je nachdem, was früher kommt | `apps/api/src/services/retention.ts`, stündlich im API-Prozess |
| eine Gruppe (F8)              | sofort auf Wunsch der Lehrkraft                                                                                              | `removeGroup`, Eintrag in `deletion_log`                       |
| Besucherkopie                 | 24 Stunden nach Anlage oder sofort mit „Kopie jetzt löschen“                                                                 | Demo-Dienst stündlich, `deleteWorkspace`                       |
| Beispielklasse                | jede Nacht um 03:30 Uhr neu eingespielt                                                                                      | Demo-Dienst                                                    |
| Daten auf dem Gerät           | beim nächsten Öffnen nach Ablauf des Zugangs, beim nächsten Kontakt nach F8 oder Abschluss                                   | `GroupProvider`, `SyncManager`                                 |
| Protokolle                    | je Dienst höchstens drei Dateien zu 10 MB, danach überschrieben                                                              | `logging` in `compose.yaml`                                    |
| Sicherungen                   | 14 Tage, bei täglicher Sicherung höchstens 15, verschlüsselt                                                                 | `deploy/backup.sh` (`SICHERUNG_TAGE`)                          |
| Übergabepaket                 | für die Übergabe gedacht, danach zu löschen. Jeder Beitrag trägt sein Löschdatum, die neue Instanz löscht ihn an diesem Tag  | `docs/uebergabe.md`                                            |

**Abschluss der Quest.** Eine Lerngruppe endet mit „Quest abschließen“ im Lehrkräftebereich oder mit ihrem Ablaufdatum. Danach nimmt der Server von ihren Geräten nichts mehr an (410), auch keine ausstehenden Ereignisse, Bilder oder Rückmeldungen. Ändern lässt sich die Lerngruppe nicht mehr, löschen und widerrufen weiterhin. Der Lehrkräftebereich nennt je Lerngruppe das Löschdatum.

**Schuljahresende.** Das Schuljahr endet am Tag `SCHOOL_YEAR_END` (Voreinstellung `07-31`), gelöscht wird ab Mitternacht des Folgetages in Europe/Berlin. Der Lauf ist idempotent und vermerkt jede Löschung in `deletion_log` mit dem Grund `retention`. Er läuft beim Start und danach stündlich, sofort auch über `pnpm cli retention:apply`. Die Beispielklasse ist ausgenommen.

**Wiederherstellung aus der Sicherung.** `deploy/backup.sh` legt mit jeder Sicherung das Löschprotokoll als eigene, verschlüsselte Datei neben den Abzug. `deploy/restore.sh` sichert vor der Rückspielung das Löschprotokoll der laufenden Datenbank, spielt den Abzug zurück, liest das laufende Protokoll, das der Sicherung und die jedes angegebenen neueren Sicherungsordners ein und wendet alle an, bevor die API wieder startet. Zusätzlich wendet die API beim Start alle Einträge aus `deletion_log` an. Grenze: Geht die Datenbank ganz verloren, sind Löschungen seit der jüngsten Sicherung nicht bekannt. Jede Sicherung entfernt Sicherungen, die älter als 14 Tage sind. Bei täglicher Sicherung stehen gelöschte Daten damit höchstens 15 Tage in einer Sicherung und kommen bei einer Rückspielung nicht zurück (Betriebshandbuch, Abschnitt Sicherung und Rückspielung).

Belegt durch `apps/api/test/retention.test.ts` (beide Regeln mit gestellter Uhr, F8 mit ausstehenden Daten, Wiederherstellung), `e2e/retention.spec.ts` (Gerät nach Ablauf ohne Netz, nach F8, nach „Quest abschließen“) und `e2e/container/sicherung.spec.ts` (Sicherung mit `backup.sh`, danach Löschung einer Gruppe, Rückspielung mit `restore.sh`, die Gruppe bleibt gelöscht).

## Protokolle

| Quelle           | Inhalt                                                                                                                                                                                                                                                                                                                                                                             | Nicht enthalten                                                                                                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API (pino, JSON) | Zeitpunkt, Stufe, Methode, Routenmuster wie `/api/v1/groups/:id/events`, Status, Dauer, bei Fehlern ab 500 die feste Meldung „Anfrage gescheitert“ mit Art, Fehlercode (bei der Datenbank der SQLSTATE) und Routenmuster, bei einer abgebrochenen Datenbankverbindung „Datenbankverbindung unterbrochen“ mit Fehlercode                                                            | Adresse mit Kennungen, IP-Adresse, Kopfzeilen, Nutzdaten, Token, Gruppennamen, Pseudonyme, Klassencodes, Meldung und Ursache eines Fehlers, SQL, Parameter, Verbindungsparameter |
| Caddy            | Start- und Zertifikatsmeldungen, bei Fehlern ab 500 Zeitpunkt, Methode, Host, Status und Ursache                                                                                                                                                                                                                                                                                   | Zugriffsprotokolle (nicht eingeschaltet), IP-Adresse, Port, Pfad, Kopfzeilen                                                                                                     |
| PostgreSQL       | Start, Prüfpunkte, Fehler. Die API sendet Werte nur als Parameter, sie erscheinen nicht im Text einer Anweisung. Eine Verletzung eines eindeutigen Schlüssels nennt dessen Wert. Kein eindeutiger Schlüssel enthält einen Gruppennamen, und der Schlüssel aus Anbieter und Pseudonym kann bei der Demo-Anmeldung nicht verletzt werden, weil jedes Pseudonym neu und zufällig ist. | Gruppennamen, Nutzdaten                                                                                                                                                          |
| Demo-Dienst      | Zahl entfernter Kopien und erneut angewandter Löschungen, bei Fehlern „Demo-Dienst gescheitert“ mit Fehlercode, als JSON-Zeilen wie die API                                                                                                                                                                                                                                        | Kennungen                                                                                                                                                                        |

**Fehlerweg.** Scheitert eine Anfrage mit Status ab 500, bekommt der Client nur „Auf dem Server ist ein Fehler aufgetreten.“ Ins Protokoll schreibt die API die feste Meldung „Anfrage gescheitert“ mit Routenmuster, Art und Fehlercode. Meldung und Ursache eines Fehlers verwirft der Serialisierer grundsätzlich (`apps/api/src/logging.ts`), denn drizzle hängt an die Meldung einer gescheiterten Anfrage SQL und Parameter, darunter Gruppennamen, Klassencodes und Kennungen. Ebenso melden Löschregel und Demo-Dienst einen Fehler im Hintergrund nur als „Löschregel gescheitert“ bzw. „Demo-Dienst gescheitert“ mit Fehlercode. Bricht die Datenbank eine ruhende Verbindung ab, etwa bei einem Neustart, schreiben API und Demo-Dienst eine JSON-Zeile „Datenbankverbindung unterbrochen“ mit Fehlercode und bauen für die nächste Anfrage eine neue Verbindung auf, statt sich zu beenden (`apps/api/src/db/client.ts`).

`apps/api/test/logging.test.ts` prüft die API-Protokolle, auch bei einem erzwungenen Datenbankfehler mit Köderwert beim Anlegen und Umbenennen einer Gruppe und bei einer abgebrochenen Verbindung. `apps/api/test/retention.test.ts` und `apps/api/test/demo.test.ts` prüfen die Fehler im Hintergrund. Der Köder-Test unten prüft alle Protokolle der Container, auch nach einem Fehler mit Status 500 und nach `pg_terminate_backend`. Danach laufen API und Demo-Dienst ohne Neustart weiter, und beide schreiben nur JSON-Zeilen. Ohne eigene Einstellung hängt Caddy an jeden Fehlereintrag ab Status 500 die Anfrage mit IP-Adresse, Port, Pfad und Kopfzeilen. `deploy/Caddyfile` entfernt diese Felder (`log default` mit `format filter`), `e2e/container/leer/protokolle.spec.ts` erzwingt einen solchen Fehler und prüft das Protokoll.

## Technische und organisatorische Maßnahmen

| Bereich           | Maßnahme                                                                                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Datensparsamkeit  | nur Gruppe statt Kind, unbenannte Rollen, keine Freitexte für Kinder, Standort bleibt auf dem Gerät, Ereignisse nur für die Kernzielgruppe mit Einwilligung                               |
| Pseudonymisierung | Lehrkräfte nur als Pseudonym des Identitätsanbieters, Gruppen mit Bezeichnungen aus einer Vorschlagsliste                                                                                 |
| Vertraulichkeit   | TLS über Caddy, Token nur als SHA-256-Hash gespeichert, Sitzungs-Cookie `HttpOnly`, `SameSite=Lax`, über HTTPS `Secure`, CSRF-Merkmal je Sitzung, Trennung der Mandanten in jeder Abfrage |
| Integrität        | strenge Schemata (zod) an jeder Schnittstelle, Ereignisse genau einmal (`ON CONFLICT DO NOTHING`), Migrationen versioniert                                                                |
| Verfügbarkeit     | Offline-Betrieb auf dem Gerät, Gesundheitsprüfungen, Neustart der Container, Sicherung und Rückspielung (Betriebshandbuch)                                                                |
| Löschung          | Löschregel im API-Prozess, F8 sofort, Löschprotokoll mit erneutem Anwenden nach Wiederherstellung, Aufräumen auf dem Gerät                                                                |
| Härtung           | Container ohne Root, schreibgeschütztes Dateisystem, keine Capabilities, `no-new-privileges`, `/metrics` nur im internen Netz, Anfragebegrenzung je Route                                 |
| Transparenz       | Herkunft jeder Aussage im Dashboard, Datenschutzerklärung, offene Dokumentation der Felder in diesem Dokument                                                                             |
| Prüfung           | Köder-Test im Container, Tests für Protokolle, Spalten, Löschregeln und Widerruf                                                                                                          |

## Köder-Test

Der Köder-Test (`e2e/container/koeder.spec.ts`, Teil von `pnpm test:container`) vergibt eindeutige Köderwerte als frei gewählten Gruppennamen und liest das zufällige Pseudonym der Lehrkraft aus. Die Gruppe spielt die Quest, reicht ein Bild ein, gibt Werkstatt-Rückmeldungen, die Lehrkraft gibt das Bild frei. Danach durchsucht der Lauf nach beiden Werten:

- die Protokolle aller Container (API, Caddy, Datenbank, Demo-Dienst),
- die Antworten der Schnittstelle bei Fehlern,
- die Bildbeitrags-Schnittstelle: Liste, Metadaten, PNG, WebP und ZIP,
- den Änderungsbericht der Werkstatt als Markdown und CSV,
- das Übergabepaket, jede Datei einzeln entpackt,
- einen Abzug der Datenbank ohne die Tabellen `group` und `teacher`.

ZIP-Dateien durchsucht der Test als Ganzes und jeden Eintrag entpackt, weil komprimierte Einträge einen Köder sonst verbergen würden. Für das Übergabepaket wird die Kopie vorher zur Schule, weil Besucherkopien nicht hineingehören.

Erwartet wird kein Treffer. Wo der Wert stehen darf (in `group` und `teacher` und in den Ansichten der Lehrkraft), prüft der Test, dass er dort tatsächlich ankam und dass die Suche ihn dort findet. So bedeutet ein leerer Fund nicht nur, dass der Köder nie gespeichert wurde oder die Suche nichts findet. Die Läufe vom 28. November 2026, mit und ohne Übergabepaket, fanden keinen Treffer.

## Bildbeiträge, Freigabe und Widerruf

Eine Gruppe reicht im Studio ein Bild ein. Gespeichert werden nur die Eingabe des Bildes (Items, Reglerwerte, Startwert) und die Versionen von Inhalt, Grafik und Renderer, dazu die Gruppe und die Lerngruppe. Das Bild selbst entsteht bei jedem Abruf neu aus dieser Eingabe und wird nicht als Datei abgelegt. Es enthält keine Namen, keine Freitexte und keine Fotos.

Öffentlich sichtbar ist ein Beitrag erst nach der Freigabe durch die Lehrkraft. Es gilt die jüngste Entscheidung (`release_decision`). Öffentlich sind dann:

| Ort                                    | Inhalt                                                     |
| -------------------------------------- | ---------------------------------------------------------- |
| `GET /api/v1/contributions`            | Liste mit Kennung, Quest, Zeitpunkten, Items und Verweisen |
| `GET /api/v1/contributions/{id}.png`   | Bild mit 2.048 × 2.048 Pixeln                              |
| `GET /api/v1/contributions/{id}.webp`  | Vorschau mit 512 × 512 Pixeln                              |
| `GET /api/v1/contributions/{id}.json`  | Metadaten ohne Gruppe und ohne Namen                       |
| `GET /api/v1/contributions/export.zip` | alle freigegebenen Beiträge, bei jedem Abruf neu erzeugt   |
| `/galerie`                             | Galeriewand, fragt alle 10 Sekunden die Liste neu ab       |

Beiträge aus Besucherkopien erscheinen nur über den Schlüssel ihrer Galeriewand (`?wand=`), nie in der allgemeinen Liste.

### Was ein Widerruf bewirkt

Nach einem Widerruf antworten Einzelabruf (PNG, WebP, JSON) sofort mit 404, die Liste nennt den Beitrag nicht mehr, ein neu erzeugtes ZIP enthält ihn nicht, und die Galeriewand nimmt das Bild beim nächsten Abruf ab, spätestens nach 10 Sekunden und ohne Neuladen.

Damit Zwischenspeicher einen widerrufenen Beitrag nicht weiter ausliefern, setzt die API diese Kopfzeilen:

| Antwort                                                  | `Cache-Control`       | Wirkung                                                                                 |
| -------------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------- |
| Liste                                                    | `no-cache`            | darf gespeichert, muss aber vor jeder Nutzung beim Server bestätigt werden              |
| Bild und Metadaten eines freigegebenen Beitrags          | `no-cache` mit `ETag` | Browser und Proxys fragen vor jeder Nutzung nach. Nach dem Widerruf kommt 404 statt 304 |
| 404 eines nicht freigegebenen oder widerrufenen Beitrags | `no-store`            | wird nirgends gespeichert, auch nicht als „nicht gefunden“                              |
| ZIP                                                      | `no-store`            | jede Fassung entsteht neu und wird nicht gespeichert                                    |

Der Service Worker der App leitet alles unter `/api` ohne eigenen Zwischenspeicher an das Netz weiter. Caddy reicht die Kopfzeilen unverändert durch. Belegt durch `apps/api/test/teacher.test.ts` (Schnittstelle für Bildbeiträge), `e2e/gallery.spec.ts` (Wand, Liste, Einzelabruf, ZIP) und `e2e/container/durchstich.spec.ts` (über Caddy, auch mit `If-None-Match`).

### Grenze: Kopien außerhalb der Anwendung

Ein Widerruf wirkt nur auf das, was Gartway Quest ausliefert. Wer ein Bild, die Metadaten oder das ZIP vor dem Widerruf heruntergeladen, gespeichert, ausgedruckt oder fotografiert hat, behält diese Kopie. Das gilt auch für Zwischenspeicher, die sich nicht an `Cache-Control` halten, und für Bildschirmfotos der Galeriewand. Gartway Quest kann solche Kopien weder finden noch löschen. Bild, Metadaten und Liste enthalten keine Namen, keine Fotos, keine Freitexte und keine Gruppenbezeichnung (`apps/api/test/teacher.test.ts`, „Metadaten und Liste nennen keine Gruppe“). Die Lehrkraft entscheidet vor der Freigabe, ob ein Bild öffentlich werden soll.

## Werkstatt-Modus

Rückmeldungen aus dem Werkstatt-Modus beschreiben das Spiel, nicht die Gruppe. Deshalb gilt:

| Wo                                        | Was liegt dort                                                                                          | Was nicht                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Gerät, IndexedDB `meta`, bis zum Abgleich | Aufgabe, Quest, Inhaltsversion, drei Antworten von 1 bis 3, Stichworte aus fester Liste, zufällige UUID | Gruppe, Rolle, Figur, Uhrzeit, Freitext     |
| Anfrage an die Schnittstelle              | dieselben Felder. Gruppe und Token stehen nur in Adresse und Kopfzeile, um das Gerät zu prüfen          |                                             |
| Datenbank, `workshop_feedback`            | Mandant, Aufgabe, Format, Inhaltsversion, Antworten, Stichworte, Tag                                    | Gruppe, Lerngruppe, Rolle, Sitzung, Uhrzeit |
| Änderungsbericht                          | Zählungen je Aufgabe und Version, Entscheidung, Änderung                                                | Gruppe, Namen                               |

- Ist der Werkstatt-Modus aus, zeigt das Gerät kein Feld, legt nichts in IndexedDB ab und sendet keine Anfrage (Test `e2e/workshop.spec.ts`). Die Schnittstelle lehnt Rückmeldungen dann mit 403 ab.
- Die Rückmeldung ist freiwillig und lässt sich überspringen. Es gibt kein Textfeld, in dem Namen oder Aussagen über Kinder landen könnten.
- Weil eine Rückmeldung keine Gruppe kennt, verschwindet sie nicht, wenn eine Gruppe gelöscht wird. Sie wird mit dem Mandanten gelöscht, also mit einer Besucherkopie nach 24 Stunden oder beim Löschen der Kopie.
- Wenige Rückmeldungen am selben Tag lassen sich in einer kleinen Lerngruppe trotzdem einer Gruppe zuordnen, wenn jemand weiß, wer wann gespielt hat. Deshalb speichert der Server keine Uhrzeit, und die Auswertung zeigt nur Summen je Aufgabe.
- Der gedruckte Bewertungsbogen hat kein Feld für Namen. Seine Antworten werden ausgezählt und nicht in die App eingetragen.
