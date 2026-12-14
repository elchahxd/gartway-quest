import { useText } from '../../content/text.ts';
import { Link } from 'react-router';
import { PaperCard } from '../../design/components/index.ts';
import { Header } from '../../layout/Header.tsx';
import { InfoLinks } from './InfoPages.tsx';
import { ILLUSTRATIONS, type SlotEntry } from '../../graphics/slots.ts';

const GROUPS: Array<{ kind: SlotEntry['kind']; title: string; note: string }> = [
  { kind: 'scene', title: 'Szenen der Orte', note: 'Drei Ebenen, Raster 1200 × 260' },
  { kind: 'puzzle', title: 'Puzzlebilder', note: 'Jedes Teil trägt ein eigenes Motiv' },
  { kind: 'item', title: 'Items', note: 'Raster 200 × 200, Kontur 5, Standschatten rechts unten' },
  { kind: 'figure', title: 'Gruppenfiguren', note: 'Raster 64 × 64, Papierschnitt' },
  {
    kind: 'collage',
    title: 'Hintergründe der Collage',
    note: 'Eine je Stimmung, Teil des Renderers',
  },
];

/**
 * Übersicht aller Bildstellen nebeneinander, um die Einheitlichkeit zu prüfen.
 * Gezeigt werden genau die Dateien, auf die das Manifest zeigt.
 */
export function IllustrationsPage() {
  const pick = useText();
  const entries = Object.entries(ILLUSTRATIONS.slots);
  return (
    <div className="info-page illustrations">
      <Header />
      <main id="inhalt" className="illustrations__main">
        <PaperCard depth={2} as="section" aria-labelledby="titel" className="illustrations__intro">
          <h1 id="titel">Illustrationen</h1>
          <p>
            Alle Zeichnungen dieser Demo nebeneinander, eigene Arbeiten im Stil „Sachsen aus Papier“
            unter CC BY-SA 4.0. Jede Bildstelle steht mit Datei und Alternativtext in
            <code> /illustrationen/manifest.json</code>. <Link to="/ueber">Über diese Demo</Link>
          </p>
        </PaperCard>
        {GROUPS.map((group) => (
          <section
            key={group.kind}
            aria-labelledby={`gruppe-${group.kind}`}
            className="illustrations__group"
          >
            <h2 id={`gruppe-${group.kind}`}>{group.title}</h2>
            <p className="illustrations__note">{group.note}</p>
            <ul className={`illustrations__grid illustrations__grid--${group.kind}`}>
              {entries
                .filter(([, entry]) => entry.kind === group.kind)
                .map(([slot, entry]) => (
                  <li key={slot} className="illustrations__item">
                    <img
                      src={entry.file}
                      alt={pick(entry.alt)}
                      width={entry.width}
                      height={entry.height}
                    />
                    <span className="illustrations__slot">{slot}</span>
                  </li>
                ))}
            </ul>
          </section>
        ))}
        <InfoLinks />
      </main>
    </div>
  );
}
