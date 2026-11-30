import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Pakete, die Vite in `lizenzen/dritte.md` nicht erfasst: Schriften, die als Dateien
 * und nicht als Module ausgeliefert werden, und die Module des Service Workers, den
 * vite-plugin-pwa getrennt baut.
 */
export const EXTRA_PACKAGES = [
  '@fontsource-variable/atkinson-hyperlegible-next',
  '@fontsource-variable/fraunces',
  'workbox-core',
  'workbox-precaching',
  'workbox-range-requests',
  'workbox-routing',
  'workbox-strategies',
];

function licenseSection(nodeModules: string, name: string) {
  const dir = join(nodeModules, name);
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
    version: string;
    license: string;
  };
  const file = readdirSync(dir).find((entry) => /^(licen[cs]e|copying)/i.test(entry));
  if (!file) throw new Error(`Lizenzdatei fehlt in ${name}`);
  const text = readFileSync(join(dir, file), 'utf8').trim();
  return `## ${name} - ${pkg.version} (${pkg.license})\n\n${text}\n`;
}

/**
 * Legt die Lizenztexte aus LICENSES/ beim Bau unter `lizenzen/` ab, dazu
 * `lizenzen/weitere.md` für die Pakete in EXTRA_PACKAGES. Die Oberfläche steht unter
 * der EUPL-1.2, Inhalte und Grafiken unter CC BY-SA 4.0. Beide Lizenzen verlangen, dass
 * der Text jede Weitergabe begleitet. Die Lizenzen der gebündelten Module schreibt Vite
 * selbst nach `lizenzen/dritte.md` (build.license).
 */
export function licenseTexts(licensesDir: string, nodeModules: string): Plugin {
  return {
    name: 'gartway-license-texts',
    apply: 'build',
    generateBundle() {
      for (const file of readdirSync(licensesDir)
        .filter((name) => name.endsWith('.txt'))
        .sort()) {
        this.emitFile({
          type: 'asset',
          fileName: `lizenzen/${file}`,
          source: readFileSync(join(licensesDir, file)),
        });
      }
      this.emitFile({
        type: 'asset',
        fileName: 'lizenzen/weitere.md',
        source: [
          '# Weitere Lizenzen',
          '',
          'Schriften und Module des Service Workers. Die übrigen gebündelten Pakete stehen in dritte.md.',
          '',
          ...EXTRA_PACKAGES.map((name) => licenseSection(nodeModules, name)),
        ].join('\n'),
      });
    },
  };
}
