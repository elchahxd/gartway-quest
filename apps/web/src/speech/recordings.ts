import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { RECORDING_CACHE } from '../offline/constants.ts';

/**
 * Aufnahmen für Geräte ohne deutsche Stimme. Sie entstehen vorab mit einer
 * freien Stimme (`tools/speech/record.ts`) und decken den Schnellweg und den
 * Ort Bastei in beiden Sprachfassungen ab. Das Verzeichnis ordnet jedem Satz,
 * wie ihn die Vorleseleiste liest, eine Datei zu.
 */

export const RECORDINGS_INDEX_URL = '/vorlesen/index.json';

const recordingIndex = z.object({
  voice: z.string(),
  sentences: z.record(z.string(), z.string().regex(/^[0-9a-f]{16}\.mp3$/)),
});
export type RecordingIndex = z.infer<typeof recordingIndex>;

export const recordingUrl = (file: string) => `/vorlesen/${file}`;

/** Liest das Verzeichnis aus dem Netz, ohne Netz aus dem Cache. */
export async function loadRecordingIndex(fetcher: typeof fetch = fetch) {
  try {
    const response = await fetcher(RECORDINGS_INDEX_URL);
    if (response.ok) return recordingIndex.parse(await response.json());
  } catch {
    // ohne Netz weiter mit dem Cache
  }
  if (!('caches' in globalThis)) return null;
  const cached = await caches.match(RECORDINGS_INDEX_URL, { cacheName: RECORDING_CACHE });
  return cached ? recordingIndex.parse(await cached.json()) : null;
}

/**
 * Legt Verzeichnis und alle Aufnahmen in einen eigenen Cache, damit Vorlesen
 * danach auch ohne Netz geht. Nicht mehr gebrauchte Aufnahmen fliegen raus.
 */
export async function storeRecordings(
  index: RecordingIndex,
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  if (!('caches' in globalThis)) return false;
  const cache = await caches.open(RECORDING_CACHE);
  const files = [...new Set(Object.values(index.sentences))];
  const wanted = new Set(files.map((file) => new URL(recordingUrl(file), location.href).href));
  for (const request of await cache.keys()) {
    if (request.url.endsWith('.mp3') && !wanted.has(request.url)) await cache.delete(request);
  }
  const missing: string[] = [];
  for (const file of files) {
    if (!(await cache.match(recordingUrl(file)))) missing.push(file);
  }
  const store = async (file: string) => {
    const url = recordingUrl(file);
    try {
      // Am HTTP-Cache vorbei: Was die Wiedergabe schon angefragt hat, liegt dort
      // oft nur in Teilen, und eine Teilantwort lässt sich nicht speichern.
      const response = await fetcher(url, { cache: 'no-store' });
      const audio = response.headers.get('content-type')?.startsWith('audio/');
      if (response.status !== 200 || !audio) return false;
      await cache.put(url, response);
      return true;
    } catch {
      return false;
    }
  };
  const failed: string[] = [];
  const worker = async () => {
    for (let file = missing.shift(); file; file = missing.shift()) {
      if (!(await store(file))) failed.push(file);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  // Ein zweiter Versuch für einzelne Aussetzer, danach beim nächsten Einschalten
  let complete = true;
  for (const file of failed) complete = (await store(file)) && complete;
  await cache.put(
    RECORDINGS_INDEX_URL,
    new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } }),
  );
  return complete;
}

let loading: Promise<RecordingIndex | null> | undefined;
let storing: Promise<void> | undefined;

/**
 * Das Verzeichnis der Aufnahmen als Zuordnung Satz zu Adresse, sobald `active`
 * gilt. `null`, wenn es keine Aufnahmen gibt, `undefined` während des Ladens.
 */
export function useRecordings(active: boolean) {
  const [index, setIndex] = useState<RecordingIndex | null | undefined>(undefined);
  useEffect(() => {
    if (!active) return;
    let current = true;
    loading ??= loadRecordingIndex()
      .catch(() => null)
      .then((value) => {
        // Beim nächsten Mal noch einmal versuchen, etwa wenn das Netz zurück ist
        if (!value) loading = undefined;
        return value;
      });
    void loading.then((value) => {
      if (current) setIndex(value);
    });
    return () => {
      current = false;
    };
  }, [active]);

  return useMemo(() => {
    if (!active || index === undefined) return undefined;
    if (index === null) return null;
    return new Map(
      Object.entries(index.sentences).map(([text, file]) => [text, recordingUrl(file)]),
    );
  }, [active, index]);
}

/** Lädt alle Aufnahmen einmal je Sitzung in den Cache. */
export function useStoredRecordings(active: boolean) {
  useEffect(() => {
    if (!active || storing) return;
    storing = loadRecordingIndex()
      .then((index) => (index ? storeRecordings(index) : false))
      .catch(() => false)
      .then((complete) => {
        // Unvollständig: beim nächsten Einschalten noch einmal
        if (!complete) storing = undefined;
      });
  }, [active]);
}
