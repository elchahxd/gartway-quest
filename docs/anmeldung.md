# Anmeldung von Lehrkräften

Der Lehrkräftebereich kennt Lehrkräfte nur über ein Pseudonym ihres Identitätsanbieters. Klarnamen, E-Mail-Adressen oder Schulzugehörigkeiten nimmt die Anwendung nicht an und speichert sie nicht. Gruppengeräte melden sich nie über diesen Weg an, sie nutzen das Zugangs-Token ihrer Gruppe.

## Identitätsschicht

Die Schnittstelle `IdentityProvider` in `apps/api/src/identity/provider.ts` trennt die Anwendung vom Anbieter.

| Aufgabe         | Methode                    | Ergebnis                                                   |
| --------------- | -------------------------- | ---------------------------------------------------------- |
| Anmelden        | `signIn(request)`          | Kennung des Anbieters, Pseudonym der Lehrkraft, Rollen     |
| Rollen ableiten | `deriveRoles(claims)`      | `teacher` für den Lehrkräftebereich, sonst keine Rolle     |
| Abmelden        | `signOut(subject)`         | zentrale Abmeldung beim Anbieter, falls vorgesehen         |
| Ausfall         | `IdentityUnavailableError` | die API antwortet mit 503 und einer verständlichen Meldung |
| Abgelehnt       | `IdentityRejectedError`    | die API antwortet mit 403                                  |

Gespeichert wird in der Tabelle `teacher` nur das Paar aus Anbieter und Pseudonym (`provider`, `subject`). Die Rollen werden bei jeder Anmeldung neu abgeleitet und nicht gespeichert.

## Demo-Anmeldung

Die öffentliche Demo nutzt `DemoIdentityProvider` (`apps/api/src/identity/demo.ts`). Er prüft niemanden und vergibt je Besucherkopie ein zufälliges Pseudonym der Form `demo-<UUID>` mit der Rolle Lehrkraft. Das steht offen in der Oberfläche: Am Fuß jeder Seite des Lehrkräftebereichs nennt die Anwendung den Anbieter und den Hinweis, dass kein Identitätsanbieter angeschlossen ist. Die Schnittstelle liefert dieselbe Angabe in `session.provider` mit `verification: "demo"`.

- Ohne Anmeldung zeigt `GET /api/v1/teacher/workspace` die schreibgeschützte Beispielklasse mit erfundenen Daten.
- `POST /api/v1/teacher/sign-in` legt eine isolierte Kopie an: eigener Mandant (`workspace` der Art `visitor`), eigene Lehrkraft mit Pseudonym, neuer Klassencode, Gruppen ohne angemeldetes Gerät. Die Kopie läuft nach 24 Stunden ab.
- Neue Kopien sind je Adresse begrenzt (`VISITOR_COPIES_PER_HOUR`, Voreinstellung 5 je Stunde). Die Adresse wird dafür nur im Arbeitsspeicher gezählt und nicht gespeichert. Gleichzeitig aktive Kopien sind insgesamt begrenzt (`VISITOR_COPIES_MAX`, Voreinstellung 500).
- `POST /api/v1/teacher/sign-out` löscht eine Besucherkopie sofort mit allen Daten und vermerkt das in `deletion_log`.

## Sitzung

| Eigenschaft       | Umsetzung                                                                                                                                             | Prüfung                                                                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Serverseitig      | Tabelle `teacher_session` mit dem SHA-256-Hash des Tokens, Laufzeit bis zum Ablauf des Mandanten                                                      | `apps/api/test/teacher.test.ts`                                                                                                                  |
| Cookie            | `gq_lehrkraft` mit `HttpOnly`, `SameSite=Lax`, `Path=/api`, über HTTPS mit `Secure`                                                                   | Tests „setzt das Sitzungs-Cookie mit HttpOnly und SameSite=Lax, über HTTPS mit Secure“ und „glaubt X-Forwarded-Proto nur einem vertrauten Proxy“ |
| CSRF              | Jede ändernde Anfrage braucht den Kopf `X-CSRF-Token`. Das Merkmal wird aus dem Sitzungs-Token abgeleitet (HMAC), die Datenbank hält nur seinen Hash. | Tests „verlangt bei ändernden Anfragen das CSRF-Merkmal“ und „das CSRF-Merkmal einer Kopie gilt nicht für eine andere Sitzung“                   |
| Rechte            | Jede Änderung prüft, dass das Ziel zum Mandanten der Sitzung gehört, sonst 404. Schreibgeschützte Mandanten antworten mit 403.                        | Tests „Änderungen in Kopie A sieht weder Kopie B noch die Beispielklasse“ und „eine Sitzung auf der Beispielklasse darf nichts ändern“           |
| Anfragebegrenzung | je Route über `@fastify/rate-limit`, Anmeldung je Adresse und Stunde                                                                                  | Test „begrenzt neue Kopien je Adresse“                                                                                                           |

Ob das Cookie `Secure` trägt, richtet sich nach dem Protokoll der Anfrage. Hinter Caddy gilt dessen Angabe `X-Forwarded-Proto`, aber nur von einem vertrauten Proxy (`PROXY_HOPS`). Im Betrieb mit Domänenname leitet Caddy HTTP auf HTTPS um, das Cookie trägt dort immer `Secure`, und der Port der API ist von außen nicht erreichbar. Über reines HTTP auf `localhost`, im Schnellstart und in den End-to-End-Tests, fehlt `Secure`. Nur so speichert Safari das Cookie dort, Chromium und Firefox nähmen es auf `localhost` auch mit `Secure`.

## Ausfallverhalten

- Ist der Anbieter nicht erreichbar, scheitert nur die neue Anmeldung mit 503 und der Meldung, dass Gruppen weiterspielen und ihre Beobachtungen später abgleichen.
- Bestehende Sitzungen laufen bis zu ihrem Ablauf weiter, weil die API sie selbst prüft und den Anbieter dafür nicht braucht (Test „meldet einen nicht erreichbaren Anbieter verständlich, bestehende Sitzungen laufen weiter“).
- Gruppengeräte sind nicht betroffen. Sie spielen offline weiter und gleichen über ihr Gruppen-Token ab.

## Anschluss eines Identitätsanbieters

Ein Identitätsanbieter wird über OpenID Connect (OIDC) oder SAML 2.0 als weitere Umsetzung von `IdentityProvider` angeschlossen. Routen, Datenmodell und Oberfläche bleiben unverändert, weil sie nur Pseudonym und Rolle kennen. Dieser Abschnitt beschreibt beide Wege allgemein, ohne einen bestimmten Anbieter vorauszusetzen. Landesdienste wie Schullogin oder Vermittlungsdienste wie VIDIS sind Beispiele für Anbieter, die sich so anschließen lassen. Umgesetzt und geprüft ist bisher nur die Demo-Anmeldung.

### OpenID Connect

1. Die Anwendung wird beim Anbieter als vertrauliche Anwendung registriert, mit der Rückleitungsadresse `https://<domäne>/api/v1/teacher/oidc/callback`.
2. Ablauf nach OpenID Connect Core 1.0 mit Autorisierungscode und PKCE. Erfragt werden nur die Bereiche `openid` und die Rollenangabe des Anbieters. Bereiche für Namen oder E-Mail werden nicht erfragt.
3. `signIn` prüft das ID-Token (Signatur über die JWKS des Anbieters, `iss`, `aud`, `exp`, `nonce`) und übernimmt nur `sub` als Pseudonym. Bietet der Anbieter paarweise Kennungen an (`subject_type: pairwise`), werden diese verwendet.
4. `deriveRoles` liest die Rollenangabe aus den Claims und gibt nur bei einer Rolle für Lehrkräfte `teacher` zurück. Welcher Claim die Rolle trägt, legt der Anbieter fest und wird in der Konfiguration eingetragen.
5. Kennung des Anbieters in `teacher.provider` ist `oidc:<name>`, damit Pseudonyme verschiedener Anbieter nie zusammenfallen.

### SAML 2.0

1. Die Anwendung wird als Service Provider mit eigenen Metadaten eingetragen, der Anbieter als Identity Provider über seine Metadaten.
2. `signIn` prüft die signierte Assertion (Signatur, Zielgruppe, Gültigkeit, Wiederholungsschutz) und übernimmt eine persistente, pseudonyme NameID (`urn:oasis:names:tc:SAML:2.0:nameid-format:persistent`).
3. `deriveRoles` liest die Rolle aus dem dafür vereinbarten Attribut, etwa `eduPersonAffiliation`.

### Vermittlungsdienste

Ein Vermittlungsdienst, der Schulen verschiedener Länder anbindet, wird wie ein OIDC- oder SAML-Anbieter angeschlossen, je nachdem, welches Protokoll er anbietet. Die Anwendung braucht von ihm nur ein Pseudonym und eine Rolle. Welche Claims oder Attribute der Dienst genau liefert, ist nach seiner Spezifikation zu prüfen, bevor der Anschluss gebaut wird. Diese Prüfung ist offen.

### Konfiguration

Für einen Anbieter über OIDC oder SAML kommen Umgebungsvariablen hinzu, etwa Aussteller, Client-Kennung, Geheimnis und der Name des Rollen-Claims. Sie werden wie alle anderen beim Start mit zod geprüft. Mehrere Anbieter nebeneinander sind möglich, weil die Kennung des Anbieters Teil des Schlüssels ist.

## Stand der Prüfung

| Aussage                                       | Stand                                                                                                       |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Demo-Anmeldung, Kopien, Sitzung, CSRF, Rechte | maschinell geprüft (`apps/api/test/teacher.test.ts`, `e2e/teacher.spec.ts` in Chromium, Firefox und WebKit) |
| Anschluss eines Anbieters über OIDC oder SAML | offen, nur beschrieben                                                                                      |
| Claims und Rollen eines Vermittlungsdienstes  | offen                                                                                                       |
