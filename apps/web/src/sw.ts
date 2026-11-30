/// <reference lib="webworker" />
import { cacheNames, clientsClaim } from 'workbox-core';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  getCacheKeyForURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { RangeRequestsPlugin } from 'workbox-range-requests';
import { CacheFirst, NetworkFirst } from 'workbox-strategies';
import { PACKAGE_CACHE, RECORDING_CACHE } from './offline/constants.ts';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

/**
 * App-Rahmen, Schriften und Grafiken werden beim Installieren vollständig
 * geladen. Die Schnittstelle unter `/api` und `/health` geht nie durch einen
 * Cache, auch keine widerrufbaren Bildabrufe. Inhaltspakete legt „Für
 * unterwegs laden“ geprüft in einen eigenen Cache, Aufnahmen zum Vorlesen die
 * Vorleseleiste auf Geräten ohne deutsche Stimme.
 */
const manifest = self.__WB_MANIFEST;
precacheAndRoute(manifest);
cleanupOutdatedCaches();
// Beim ersten Installieren gleich die offene Seite übernehmen. Eine neue
// Fassung wartet dagegen, bis die Gruppe „Neu laden“ wählt.
clientsClaim();

// Lizenztexte sind eigene Dateien und keine Seiten der App.
const bypass = [
  /^\/api\//,
  /^\/health\//,
  /^\/metrics/,
  /^\/pakete\//,
  /^\/lizenzen\//,
  /^\/vorlesen\//,
];
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: bypass }));

const samePackage = (url: URL) =>
  url.origin === self.location.origin && url.pathname.startsWith('/pakete/');

registerRoute(
  ({ url }) => samePackage(url) && url.pathname === '/pakete/index.json',
  new NetworkFirst({ cacheName: PACKAGE_CACHE, networkTimeoutSeconds: 4 }),
);
registerRoute(
  ({ url }) => samePackage(url) && url.pathname !== '/pakete/index.json',
  new CacheFirst({ cacheName: PACKAGE_CACHE }),
);

const recording = (url: URL) =>
  url.origin === self.location.origin && url.pathname.startsWith('/vorlesen/');

registerRoute(
  ({ url }) => recording(url) && url.pathname === '/vorlesen/index.json',
  new NetworkFirst({ cacheName: RECORDING_CACHE, networkTimeoutSeconds: 4 }),
);
// Audio fragt oft nur Teile einer Datei an. Das Plugin schneidet sie aus der
// ganzen Datei im Cache. In den Cache schreibt nur die App, die jede Antwort
// prüft (`storeRecordings`), sonst schrieben Seite und Service Worker dieselbe
// Datei gleichzeitig.
registerRoute(
  ({ url }) => recording(url) && url.pathname.endsWith('.mp3'),
  new CacheFirst({
    cacheName: RECORDING_CACHE,
    plugins: [new RangeRequestsPlugin(), { cacheWillUpdate: async () => null }],
  }),
);

/** Prüft, ob alles für den Betrieb ohne Netz im Cache liegt. */
async function checkOffline(packageUrls: string[]) {
  const missing: string[] = [];
  const precache = await caches.open(cacheNames.precache);
  for (const entry of manifest) {
    const key = getCacheKeyForURL(entry.url) ?? entry.url;
    if (!(await precache.match(key))) missing.push(entry.url);
  }
  const packages = await caches.open(PACKAGE_CACHE);
  for (const url of packageUrls) {
    // Jede Adresse steht für genau eine Datei. Ein Server mit „Vary: Origin“ ließe sie
    // sonst nach dem Neuladen nicht mehr finden.
    if (!(await packages.match(url, { ignoreVary: true }))) missing.push(url);
  }
  return { missing, files: manifest.length + packageUrls.length };
}

self.addEventListener('message', (event) => {
  const data = event.data as { type?: string; packageUrls?: string[] } | undefined;
  if (data?.type === 'SKIP_WAITING') {
    void self.skipWaiting();
    return;
  }
  if (data?.type === 'CHECK_OFFLINE') {
    const port = event.ports[0];
    event.waitUntil(
      checkOffline(data.packageUrls ?? []).then(
        (result) => port?.postMessage(result),
        () => port?.postMessage({ missing: ['?'], files: 0 }),
      ),
    );
  }
});
