import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const tools = join(import.meta.dirname, '..');
const root = join(tools, '..');
const tsx = createRequire(import.meta.url).resolve('tsx/cli');

/** Quelltexte der Werkzeuge und Skripte, ohne Abhängigkeiten und Tests */
function sources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory())
      return ['node_modules', 'test'].includes(entry.name) ? [] : sources(path);
    return /\.(ts|tsx|mjs)$/.test(entry.name) ? [path] : [];
  });
}
const scripts = [tools, join(root, 'apps/web/scripts'), join(root, 'apps/api/scripts')].flatMap(
  sources,
);
const named = (files: string[]) => files.map((file) => relative(root, file).split(sep).join('/'));

describe('Werkzeuge als Skript, unter Linux und Windows', () => {
  it('die Sperre für Actions-Dateien scheitert auch als Skript gestartet', () => {
    const repository = mkdtempSync(join(tmpdir(), 'gq-'));
    mkdirSync(join(repository, '.github', 'workflows'), { recursive: true });
    const run = spawnSync(process.execPath, [tsx, join(tools, 'checks', 'no-workflows.ts')], {
      cwd: repository,
      encoding: 'utf8',
    });
    expect(run.stderr).toContain('Nicht erlaubt: .github/workflows');
    expect(run.status).toBe(1);
  });

  it('kein Werkzeug vergleicht import.meta.url als Zeichenkette mit process.argv[1]', () => {
    const compared = scripts.filter((file) =>
      /import\.meta\.url\s*===\s*`file:\/\/\$\{process\.argv\[1\]\}`/.test(
        readFileSync(file, 'utf8'),
      ),
    );
    expect(named(compared)).toEqual([]);
  });

  it('kein Werkzeug startet pnpm oder tsx über den Namen, denn unter Windows sind das .cmd-Dateien', () => {
    const own = join(tools, 'lib', 'platform.ts');
    const byName = scripts.filter(
      (file) => file !== own && /[([]\s*['"](pnpm|tsx)['"]\s*,/.test(readFileSync(file, 'utf8')),
    );
    expect(named(byName)).toEqual([]);
  });
});
