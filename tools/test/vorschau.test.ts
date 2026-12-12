import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '../..');

describe('Vorschau für die End-to-End-Tests', () => {
  // Playwright beendet die Server unter Windows mit taskkill, dann bleibt die Sperrdatei
  // von Vite liegen. Gehört ihre Prozessnummer inzwischen einem Systemprozess, verweigert
  // vite preview den Start. Einen zweiten Server auf dem Port verhindert --strictPort.
  it.each(['playwright.config.ts', 'playwright.screenshots.config.ts'])(
    '%s startet vite preview ohne Sperre und mit festem Port',
    (file) => {
      const commands = readFileSync(join(root, file), 'utf8').match(/vite preview[^`'\n]*/g);
      expect(commands, 'Aufruf von vite preview').not.toBeNull();
      for (const command of commands!) {
        expect(command).toContain('--strictPort');
        expect(command).toContain('--bypass-lock');
      }
    },
  );
});
