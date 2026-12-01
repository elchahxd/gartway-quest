import { describe, expect, it } from 'vitest';
import { updateIsWaiting } from '../src/offline/serviceWorker.ts';

const worker = (scriptURL: string) => ({ scriptURL }) as ServiceWorker;

describe('Hinweis auf eine neue Fassung', () => {
  it('erscheint, wenn neben der aktiven Fassung eine neue wartet', () => {
    expect(updateIsWaiting({ active: worker('/sw.js'), waiting: worker('/sw.js') })).toBe(true);
  });

  it('erscheint nicht beim ersten Einrichten, solange es keine aktive Fassung gibt', () => {
    expect(updateIsWaiting({ active: null, waiting: worker('/sw.js') })).toBe(false);
  });

  it('erscheint nicht, wenn nichts wartet oder es keine Anmeldung gibt', () => {
    expect(updateIsWaiting({ active: worker('/sw.js'), waiting: null })).toBe(false);
    expect(updateIsWaiting(undefined)).toBe(false);
  });
});
