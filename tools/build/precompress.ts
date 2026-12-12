import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { isMain } from '../lib/platform.ts';

/**
 * Legt neben jede komprimierbare Datei der gebauten Oberfläche eine Fassung mit Brotli
 * (Stufe 11) und gzip (Stufe 9). Caddy liefert sie mit `precompressed` aus, ohne bei jeder
 * Anfrage neu zu komprimieren. Brotli spart beim JavaScript gegenüber gzip rund ein Sechstel.
 *
 *   tsx tools/build/precompress.ts apps/web/dist
 */

const COMPRESSIBLE = new Set([
  '.js',
  '.css',
  '.html',
  '.json',
  '.svg',
  '.webmanifest',
  '.txt',
  '.md',
]);
const MIN_BYTES = 1024;

export function precompress(dir: string): { files: number; before: number; brotli: number } {
  let files = 0;
  let before = 0;
  let brotli = 0;
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !COMPRESSIBLE.has(extname(entry.name))) continue;
    const path = join(entry.parentPath, entry.name);
    if (statSync(path).size < MIN_BYTES) continue;
    const body = readFileSync(path);
    const br = brotliCompressSync(body, {
      params: {
        [constants.BROTLI_PARAM_QUALITY]: 11,
        [constants.BROTLI_PARAM_SIZE_HINT]: body.length,
      },
    });
    writeFileSync(`${path}.br`, br);
    writeFileSync(`${path}.gz`, gzipSync(body, { level: 9 }));
    files += 1;
    before += body.length;
    brotli += br.length;
  }
  return { files, before, brotli };
}

if (isMain(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) {
    console.error('Aufruf: tsx tools/build/precompress.ts <Verzeichnis>');
    process.exit(2);
  }
  const { files, before, brotli } = precompress(dir);
  console.log(
    `Vorkomprimiert: ${files} Dateien, ${Math.round(before / 1000)} KB, mit Brotli ${Math.round(brotli / 1000)} KB.`,
  );
}
