import { useSyncExternalStore } from 'react';
import { Workbox } from 'workbox-window';

export interface WorkerState {
  supported: boolean;
  /** Der Service Worker steuert diese Seite. */
  controlled: boolean;
  /** Eine neue Fassung wartet. Die alte bleibt bis zum Neuladen nutzbar. */
  updateWaiting: boolean;
}

let state: WorkerState = {
  supported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
  controlled: typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller),
  updateWaiting: false,
};
const listeners = new Set<() => void>();
let workbox: Workbox | undefined;

function update(patch: Partial<WorkerState>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

/**
 * Beim ersten Mal lädt die Seite das Inhaltspaket, bevor der Service Worker
 * sie steuert. Sobald er übernimmt, holt sie das Paket der Demo noch einmal
 * durch ihn, damit es im Cache liegt. Das Paket ist klein (unter 100 KB).
 * „Bereit für unterwegs“ meldet weiterhin nur „Für unterwegs laden“ nach Prüfung.
 */
async function warmPackageCache(questId: string) {
  try {
    const index = (await (await fetch('/pakete/index.json')).json()) as {
      packages?: Array<{ id: string; file: string }>;
    };
    const entry = index.packages?.find((candidate) => candidate.id === questId);
    if (entry) await fetch(`/${entry.file}`);
  } catch {
    // Ohne Netz bleibt es beim nächsten Besuch oder bei „Für unterwegs laden“.
  }
}

/**
 * Wartet eine neue Fassung neben einer aktiven? workbox-window meldet einen
 * Service Worker als wartend, wenn er beim Anmelden schon eingerichtet und
 * noch nicht aktiviert ist oder länger als 200 ms so bleibt. Beides kann auch
 * beim ersten Einrichten vorkommen, wenn es noch gar keine aktive Fassung gibt.
 */
export function updateIsWaiting(
  registration: Pick<ServiceWorkerRegistration, 'active' | 'waiting'> | undefined,
): boolean {
  return Boolean(registration?.active && registration.waiting);
}

/** Meldet den Service Worker an. Im Entwicklungsmodus gibt es keinen. */
export function registerServiceWorker(questId: string) {
  if (!state.supported || workbox || import.meta.env.DEV) return;
  workbox = new Workbox('/sw.js', { scope: '/' });
  workbox.addEventListener('waiting', () => {
    void navigator.serviceWorker.getRegistration('/').then((registration) => {
      if (updateIsWaiting(registration)) update({ updateWaiting: true });
    });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const first = !state.controlled;
    update({ controlled: Boolean(navigator.serviceWorker.controller) });
    if (first && navigator.serviceWorker.controller) void warmPackageCache(questId);
  });
  void workbox.register().then(() => {
    update({ controlled: Boolean(navigator.serviceWorker.controller) });
  });
}

/** Neue Fassung übernehmen. Erst danach lädt die Seite neu. */
export function applyUpdate() {
  if (!workbox) return;
  workbox.addEventListener('controlling', () => window.location.reload());
  workbox.messageSkipWaiting();
}

/** Fragt den Service Worker, ob App-Rahmen und Pakete vollständig im Cache liegen. */
export async function checkOfflineFiles(
  packageUrls: string[],
): Promise<{ missing: string[]; files: number } | undefined> {
  const controller = navigator.serviceWorker?.controller;
  if (!controller) return undefined;
  const channel = new MessageChannel();
  const answer = new Promise<{ missing: string[]; files: number }>((resolve) => {
    channel.port1.onmessage = (event) =>
      resolve(event.data as { missing: string[]; files: number });
  });
  controller.postMessage({ type: 'CHECK_OFFLINE', packageUrls }, [channel.port2]);
  const timeout = new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 5000));
  return Promise.race([answer, timeout]);
}

export function useWorkerState(): WorkerState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}
