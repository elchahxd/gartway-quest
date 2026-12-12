import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { isMain, pnpmCommand } from '../lib/platform.ts';

/**
 * Sammelt die Sätze, die die Vorleseleiste auf dem Schnellweg und am Ort Bastei
 * vorliest, in beiden Sprachfassungen. Dafür läuft der Test „Aufnahmen decken …“
 * aus `e2e/speech.spec.ts` in Chromium und schreibt die Sätze in eine Datei,
 * statt die Abdeckung zu prüfen. Danach `pnpm vorlesen:aufnehmen`.
 */

export const DEFAULT_SENTENCES_FILE = join(tmpdir(), 'gartway-quest-vorlesen-saetze.json');

if (isMain(import.meta.url)) {
  const target = resolve(process.argv[2] ?? DEFAULT_SENTENCES_FILE);
  const [command, args] = pnpmCommand([
    'exec',
    'playwright',
    'test',
    'e2e/speech.spec.ts',
    '--project=chromium',
    '-g',
    'decken',
  ]);
  execFileSync(command, args, {
    stdio: 'inherit',
    env: { ...process.env, SPEECH_SENTENCES_FILE: target },
  });
  console.log(`Sätze in ${target}`);
}
