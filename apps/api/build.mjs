// Bündelt die API zu einer einzelnen ESM-Datei. Native Module bleiben extern.
import { build } from 'esbuild';

await build({
  entryPoints: { server: 'src/server.ts', cli: 'src/cli.ts' },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node26',
  sourcemap: false,
  external: ['@resvg/resvg-js', '@jsquash/webp', 'pg-native'],
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
  logLevel: 'warning',
});
