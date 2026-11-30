# Herkunft und Lizenz der Kartendaten

Die Sachsen-Karte entsteht aus Natural Earth, einem gemeinfreien Kartendatensatz ([Nutzungsbedingungen](https://www.naturalearthdata.com/about/terms-of-use/)). Eine Namensnennung ist nicht vorgeschrieben, sie steht hier trotzdem.

| Angabe   | Wert                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------- |
| Quelle   | Repository `nvkelso/natural-earth-vector` auf GitHub                                                    |
| Version  | Tag `v5.1.2`                                                                                            |
| Maßstab  | 1:10 Millionen                                                                                          |
| Lizenz   | gemeinfrei (Public Domain)                                                                              |
| Werkzeug | `tools/map/prepare.ts`                                                                                  |
| Ergebnis | `apps/web/src/map/saxony-map.ts` (Geometrie) und `apps/web/src/map/saxony.svg` (gestaltete Einzeldatei) |

## Verwendete Dateien und Prüfsummen (SHA-256)

| Datei                                             | Prüfsumme                                                          | Verwendung                                                      |
| ------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------- |
| `geojson/ne_10m_admin_1_states_provinces.geojson` | `22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5` | Grenze Sachsens (`DE-SN`) und der deutschen Nachbarländer       |
| `geojson/ne_10m_admin_0_countries.geojson`        | `239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255` | Tschechien, Polen, Österreich, Slowakei als blasser Hintergrund |
| `geojson/ne_10m_rivers_lake_centerlines.geojson`  | `bb854a900ecbd3b408df46d5e16e3e0f974ba55993f9d8b5c26e855273c0905a` | Elbe                                                            |

Das Werkzeug lädt die Dateien einmalig in den Zwischenspeicher `tools/map/.cache/` und bricht ab, wenn eine Prüfsumme nicht stimmt. Für Bau und Betrieb ist kein Kartendienst nötig, die Geometrie liegt im Repository.

## Aufbereitung

- Projektion: winkeltreue Kegelprojektion nach Lambert mit den Standardparallelen 50,4° und 51,6° N, Mittelmeridian 13,4° O, eingepasst auf 1000 × 700 Einheiten.
- Grenze, Fluss und Ortsmarken werden mit derselben Projektion gerechnet, die Lage der Orte stimmt deshalb zur Grenze.
- Die Nachbargebiete werden auf ganze Einheiten gerundet und vereinfacht, Sachsen und die Elbe behalten eine Nachkommastelle.
- Die Spree fehlt bewusst. In Natural Earth 5.1.2 beginnt der Datensatz „Spree“ in Sachsen bei Görlitz und führt nicht durch Bautzen. Statt einer falschen Linie zeigt die Karte nur die Elbe.

## Neu erzeugen

```bash
pnpm exec tsx tools/map/prepare.ts
```
