/**
 * Kernmodule, für die `pnpm test:abdeckung` mindestens 90 Prozent der Zeilen je
 * Datei verlangt. Die Gruppen erscheinen so in `docs/tests.md`.
 */
export const CORE_MODULES: Record<string, string[]> = {
  Ereignisse: [
    'packages/shared/src/events/schema.ts',
    'packages/shared/src/engine/events.ts',
    'apps/api/src/services/events.ts',
    'apps/api/src/routes/events.ts',
  ],
  Synchronisation: ['apps/web/src/offline/sync.ts', 'apps/web/src/offline/store.ts'],
  Renderer: [
    'packages/shared/src/collage/render.ts',
    'packages/shared/src/collage/params.ts',
    'apps/api/src/services/collage-image.ts',
  ],
  Indikatoren: [
    'packages/shared/src/dashboard/indicators.ts',
    'packages/shared/src/dashboard/drafts.ts',
    'packages/shared/src/dashboard/views.ts',
    'apps/api/src/services/dashboard.ts',
  ],
  Löschregeln: ['apps/api/src/services/retention.ts', 'apps/api/src/services/deletion-log.ts'],
  Übergabe: ['apps/api/src/services/handover.ts'],
};

export const CORE_FILES = Object.values(CORE_MODULES).flat();

/** Mindestanteil der abgedeckten Zeilen je Datei in Prozent */
export const LINE_THRESHOLD = 90;
