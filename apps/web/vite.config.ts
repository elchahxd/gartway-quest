import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { contentPackages } from './plugins/content-packages.ts';
import { licenseTexts } from './plugins/license-texts.ts';
import { SECURITY_HEADERS } from './security-headers.ts';

const apiTarget = process.env.API_TARGET ?? 'http://127.0.0.1:3100';
const contentRoot = fileURLToPath(new URL('../../content', import.meta.url));
const licensesDir = fileURLToPath(new URL('../../LICENSES', import.meta.url));
const nodeModules = fileURLToPath(new URL('./node_modules', import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    contentPackages(contentRoot),
    licenseTexts(licensesDir, nodeModules),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false,
      registerType: 'prompt',
      injectManifest: {
        // Inhaltspakete lädt „Für unterwegs laden“ geprüft in einen eigenen Cache.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,avif,woff2,webmanifest}'],
        // Startbilder lädt iPadOS selbst beim Hinzufügen zum Home-Bildschirm
        globIgnores: ['pakete/**', 'startbild/**'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      manifest: {
        name: 'Gartway Quest',
        short_name: 'Gartway Quest',
        description:
          'Demo von Gartway mit Beispielinhalten. Ortsbasierte Lern-Quests für Schulklassen.',
        lang: 'de',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        categories: ['education', 'kids'],
        background_color: '#dbe8f2',
        theme_color: '#1d4aa8',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: { port: 5173, proxy: { '/api': apiTarget, '/health': apiTarget } },
  // Die Vorschau sendet dieselben Sicherheitskopfzeilen wie Caddy, damit jeder
  // End-to-End-Test unter der Content-Security-Policy läuft.
  preview: {
    port: 4173,
    headers: SECURITY_HEADERS,
    proxy: { '/api': apiTarget, '/health': apiTarget },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    // Lizenzen und Urheberhinweise aller gebündelten Pakete, siehe THIRD_PARTY_LICENSES.md
    license: { fileName: 'lizenzen/dritte.md' },
    rolldownOptions: {
      output: {
        // Bibliotheken in eigenen Dateien, damit ein App-Update sie nicht neu lädt.
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/,
            },
            // motion bleibt ohne eigene Gruppe: Die Spielansicht lädt nur m-Komponenten und die
            // Merkmale für LazyMotion, die Galeriewand dazu die Layout-Animation.
            // security/jitless.ts gehört in denselben Teil wie zod. Sonst liefe die
            // Einstellung erst nach den Schemata in anderen Teilen.
            {
              name: 'daten',
              test: /node_modules[\\/](zod|@tanstack|idb|workbox-window)[\\/]|src[\\/]security[\\/]jitless\.ts$/,
            },
          ],
        },
      },
    },
  },
});
