# Stilbrief Illustrationen

Leitidee „Sachsen aus Papier“: Die Welt der App sieht aus wie ein Pop-up-Buch aus geschichtetem, farbigem Papier, angelehnt an Scherenschnitt, erzgebirgische Schwibbögen, Elbsandstein und das Kobaltblau sächsischen Porzellans, ohne eines davon zu kopieren. Alle Zeichnungen sind eigene Arbeiten unter CC BY-SA 4.0. Es gibt keine Logos, Marken, Fotos, Kunstwerke oder bekannten Figuren.

## Feste Merkmale

| Merkmal  | Festlegung                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------- |
| Ebenen   | Szenen haben genau drei Ebenen: hinten (Himmel, ferne Hügel), Mitte (Land, Felsen, Gebäude), vorn (Fluss, Brücke, Bäume). |
| Licht    | von links oben. Die linke Seite jeder Form ist heller, die rechte dunkler.                                                |
| Schatten | fallen nach rechts unten, als harte Papierkante (Versatz 1,6 / 2,2 im Raster 64) und bei Items als flache Standellipse.   |
| Fluss    | Die Elbe und die Spree sind das hellste, glänzende Band einer Szene, mit einer weißen Glanzlinie.                         |
| Kontur   | Items: Kontur 5 in Nachtblau `#14213f` im Raster 200. Szenen, Puzzlebilder und Figuren: keine Kontur, nur Flächen.        |
| Struktur | Papierstruktur kommt in der App über einen SVG-Filter dazu, nicht in die Zeichnungen.                                     |
| Schrift  | keine Schrift in Zeichnungen, Items und Collagen.                                                                         |
| Ecken    | weich gerundet, nie technisch spitz. Felsen aus gestapelten, gerundeten Blöcken.                                          |

## Farben

| Rolle         | Ton         | Hex                                              |
| ------------- | ----------- | ------------------------------------------------ |
| Leitfarbe     | Kobaltblau  | `#1d4aa8`, dunkel `#183d8c`, hell `#5b84d6`      |
| Fels und Land | Sandstein   | `#f1e1c4`, `#ddbf8e`, `#cfa96f`, Kante `#8d6a36` |
| Wald          | Tannengrün  | `#7fb08f`, `#3f7d5c`, `#24563e`                  |
| Wasser        | Elbe-Türkis | `#4fc0c6`, Glanz `#f4ffff`                       |
| Belohnung     | Kerzengelb  | `#f4be38`, hell `#fde9a6`                        |
| Abend         | Nachtblau   | `#14213f`, `#233660`, `#4a5d88`                  |
| Himmel        | Himmelblau  | `#eaf3f8` bis `#c9dfea`                          |
| Porzellan     | Weiß        | `#f8fafd`                                        |

## Raster und Dateien

| Art                 | Raster                                               | Ordner                           | Austausch                                              |
| ------------------- | ---------------------------------------------------- | -------------------------------- | ------------------------------------------------------ |
| Szene               | 1200 × 260, drei Ebenen                              | `public/illustrationen/szenen/`  | eine Rastergrafik oder drei Ebenen mit Transparenz     |
| Puzzlebild          | 600 × 400 (3 × 2 Teile) oder 400 × 400 (2 × 2 Teile) | `public/illustrationen/puzzles/` | eine Rastergrafik, die Teile entstehen als Ausschnitte |
| Item                | 200 × 200, Motiv in der Mitte, Standschatten unten   | `public/illustrationen/items/`   | eine Rastergrafik mit Transparenz                      |
| Gruppenfigur        | 64 × 64, Kopf eines Tieres als Papierschnitt         | `public/illustrationen/figuren/` | eine Rastergrafik mit Transparenz                      |
| Collage-Hintergrund | 1024 × 1024                                          | `public/illustrationen/collage/` | nicht austauschbar, Teil des Renderers                 |

`public/illustrationen/manifest.json` ordnet jeder Bildstelle Datei, Maße und Alternativtext in beiden Sprachfassungen zu. Zeigt `file` auf eine WebP-, AVIF- oder PNG-Datei oder nennt der Eintrag `layers` mit drei Dateien, nutzt die App diese statt der eingebauten Zeichnung, ohne Änderung am Programmcode. Der Befehl `pnpm --filter @gartway-quest/web illustrations` schreibt die SVG-Dateien neu und lässt solche Einträge stehen. Die Item-Grafiken der Collage bleiben in jedem Fall Vektorgrafiken aus `packages/shared/src/graphics/`, damit freigegebene Bildbeiträge reproduzierbar bleiben.

Gruppenfiguren haben Ankerpunkte für Ausrüstung im Raster 64 (`FIGURE_ANCHORS` in `apps/web/src/graphics/figures.tsx`): `hat` auf dem Kopf, `neck` unter dem Kinn, `side` rechts unten für Seil und Lampe.

## Bildbeschreibungen je Bildstelle

Die folgenden Beschreibungen sind für die Ausarbeitung als Rastergrafik gedacht. Sie halten Format, Größe, Dateiname und Ebenen fest. Jede Ausarbeitung bleibt im Papierstil und ohne Material Dritter.

### Szenen

| Datei                 | Format                                                | Ebenen              | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------- | ----------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scene-bastei.webp`   | 2400 × 520 px, WebP, oder drei Ebenen mit Transparenz | hinten, Mitte, vorn | Layered paper-cut landscape of sandstone rock spires in Saxon Switzerland. Back layer: pale sky gradient, distant blue-grey rock towers in haze, a thin glossy turquoise river far below. Middle layer: tall spires built from stacked, rounded sandstone blocks in warm beige, lit from the upper left, small pine trees on top. Front layer: a long stone arch bridge with five round arches and a railing spanning between the spires, dark green pines at the edges. Soft hard-edged paper shadows towards the lower right, no text, no people. |
| `scene-freiberg.webp` | 2400 × 520 px                                         | hinten, Mitte, vorn | Layered paper-cut scene of an old mining town in the Ore Mountains. Back layer: sky gradient and soft blue-grey hills. Middle layer: a green hill with a row of white gabled houses with red roofs and a slender church tower with a cobalt spire. Front layer: a dark blue steel lattice headframe with a spoked winding wheel on a grey-brown spoil heap on the left, a white miners' house with a dark red roof and a small ridge turret on the right, pines. Light from the upper left, no text.                                                |
| `scene-bautzen.webp`  | 2400 × 520 px                                         | hinten, Mitte, vorn | Layered paper-cut view of a historic town above a river valley in Upper Lusatia. Back layer: sky and gentle hills. Middle layer: a sandstone plateau with a crenellated town wall, rows of gabled houses, a tall tower with a cobalt spire, a slightly leaning tower with a red roof and a round tower with a green onion-like cap. Front layer: a glossy turquoise river band with a green bank and round deciduous trees. Light from the upper left, no text.                                                                                     |
| `scene-meissen.webp`  | 2400 × 520 px                                         | hinten, Mitte, vorn | Layered paper-cut scene of a late gothic castle and a cathedral on a green hill above a wide river. Back layer: sky and soft distant hills. Middle layer: a large white castle building with steep brown roofs and dormers, a sandstone stair tower in front, next to it a cathedral front with two slender dark spires, small houses on the slope. Front layer: the river as the brightest glossy band, a green meadow along the bank. Light from the upper left, no text.                                                                         |

### Puzzlebilder

| Datei                              | Format        | Teile | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------- | ------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `puzzle-bastei-bruecke.webp`       | 1200 × 800 px | 3 × 2 | Paper-cut picture of a stone arch bridge between two sandstone spires above a gorge. Top left: a spire with a pine on top against the sky. Top middle: the bridge railing against the sky. Top right: the second spire with a white cloud. Bottom left: the foot of the first spire in the green gorge. Bottom middle: three round stone arches. Bottom right: the foot of the second spire with moss. Each of the six regions must remain recognisable on its own.                    |
| `puzzle-freiberg-schwibbogen.webp` | 1200 × 800 px | 3 × 2 | Paper-cut candle arch in dark night-blue silhouette on a warm candle-yellow background. The arch spans the upper half with five white candles: two on the left, one at the top, two on the right. Lower half: on the left a miner silhouette holding a glowing lamp next to a small house, in the middle crossed hammer and pick above a small headframe with a wheel, on the right a miner with a lamp next to a church. Each of the six regions must remain recognisable on its own. |
| `puzzle-bautzen-osterei.webp`      | 800 × 800 px  | 2 × 2 | Paper-cut decorated egg on a pale sky background with a soft shadow. Top left: the narrow tip with red rays. Top right: the tip with cobalt dots. Bottom left: the wide belly with a band of red and blue triangles. Bottom right: the wide belly with a blue and red wavy line. Red, cobalt blue and white only. Each quarter must remain recognisable on its own.                                                                                                                    |

### Items

Alle Items: 400 × 400 px, WebP mit Transparenz, Motiv mittig, Standschatten unten rechts, Kontur in Nachtblau, Licht von links oben.

| Datei                                 | Description                                                                                                                                   |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `item-bastei-sandstein.webp`          | A rounded chunk of beige sandstone with fine horizontal layers and a few darker grains, a bright highlight on the upper left.                 |
| `item-bastei-steinbogen.webp`         | A single round stone arch made of sandstone blocks with a keystone, like a fragment of a bridge.                                              |
| `item-bastei-fernglas.webp`           | A pair of dark blue binoculars with turquoise lenses and small highlights.                                                                    |
| `item-bastei-kiefernzweig.webp`       | A pine twig with dark green needle tufts and a small brown cone.                                                                              |
| `item-bastei-kletterseil.webp`        | A neat coil of blue climbing rope with yellow flecks, a silver carabiner clipped to the top.                                                  |
| `item-freiberg-silberstufe.webp`      | A dark grey ore stone with bright silvery crystals.                                                                                           |
| `item-freiberg-grubenlampe.webp`      | A brass miner's lamp with a glowing flame behind glass and a hook on top.                                                                     |
| `item-freiberg-bergmannshut.webp`     | A tall black miner's parade hat with a narrow brim, a golden crossed hammer and pick emblem on the front and a white and green feather plume. |
| `item-freiberg-schlaegel-eisen.webp`  | Crossed hammer and pick with wooden handles, the traditional miners' tools.                                                                   |
| `item-freiberg-schwibbogenkerze.webp` | A single white candle with a warm flame in a small brass holder.                                                                              |
| `item-bautzen-turmfahne.webp`         | A golden weather vane flag on a pole with a small ball.                                                                                       |
| `item-bautzen-osterei.webp`           | A red egg decorated with a white band of small red and blue triangles.                                                                        |
| `item-bautzen-wegweiser.webp`         | A wooden signpost with two arrow boards pointing left and right, grass at the foot.                                                           |
| `item-bautzen-chronik.webp`           | An open old book with cream pages, text lines suggested only as strokes, a red ribbon.                                                        |
| `item-bautzen-strassenschild.webp`    | A blue street sign with two white bands for two languages, lines instead of letters, on a short post.                                         |
| `item-meissen-porzellanschale.webp`   | A white porcelain bowl on a foot with a cobalt rim band and a simple cobalt flower in the middle, no maker's mark.                            |

### Gruppenfiguren

Alle Figuren: 256 × 256 px, WebP mit Transparenz, Kopf eines Tieres von vorn oder im Profil als Papierschnitt mit hartem Schatten nach rechts unten, freundlich, nie bedrohlich. Ankerpunkte wie oben.

| Datei                         | Description                                                                                                                            |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `figure-luchs.webp`           | Friendly lynx head, tawny with a few brown spots, pointed ears with black tufts, white muzzle and cheek ruffs, amber eyes.             |
| `figure-fischotter.webp`      | Round otter head, warm brown with small round ears, a large cream muzzle, whiskers and dark shiny eyes.                                |
| `figure-eisvogel.webp`        | Kingfisher head in profile facing right, turquoise-blue crown, orange cheek and breast, a white throat patch and a long dark beak.     |
| `figure-feuersalamander.webp` | Fire salamander head from the front, dark slate with bright yellow patches, large dark eyes with yellow rims.                          |
| `figure-wanderfalke.webp`     | Peregrine falcon head from the front, slate-blue cap, dark moustache stripes, cream cheeks and throat, yellow eye rings and beak base. |
| `figure-biber.webp`           | Beaver head from the front, brown with a lighter muzzle, small ears, dark nose and two white front teeth.                              |
