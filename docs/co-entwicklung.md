# Co-Entwicklung in Workshops

Gartway Quest wird mit den Menschen weiterentwickelt, die es nutzen: Kinder und Jugendliche, Lehrkräfte, Fachleute aus Museen und Bildungsarbeit. Dieses Dokument beschreibt das Workshop-Format und die Werkzeuge, die die App dafür mitbringt. In diesem Stand liegen noch keine Ergebnisse aus Workshops vor. Der Versionsvergleich in der Werkstatt trägt deshalb die Kennzeichnung „Musterablauf“. In der Demo läuft der Werkstatt-Modus nur in Besucherkopien. Rückmeldungen und Entscheidungen verschwinden dort mit der Kopie nach 24 Stunden, den Änderungsbericht deshalb vorher herunterladen. Für echte Workshops braucht es eine Instanz mit Anmeldung über einen Identitätsanbieter (OIDC oder SAML).

## Rahmen

|              |                                                                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Anzahl       | bis zu vier Tagesworkshops                                                                                                              |
| Teilnehmende | je Workshop bis zu zehn                                                                                                                 |
| Dauer        | vier bis sechs Stunden mit Pausen                                                                                                       |
| Moderation   | zu gleichen Teilen: eine Person aus der Entwicklung, eine aus der Praxis, etwa eine Lehrkraft oder eine Person aus der Museumspädagogik |
| Arbeitsstand | Klick-Dummy für Ideen, die es noch nicht gibt, spielbarer Prototyp für alles Gebaute                                                    |
| Ergebnis     | ein kurzer Änderungsbericht je Workshop                                                                                                 |

Kinder nehmen nur mit Zustimmung der Erziehungsberechtigten teil. Es werden keine Namen notiert, weder auf Papier noch in der App.

## Arbeitsstände

**Klick-Dummy.** Für Ansichten oder Abläufe, die noch nicht gebaut sind: ausgedruckte oder am Bildschirm gezeigte Entwürfe, durch die sich die Gruppe gemeinsam tippt. Die Musterseite unter `/muster` (nur in der Entwicklung) zeigt die Bausteine der Gestaltung, aus denen sich solche Entwürfe schnell zusammensetzen lassen.

**Spielbarer Prototyp.** Die App selbst, mit einer Lerngruppe im Lehrkräftebereich und eingeschaltetem Werkstatt-Modus. Gruppen spielen auf ihren Geräten, im Klassenzimmer über die Klassenzimmer-Variante, unterwegs an den Orten.

## Ablauf je Workshop

| Schritt            | bei vier Stunden | bei sechs Stunden | Was passiert                                                                                                                                |
| ------------------ | ---------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Einstieg           | 20 Minuten       | 30 Minuten        | Ziel des Tages, Arbeitsstand, Regeln: keine Namen, alles darf kritisiert werden, nichts muss gefallen                                       |
| Spielen            | 60 Minuten       | 90 Minuten        | Gruppen spielen einen Ort oder ausgewählte Spiele                                                                                           |
| Bewerten           | 30 Minuten       | 45 Minuten        | nach jedem Spiel die Rückmeldung zum Antippen oder der Bewertungsbogen, danach gemeinsames Gespräch an der Werkstatt-Auswertung             |
| Gemeinsames Ändern | 60 Minuten       | 105 Minuten       | je Aufgabe entscheiden: beibehalten, ändern, streichen oder noch offen. Änderungen am Inhaltspaket umsetzen und als neue Version einspielen |
| Nachtest           | 40 Minuten       | 60 Minuten        | die geänderten Aufgaben noch einmal spielen und bewerten                                                                                    |
| Abschluss          | 30 Minuten       | 30 Minuten        | Änderungsbericht erzeugen, gemeinsam durchsehen, offene Punkte für den nächsten Workshop                                                    |

Die Zeiten sind Richtwerte ohne Pausen. Bei vier Stunden passen Ändern und Nachtest meist nur für Texte und Hilfen. Größere Änderungen, etwa an einem Format, nimmt die Entwicklung mit und testet sie im nächsten Workshop nach.

## Werkzeuge in der App

**Werkstatt-Modus.** Er wird in der Freigabe einer Lerngruppe eingeschaltet. Dann folgt jedem Minigame eine freiwillige, gemeinsame Rückmeldung der Gruppe: Wie viel Spaß hat es gemacht (wenig, etwas, viel)? Wie schwer war es (zu leicht, passend, zu schwer)? War klar, was zu tun ist (nein, teils, ja)? Dazu optional Stichworte aus einer festen Liste: Aufgabe unklar, zu viel Text, Bedienung hakt, Hilfe gebraucht, zu kurz, zu lang, Bild hilft, gern noch mal. Es gibt keinen Freitext. Die Gruppe kann jede Rückmeldung überspringen.

Gespeichert wird je Aufgabe mit Format und Inhaltsversion, ohne Gruppe, Rolle, Sitzung und Uhrzeit, nur mit dem Tag. Ohne Netz bleibt die Rückmeldung auf dem Gerät und geht beim nächsten Abgleich an den Server. Danach ist sie vom Gerät gelöscht. Ist der Modus aus, entsteht keine Rückmeldung, weder auf dem Gerät noch auf dem Server.

**Werkstatt-Auswertung.** Im Lehrkräftebereich unter „Werkstatt“: die Antworten je Format und je Aufgabe, getrennt nach Inhaltsversion, und je Aufgabe ein Feld für die gemeinsame Entscheidung mit der Änderung und dem geänderten Stand.

**Änderungsbericht.** „Änderungsbericht erzeugen“ liefert eine Datei als Markdown und als CSV. Je Aufgabe stehen darin Spielversion, Aufgabe, Format, Befund, Entscheidung, Änderung, geänderter Stand und Ergebnis des Nachtests. Befund und Nachtest zählen nur, was angetippt wurde. Der Nachtest vergleicht, wie viele Gruppen die Aufgabe vorher und nachher passend schwer fanden und wussten, was zu tun ist.

**Bewertungsbogen.** Für Workshops ohne Geräte gibt es unter „Werkstatt“ einen Bogen zum Drucken oder als PDF: Quest, Spielversion, ein Feld für das Datum und je Aufgabe dieselben Fragen und Stichworte zum Ankreuzen. Der Bogen hat kein Feld für Namen. Die Antworten auf Papier werden ausgezählt und in den Änderungsbericht des Workshops übernommen.

**Versionsvergleich.** Jede Änderung am Inhaltspaket bekommt eine neue Version in `quest.json` (siehe `docs/inhalte-einspielen.md`). Die Auswertung zeigt Rückmeldungen zu verschiedenen Versionen einer Aufgabe nebeneinander. Der Musterablauf in der Werkstatt zeigt den Weg an einer Aufgabe: erster Spielversuch, gemeinsame Änderung, zweiter Versuch. Seine beiden Texte sind echte Stände des Inhaltspakets, seine Zahlen sind erfunden. Er bleibt als „Musterablauf“ gekennzeichnet, bis ihn ein echter Verlauf aus einer Erprobung ersetzt.

## Versionen des Inhaltspakets

- dritte Stelle: Tippfehler und Korrekturen, die nichts an der Aufgabe ändern
- zweite Stelle: geänderte Texte, Hilfen, Rückmeldungen oder Schwierigkeit einer Aufgabe
- erste Stelle: neue oder gestrichene Aufgaben, neue Orte, geänderter Aufbau

Geräte mit einer älteren, zwischengespeicherten Fassung senden ihre Rückmeldung mit dieser älteren Version. So bleibt der Vergleich vorher und nachher sauber.

## Änderungsbericht je Workshop

Nach jedem Workshop wird der erzeugte Bericht durchgesehen und mit wenigen Zeilen ergänzt:

1. Datum, Ort und Rahmen des Workshops (Zahl der Teilnehmenden, Altersgruppe, Arbeitsstand), ohne Namen
2. der erzeugte Bericht als Tabelle
3. Ergebnisse vom Papier, falls der Bewertungsbogen genutzt wurde
4. offene Punkte für den nächsten Workshop

Der Bericht beschreibt das Spiel, nie die Teilnehmenden.
