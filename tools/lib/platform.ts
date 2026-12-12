import { realpathSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Hilfen, damit die Werkzeuge unter Linux und Windows gleich laufen:
 * Start als Skript erkennen, pnpm ohne Shell starten, Pfade mit `/` ausgeben.
 */

function canonical(path: string): string {
  let real = path;
  try {
    real = realpathSync.native(path);
  } catch {
    // Gibt es die Datei nicht, gilt der Pfad, wie er ist
  }
  return process.platform === 'win32' ? real.toLowerCase() : real;
}

/**
 * Wahr, wenn das Modul mit `tsx <Datei>` gestartet und nicht nur eingebunden wurde.
 * Ein Vergleich von `import.meta.url` mit `file://${process.argv[1]}` trifft unter
 * Windows nie (`file:///C:/…` gegen `C:\…`) und auch sonst nicht, wenn der Pfad
 * Leerzeichen oder Umlaute enthält, denn die URL kodiert sie.
 */
export function isMain(moduleUrl: string, script: string | undefined = process.argv[1]): boolean {
  if (!script) return false;
  return canonical(fileURLToPath(moduleUrl)) === canonical(resolve(script));
}

/**
 * Programm und Argumente, um pnpm ohne Shell zu starten. Unter pnpm zeigt
 * `npm_execpath` auf pnpm selbst, als Programm oder als Skript für Node. Ohne diesen
 * Wert gibt es unter Windows nur `pnpm.cmd`, und das startet Node nur über cmd.exe.
 */
export function pnpmCommand(
  args: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): [command: string, args: string[]] {
  const entry = env.npm_execpath;
  if (entry && /(^|[\\/])pnpm[^\\/]*$/i.test(entry)) {
    return /\.[cm]?js$/i.test(entry) ? [process.execPath, [entry, ...args]] : [entry, [...args]];
  }
  if (platform === 'win32') return [env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', 'pnpm', ...args]];
  return ['pnpm', [...args]];
}

/** Pfad mit `/` als Trenner, wie Git und die Dokumentation ihn schreiben */
export function toPosix(path: string, separator: string = sep): string {
  return separator === '/' ? path : path.split(separator).join('/');
}
