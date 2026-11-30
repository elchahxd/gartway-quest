import { allMinigames, FORMAT_NAMES, type ContentPackage } from '@gartway-quest/shared/content';

/**
 * Erzeugt `content/quellen.md`: je Sachaussage die Quellen und die Minigames,
 * die sie nutzen. Die Datei entsteht aus `facts.json` und wird nicht von Hand bearbeitet.
 */
export function renderSourcesMarkdown(packages: ContentPackage[]): string {
  const lines: string[] = [
    '# Quellen der Beispielinhalte',
    '',
    'Jede Sachaussage in den Beispielinhalten steht in mindestens zwei verlässlichen Quellen. Sagen sind als Sage gekennzeichnet. Diese Datei entsteht mit `pnpm content:check --write` aus den Dateien `facts.json` der Inhaltspakete und wird nicht von Hand bearbeitet.',
    '',
  ];
  for (const pkg of packages) {
    lines.push(`## ${pkg.title.standard} (Version ${pkg.version})`, '');
    const sources = new Map(pkg.sources.map((source) => [source.id, source]));
    const usage = new Map<string, Array<{ place: string; label: string }>>();
    for (const { place, game } of allMinigames(pkg)) {
      const ids = new Set([
        ...game.factIds,
        ...(game.format === 'timeline' ? game.cards.map((c) => c.factId) : []),
      ]);
      for (const id of ids) {
        const list = usage.get(id) ?? [];
        list.push({
          place: place.name,
          label: `${FORMAT_NAMES[game.format]} „${game.title.standard}“`,
        });
        usage.set(id, list);
      }
    }
    for (const entry of pkg.items) {
      const placeName = pkg.places.find((p) => p.id === entry.placeId)?.name ?? 'Ohne Ort';
      for (const id of entry.factIds) {
        const list = usage.get(id) ?? [];
        list.push({ place: placeName, label: `Item „${entry.name.standard}“` });
        usage.set(id, list);
      }
    }
    const byPlace = new Map<string, string[]>();
    for (const place of pkg.places) byPlace.set(place.name, []);
    for (const fact of pkg.facts) {
      const first = usage.get(fact.id)?.[0]?.place ?? 'Ohne Ort';
      byPlace.set(first, [...(byPlace.get(first) ?? []), fact.id]);
    }
    const facts = new Map(pkg.facts.map((fact) => [fact.id, fact]));
    for (const [placeName, ids] of byPlace) {
      if (ids.length === 0) continue;
      lines.push(`### ${placeName}`, '');
      for (const id of ids) {
        const fact = facts.get(id)!;
        lines.push(`#### ${fact.kind === 'legend' ? 'Sage' : 'Aussage'} \`${fact.id}\``, '');
        lines.push(fact.statement, '');
        for (const sourceId of fact.sourceIds) {
          const source = sources.get(sourceId);
          if (source) {
            lines.push(
              `- ${source.publisher}, „${source.title}“, <${source.url}>, abgerufen am ${source.accessed}`,
            );
          }
        }
        const used = usage.get(id) ?? [];
        lines.push(`- Genutzt in: ${used.map((u) => u.label).join(', ')}`, '');
      }
    }
  }
  return `${lines.join('\n').trimEnd()}\n`;
}
