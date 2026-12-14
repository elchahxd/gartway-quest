# Erprobung auf echten Geräten

Dieses Dokument hält fest, was auf echten Geräten geprüft ist. Was hier nicht steht, ist nicht auf Geräten geprüft. Bildschirmfotos und End-to-End-Tests unter Linux zählen nicht dazu (`docs/tests.md`).

## Bedienung von Hand

| Datum     | Gerät                 | Browser | Ablauf             | Ergebnis             |
| --------- | --------------------- | ------- | ------------------ | -------------------- |
| 7.12.2026 | iPad (10. Generation) | Safari  | Bedienung von Hand | ohne Auffälligkeiten |
| 7.12.2026 | MacBook mit M1        | Safari  | Bedienung von Hand | ohne Auffälligkeiten |
| 7.12.2026 | Google Pixel          | Chrome  | Bedienung von Hand | ohne Auffälligkeiten |

Weitere Einzelheiten sind nicht notiert: weder Systemversionen noch die besuchten Ansichten noch die Eingabearten.

## Screenreader und Kontrastdesign auf dem Prüfrechner

Selbstprüfung, gesteuert von einem Skript außerhalb des Repositorys. Ablauf und Ergebnis stehen in `docs/barrierefreiheit.md` unter „Screenreader und Kontrastdesign“.

| Datum      | Gerät                      | Browser                                 | Ablauf                                                                                 | Ergebnis                                                  |
| ---------- | -------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 14.12.2026 | Prüfrechner mit Windows 11 | Firefox und Chrome mit NVDA 2026.3.2    | Quest, Studio, Laden für unterwegs und Lehrkräftebereich, Sprachausgabe mitgeschrieben | fünf Befunde zu Ansagen und Namen, behoben und nachgehört |
| 14.12.2026 | Prüfrechner mit Windows 11 | Edge mit Kontrastdesign „Kontrast Weiß“ | erzwungene Farben, Zustände und Fokus                                                  | ohne Befund                                               |

## Noch offen

- Offline-Ablauf mit Flugmodus auf Geräten: für unterwegs laden, ohne Netz spielen, App schließen und wieder öffnen, danach abgleichen.
- Vorlesen offline auf Geräten, mit Systemstimme und mit den Aufnahmen.
- Screenreader auf Geräten: VoiceOver auf iPad und Mac, TalkBack auf Android.
- Systemversionen der Geräte und Browser bei jeder Erprobung notieren.
