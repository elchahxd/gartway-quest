import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Live-Regionen (WCAG 4.1.3): Entsteht eine Region zusammen mit ihrem Text,
 * sagen NVDA mit Firefox und Chrome nichts. Meldungen laufen deshalb über die
 * stehenden Regionen aus `design/announce.tsx`, sichtbar über `StatusMessage`
 * oder `AnnouncedText`. Eine eigene Region darf nur haben, was schon vor seiner
 * Meldung im Dokument steht.
 */

const SRC = join(import.meta.dirname, '..', 'src');

/** Regionen, die vor ihrer Meldung stehen, mit Datei und einem Stück ihrer Zeile */
const STANDING: Array<[string, string, string]> = [
  ['design/announce.tsx', 'data-ansage', 'die stehenden Regionen selbst'],
  ['games/common.tsx', 'position-badge__label', 'wer gerade am Gerät ist'],
  ['games/GameShell.tsx', 'className="visually-hidden"', 'Tausch, Verschiebung und Rückmeldung'],
  ['design/components/Loader.tsx', 'className="loader"', 'Ladeanzeige, erscheint mit der Ansicht'],
  ['offline/OfflineUi.tsx', 'className="visually-hidden"', 'Stand des Abgleichs, steht immer'],
  ['place/QrScanner.tsx', 'qr-scanner__status', 'Stand der Kamera, steht mit dem Bild'],
  ['speech/ReadAloudBar.tsx', 'className="visually-hidden"', 'Lücken der Vorleseleiste'],
  ['views/gallery/GalleryWall.tsx', 'className="visually-hidden"', 'neue und abgenommene Bilder'],
  ['views/play/PlayFrame.tsx', 'play-page__box-text', 'Stand der Sammelkiste beim Gewinn'],
  ['views/studio/Studio.tsx', 'studio-tray__notice', 'Hinweis der Auswahl im Studio'],
  ['views/teacher/GroupPage.tsx', '<span role="status">', '„Einordnung gespeichert.“'],
  ['views/teacher/OverviewSection.tsx', '<span role="status">', 'Modus der Übersicht'],
];

function sources(dir = SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? sources(join(dir, entry.name))
      : /\.tsx?$/.test(entry.name)
        ? [join(dir, entry.name)]
        : [],
  );
}

describe('Live-Regionen', () => {
  it('nur Regionen, die vor ihrer Meldung im Dokument stehen', () => {
    const found: string[] = [];
    for (const file of sources()) {
      const name = relative(SRC, file).replaceAll('\\', '/');
      for (const [index, line] of readFileSync(file, 'utf8').split('\n').entries()) {
        if (!/role="(status|alert)"|aria-live=/.test(line)) continue;
        if (line.trim().startsWith('*') || line.trim().startsWith('//')) continue;
        const standing = STANDING.some(([path, part]) => path === name && line.includes(part));
        if (!standing) found.push(`${name}:${index + 1} ${line.trim()}`);
      }
    }
    expect(found).toEqual([]);
  });
});
