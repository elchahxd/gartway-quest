import { spawnSync } from 'node:child_process';
import { pnpmCommand } from '../lib/platform.ts';

/**
 * Prüflauf. „schnell“ nach jedem Arbeitsschritt, „voll“ vor jeder Veröffentlichung
 * und vor einer Veröffentlichung.
 */
type Step = { name: string; pnpm: string[]; env?: Record<string, string>; fullOnly?: boolean };

const mode = process.argv[2] === 'voll' ? 'voll' : 'schnell';

const steps: Step[] = [
  { name: 'Keine Actions-Dateien', pnpm: ['exec', 'tsx', 'tools/checks/no-workflows.ts'] },
  { name: 'Lint', pnpm: ['lint'] },
  { name: 'Typprüfung', pnpm: ['typecheck'] },
  mode === 'voll'
    ? { name: 'Einheitentests mit Abdeckung', pnpm: ['test:abdeckung'] }
    : { name: 'Einheitentests', pnpm: ['test'] },
  { name: 'Testbericht', pnpm: ['tests:bericht', '--check'], fullOnly: true },
  { name: 'Lizenzen', pnpm: ['licenses:check'] },
  { name: 'REUSE', pnpm: ['licenses:reuse'] },
  { name: 'Kontraste', pnpm: ['contrast:check'] },
  { name: 'Inhalte', pnpm: ['content:check'] },
  { name: 'Verweise', pnpm: ['verweise:check'] },
  { name: 'Bau', pnpm: ['build'] },
  mode === 'voll'
    ? {
        name: 'End-to-End (alle Engines)',
        pnpm: ['exec', 'playwright', 'test'],
        env: { E2E_SKIP_BUILD: '1' },
      }
    : {
        name: 'Hauptweg kurz (Chromium)',
        pnpm: ['exec', 'playwright', 'test', '--project=chromium', '--grep', '@schnell'],
        env: { E2E_SKIP_BUILD: '1' },
      },
  { name: 'Container-Durchstich', pnpm: ['test:container'], fullOnly: true },
];

const begin = Date.now();
for (const step of steps) {
  if (step.fullOnly && mode !== 'voll') continue;
  const start = Date.now();
  console.log(`\n▶ ${step.name}`);
  // Jeder Schritt ist ein Aufruf von pnpm, ohne Shell gestartet, auch unter Windows
  const [program, args] = pnpmCommand(step.pnpm);
  const run = spawnSync(program, args, { stdio: 'inherit', env: { ...process.env, ...step.env } });
  const seconds = ((Date.now() - start) / 1000).toFixed(1);
  if (run.status !== 0) {
    console.error(`\n✗ ${step.name} fehlgeschlagen nach ${seconds} s`);
    process.exit(run.status ?? 1);
  }
  console.log(`✓ ${step.name} (${seconds} s)`);
}
const total = ((Date.now() - begin) / 1000).toFixed(1);
console.log(`\nPrüflauf „${mode}“ bestanden in ${total} s.`);
