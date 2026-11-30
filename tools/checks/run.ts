import { spawnSync } from 'node:child_process';

/**
 * Prüflauf. „schnell“ nach jedem Arbeitsschritt, „voll“ vor jeder Veröffentlichung
 * und vor einer Veröffentlichung.
 */
type Step = { name: string; command: string[]; env?: Record<string, string>; fullOnly?: boolean };

const mode = process.argv[2] === 'voll' ? 'voll' : 'schnell';

const steps: Step[] = [
  { name: 'Keine Actions-Dateien', command: ['tsx', 'tools/checks/no-workflows.ts'] },
  { name: 'Lint', command: ['pnpm', 'lint'] },
  { name: 'Typprüfung', command: ['pnpm', 'typecheck'] },
  mode === 'voll'
    ? { name: 'Einheitentests mit Abdeckung', command: ['pnpm', 'test:abdeckung'] }
    : { name: 'Einheitentests', command: ['pnpm', 'test'] },
  { name: 'Testbericht', command: ['pnpm', 'tests:bericht', '--check'], fullOnly: true },
  { name: 'Lizenzen', command: ['pnpm', 'licenses:check'] },
  { name: 'REUSE', command: ['pnpm', 'licenses:reuse'] },
  { name: 'Kontraste', command: ['pnpm', 'contrast:check'] },
  { name: 'Inhalte', command: ['pnpm', 'content:check'] },
  { name: 'Verweise', command: ['pnpm', 'verweise:check'] },
  { name: 'Bau', command: ['pnpm', 'build'] },
  mode === 'voll'
    ? {
        name: 'End-to-End (alle Engines)',
        command: ['pnpm', 'exec', 'playwright', 'test'],
        env: { E2E_SKIP_BUILD: '1' },
      }
    : {
        name: 'Hauptweg kurz (Chromium)',
        command: ['pnpm', 'exec', 'playwright', 'test', '--project=chromium', '--grep', '@schnell'],
        env: { E2E_SKIP_BUILD: '1' },
      },
  { name: 'Container-Durchstich', command: ['pnpm', 'test:container'], fullOnly: true },
];

const begin = Date.now();
for (const step of steps) {
  if (step.fullOnly && mode !== 'voll') continue;
  const start = Date.now();
  console.log(`\n▶ ${step.name}`);
  const [program, ...args] = step.command as [string, ...string[]];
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
