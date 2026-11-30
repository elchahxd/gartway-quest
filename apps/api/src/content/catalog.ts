import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import {
  assemblePackage,
  contentPackage,
  type ContentPackage,
} from '@gartway-quest/shared/content';

/**
 * Inhaltspakete, wie die API sie kennt. Sie prüft damit Freigaben und
 * Bildbeiträge, nennt Lernziele im Dashboard und packt das Übergabepaket.
 * Gelesen wird einmal beim Start aus `CONTENT_DIR`.
 */
export class ContentCatalog {
  private readonly packages = new Map<string, ContentPackage>();

  constructor(list: ContentPackage[]) {
    for (const pkg of list) this.packages.set(pkg.id, pkg);
  }

  static fromDirectory(root: string): ContentCatalog {
    const list: ContentPackage[] = [];
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      const dir = join(root, entry.name);
      if (!entry.isDirectory() || !existsSync(join(dir, 'quest.json'))) continue;
      const read = (file: string) => JSON.parse(readFileSync(join(dir, file), 'utf8')) as unknown;
      const places: Record<string, unknown> = {};
      for (const file of readdirSync(join(dir, 'places')).filter((name) =>
        name.endsWith('.json'),
      )) {
        places[basename(file, '.json')] = read(join('places', file));
      }
      const { pkg, findings } = assemblePackage({
        quest: read('quest.json'),
        items: read('items.json'),
        facts: read('facts.json'),
        places,
      });
      if (findings.length > 0 || pkg === undefined) {
        throw new Error(
          `Inhaltspaket ${entry.name} ist unvollständig. Prüfen mit pnpm content:check.`,
        );
      }
      list.push(contentPackage.parse(pkg));
    }
    return new ContentCatalog(list);
  }

  get(questId: string): ContentPackage | undefined {
    return this.packages.get(questId);
  }

  all(): ContentPackage[] {
    return [...this.packages.values()];
  }

  /** Ob alle Orte zur Quest gehören */
  knowsPlaces(questId: string, placeIds: string[]): boolean {
    const pkg = this.packages.get(questId);
    if (!pkg) return false;
    return placeIds.every((id) => pkg.places.some((place) => place.id === id));
  }
}
