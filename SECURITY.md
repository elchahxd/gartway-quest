# Sicherheitslücken melden

Wer eine Schwachstelle in Gartway Quest findet, meldet sie bitte vertraulich an **kontakt@gartway.de**, nicht in einem öffentlichen Issue.

## Was in die Meldung gehört

- betroffene Version oder Commit und, falls bekannt, die betroffene Instanz
- Beschreibung der Schwachstelle und ihrer Auswirkung
- Schritte zum Nachvollziehen, gern mit Beispielanfrage oder kurzem Skript
- ob und wie die Meldung namentlich erwähnt werden soll

Bitte keine echten Daten von Schulklassen in die Meldung kopieren. Für Versuche eignet sich eine eigene Instanz (`COMPOSE_PROFILES=demo docker compose up -d`, siehe `README.md`) oder eine Besucherkopie der Demo.

## Reaktionszeiten

| Schritt                                 | Frist                                                   |
| --------------------------------------- | ------------------------------------------------------- |
| Eingangsbestätigung                     | innerhalb von 3 Werktagen                               |
| erste Einschätzung mit Schweregrad      | innerhalb von 10 Werktagen                              |
| Behebung kritischer und hoher Lücken    | angestrebt innerhalb von 30 Tagen nach der Einschätzung |
| Behebung mittlerer und niedriger Lücken | mit der nächsten regulären Version                      |

Über den Stand der Bearbeitung gibt es mindestens alle 14 Tage eine Rückmeldung, bis die Lücke behoben ist.

## Koordinierte Offenlegung

- Die Meldung bleibt vertraulich, bis eine Fassung mit Behebung bereitsteht und Betreiberinnen bekannter Instanzen Zeit zum Aktualisieren hatten, in der Regel 14 Tage.
- Danach erscheint ein Hinweis mit Beschreibung, betroffenen Versionen, Behebung und, wenn gewünscht, dem Namen der meldenden Person.
- Gelingt keine Behebung innerhalb von 90 Tagen nach der Meldung, stimmen beide Seiten das weitere Vorgehen ab. Die meldende Person darf danach veröffentlichen.
- Wer im guten Glauben sucht, keine Daten Dritter abruft oder verändert, keine Dienste stört und die Lücke vertraulich meldet, muss keine rechtlichen Schritte von Gartway befürchten.

## Unterstützte Versionen

Sicherheitskorrekturen gibt es für die jeweils neueste Version. Derzeit ist das 0.1.x.

## Weitere Unterlagen

- `docs/sicherheit.md`: Schutzziele, Vertrauensgrenzen, Rollen, Bedrohungen mit Maßnahme und Test, bekannte Grenzen
- `docs/datenschutz-architektur.md`: welche Daten wo liegen und wann sie gelöscht werden
- `docs/betriebshandbuch.md`: Aktualisierung, Sicherung und Rückspielung einer Instanz
