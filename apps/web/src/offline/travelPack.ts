import { useCallback, useEffect, useState } from 'react';
import {
  PACKAGE_INDEX_URL,
  packageIndex,
  sha256Hex,
  type PackageEntry,
} from '../content/packages.ts';
import { PACKAGE_CACHE } from './constants.ts';
import { checkOfflineFiles, useWorkerState } from './serviceWorker.ts';

export type TravelState =
  | { kind: 'checking' }
  | { kind: 'unsupported' }
  | { kind: 'idle'; entry: PackageEntry | undefined }
  | { kind: 'loading'; loaded: number; total: number }
  | { kind: 'ready'; entry: PackageEntry; files: number }
  | { kind: 'error'; message: string };

export interface StorageInfo {
  /** Ergebnis von `navigator.storage.persist()`, unbekannt ohne Anfrage */
  persisted: boolean | undefined;
  usageBytes: number | undefined;
}

/** Höchstgröße je Quest einschließlich App-Rahmen */
export const QUEST_BUDGET_BYTES = 15 * 1024 * 1024;

async function readIndex(response: Response) {
  return packageIndex.parse(JSON.parse(await response.text()));
}

async function verify(body: string, entry: PackageEntry) {
  if (new TextEncoder().encode(body).length !== entry.bytes) return false;
  const digest = await sha256Hex(body);
  return digest === undefined || digest === entry.sha256;
}

/** Liest Paket und Verzeichnis aus dem Cache und prüft Größe und Prüfsumme. */
export async function verifyCached(questId: string): Promise<PackageEntry | undefined> {
  if (!('caches' in globalThis)) return undefined;
  const cache = await caches.open(PACKAGE_CACHE);
  // Wie im Service Worker ohne Vary, die Adresse allein bestimmt die Datei
  const indexResponse = await cache.match(PACKAGE_INDEX_URL, { ignoreVary: true });
  if (!indexResponse) return undefined;
  const entry = (await readIndex(indexResponse)).packages.find((p) => p.id === questId);
  if (!entry) return undefined;
  const packageResponse = await cache.match(`/${entry.file}`, { ignoreVary: true });
  if (!packageResponse) return undefined;
  return (await verify(await packageResponse.text(), entry)) ? entry : undefined;
}

/** Lädt das Questpaket vollständig, prüft es und legt es in den Cache. */
export async function downloadPackage(
  questId: string,
  onProgress: (loaded: number, total: number) => void,
  fetcher: typeof fetch = fetch,
): Promise<PackageEntry> {
  const indexResponse = await fetcher(PACKAGE_INDEX_URL, { cache: 'no-store' });
  if (!indexResponse.ok) throw new Error('Das Verzeichnis der Inhalte ist nicht erreichbar.');
  const indexText = await indexResponse.text();
  const entry = packageIndex.parse(JSON.parse(indexText)).packages.find((p) => p.id === questId);
  if (!entry) throw new Error('Diese Quest gibt es auf dem Server nicht.');

  const response = await fetcher(`/${entry.file}`, { cache: 'no-store' });
  if (!response.ok || !response.body) throw new Error('Das Paket ließ sich nicht laden.');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  onProgress(0, entry.bytes);
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    onProgress(Math.min(loaded, entry.bytes), entry.bytes);
  }
  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const body = new TextDecoder().decode(bytes);
  if (!(await verify(body, entry))) {
    throw new Error('Das Paket kam unvollständig an. Bitte noch einmal laden.');
  }
  const cache = await caches.open(PACKAGE_CACHE);
  const json = { 'Content-Type': 'application/json' };
  await cache.put(PACKAGE_INDEX_URL, new Response(indexText, { headers: json }));
  await cache.put(`/${entry.file}`, new Response(body, { headers: json }));
  return entry;
}

/** Bittet den Browser, die Daten nicht bei Platzmangel zu löschen. */
export async function requestPersistence(): Promise<boolean | undefined> {
  if (!navigator.storage?.persist) return undefined;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return undefined;
  }
}

async function storageInfo(persisted?: boolean): Promise<StorageInfo> {
  const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
  const known = persisted ?? (await navigator.storage?.persisted?.().catch(() => undefined));
  return { persisted: known, usageBytes: estimate?.usage };
}

/** iPad und iPhone, auch wenn sich das iPad als Mac ausgibt */
export function isAppleMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const legacy = (navigator as Navigator & { standalone?: boolean }).standalone;
  return window.matchMedia?.('(display-mode: standalone)').matches || legacy === true;
}

/**
 * „Bereit für unterwegs“ gilt erst, wenn der Service Worker die Seite steuert, das
 * Paket vollständig geprüft im Cache liegt und der Service Worker bestätigt,
 * dass App-Rahmen, Schriften, Grafiken und Routen vollständig vorhanden sind.
 */
export function useTravelPack(questId: string) {
  const worker = useWorkerState();
  const [state, setState] = useState<TravelState>({ kind: 'checking' });
  const [storage, setStorage] = useState<StorageInfo>({
    persisted: undefined,
    usageBytes: undefined,
  });

  const check = useCallback(async () => {
    if (!worker.supported || !('caches' in globalThis)) {
      setState({ kind: 'unsupported' });
      return;
    }
    const entry = await verifyCached(questId).catch(() => undefined);
    if (entry && worker.controlled) {
      const files = await checkOfflineFiles([PACKAGE_INDEX_URL, `/${entry.file}`]);
      if (files && files.missing.length === 0) {
        setState({ kind: 'ready', entry, files: files.files });
        const info = await storageInfo();
        setStorage((previous) => ({ ...info, persisted: previous.persisted ?? info.persisted }));
        return;
      }
    }
    setState({ kind: 'idle', entry });
    const info = await storageInfo();
    setStorage((previous) => ({ ...info, persisted: previous.persisted ?? info.persisted }));
  }, [questId, worker.supported, worker.controlled]);

  useEffect(() => {
    void check();
  }, [check]);

  const download = useCallback(async () => {
    try {
      setState({ kind: 'loading', loaded: 0, total: 0 });
      await downloadPackage(questId, (loaded, total) =>
        setState({ kind: 'loading', loaded, total }),
      );
      // Firefox fragt dabei mit einem Dialog nach. Die Antwort kann dauern und darf
      // „Bereit für unterwegs“ nicht aufhalten.
      void requestPersistence().then(async (persisted) => setStorage(await storageInfo(persisted)));
      await check();
    } catch (error) {
      setState({
        kind: 'error',
        message:
          error instanceof Error && !navigator.onLine
            ? 'Zum Laden braucht das Gerät eine Verbindung.'
            : error instanceof Error
              ? error.message
              : 'Das Laden hat nicht geklappt.',
      });
    }
  }, [questId, check]);

  return { state, storage, worker, download, recheck: check };
}
