import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Plugin } from 'vite';
import { assemblePackage, contentPackage, validateContent } from '@gartway-quest/shared/content';

/**
 * Liefert jedes Inhaltspaket aus `content/` als eigene, versionierte Datei
 * unter `pakete/` aus, dazu ein Verzeichnis mit Größe und Prüfsumme.
 * Die Oberfläche lädt Pakete zur Laufzeit, der Service Worker hält sie für
 * unterwegs vor. Ein Paket mit Befunden bricht den Bau ab.
 */
export interface PackageEntry {
  id: string;
  version: string;
  file: string;
  bytes: number;
  sha256: string;
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function buildPackages(contentRoot: string): Array<{ entry: PackageEntry; body: string }> {
  const result: Array<{ entry: PackageEntry; body: string }> = [];
  for (const dir of readdirSync(contentRoot, { withFileTypes: true })) {
    const path = join(contentRoot, dir.name);
    if (!dir.isDirectory() || !existsSync(join(path, 'quest.json'))) continue;
    const places: Record<string, unknown> = {};
    for (const file of readdirSync(join(path, 'places')).filter((name) => name.endsWith('.json'))) {
      places[basename(file, '.json')] = readJson(join(path, 'places', file));
    }
    const { pkg, findings } = assemblePackage({
      quest: readJson(join(path, 'quest.json')),
      items: readJson(join(path, 'items.json')),
      facts: readJson(join(path, 'facts.json')),
      places,
    });
    const all = pkg === undefined ? findings : [...findings, ...validateContent(pkg)];
    if (all.length > 0) {
      throw new Error(
        `Inhaltspaket ${dir.name} hat Befunde: ${all.map((f) => `${f.path} ${f.message}`).join(', ')}`,
      );
    }
    const parsed = contentPackage.parse(pkg);
    const body = JSON.stringify(parsed);
    const file = `pakete/${parsed.id}-${parsed.version}.json`;
    result.push({
      entry: {
        id: parsed.id,
        version: parsed.version,
        file,
        bytes: Buffer.byteLength(body),
        sha256: createHash('sha256').update(body).digest('hex'),
      },
      body,
    });
  }
  return result;
}

export function contentPackages(contentRoot: string): Plugin {
  const indexBody = (packages: ReturnType<typeof buildPackages>) =>
    JSON.stringify({ packages: packages.map((p) => p.entry) });
  return {
    name: 'gartway-content-packages',
    configureServer(server) {
      server.watcher.add(contentRoot);
      server.middlewares.use((request, response, next) => {
        const url = request.url?.split('?')[0] ?? '';
        if (!url.startsWith('/pakete/')) return next();
        const packages = buildPackages(contentRoot);
        const body =
          url === '/pakete/index.json'
            ? indexBody(packages)
            : packages.find((p) => `/${p.entry.file}` === url)?.body;
        if (body === undefined) return next();
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        response.end(body);
      });
    },
    // Fast jede Ansicht braucht das Inhaltspaket. Der Hinweis lädt es parallel zum
    // JavaScript, statt erst nach dem ersten Rendern.
    transformIndexHtml: {
      order: 'post',
      handler: () =>
        ['/pakete/index.json', ...buildPackages(contentRoot).map((p) => `/${p.entry.file}`)].map(
          (href) => ({
            tag: 'link',
            attrs: { rel: 'preload', href, as: 'fetch', crossorigin: 'anonymous' },
            injectTo: 'head' as const,
          }),
        ),
    },
    generateBundle() {
      const packages = buildPackages(contentRoot);
      for (const { entry, body } of packages) {
        this.emitFile({ type: 'asset', fileName: entry.file, source: body });
      }
      this.emitFile({ type: 'asset', fileName: 'pakete/index.json', source: indexBody(packages) });
    },
  };
}
