// Startet API und Oberfläche gemeinsam für die Entwicklung.
import { spawn } from 'node:child_process';
import { pnpmCommand } from './lib/platform.ts';

/** pnpm ohne Shell, damit der Aufruf auch unter Windows startet */
function pnpm(args, options = {}) {
  const [command, commandArgs] = pnpmCommand(args);
  return spawn(command, commandArgs, { stdio: 'inherit', ...options });
}

const children = [
  pnpm(['--filter', '@gartway-quest/api', 'dev']),
  pnpm(['--filter', '@gartway-quest/web', 'dev'], {
    env: { ...process.env, API_TARGET: process.env.API_TARGET ?? 'http://127.0.0.1:3100' },
  }),
];
const stop = (signal) => {
  for (const child of children) child.kill(signal);
};
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop(signal));
for (const child of children) {
  child.on('exit', (code) => {
    stop('SIGTERM');
    process.exit(code ?? 0);
  });
}
