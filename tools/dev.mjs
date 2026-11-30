// Startet API und Oberfläche gemeinsam für die Entwicklung.
import { spawn } from 'node:child_process';

const children = [
  spawn('pnpm', ['--filter', '@gartway-quest/api', 'dev'], { stdio: 'inherit' }),
  spawn('pnpm', ['--filter', '@gartway-quest/web', 'dev'], {
    stdio: 'inherit',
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
