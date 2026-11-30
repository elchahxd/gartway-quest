import { defineConfig } from 'vitest/config';
import { CORE_FILES, LINE_THRESHOLD } from './tools/tests/core-modules.ts';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'shared',
          root: './packages/shared',
          include: ['test/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'api',
          root: './apps/api',
          include: ['test/**/*.test.ts'],
          environment: 'node',
          globalSetup: ['./test/global-setup.ts'],
          fileParallelism: false,
          testTimeout: 30000,
          hookTimeout: 60000,
        },
      },
      {
        test: {
          name: 'web',
          root: './apps/web',
          include: ['test/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: ['./test/setup.ts'],
        },
      },
      {
        test: {
          name: 'tools',
          root: './tools',
          include: ['test/**/*.test.ts'],
          environment: 'node',
          testTimeout: 60000,
        },
      },
    ],
    // Abdeckung nur für die Kernmodule, je Datei mindestens LINE_THRESHOLD Prozent der Zeilen
    coverage: {
      provider: 'v8',
      include: CORE_FILES,
      reporter: ['text', 'json-summary'],
      reportsDirectory: './coverage',
      thresholds: { lines: LINE_THRESHOLD, perFile: true },
    },
  },
});
