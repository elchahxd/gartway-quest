import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isMain, pnpmCommand, toPosix } from '../lib/platform.ts';

const root = join(import.meta.dirname, '..', '..');

describe('Start als Skript', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gq Start mit Leerzeichen und Umlaut ä-'));
  const script = join(dir, 'skript.ts');
  writeFileSync(script, '');
  const url = pathToFileURL(script).href;

  it('erkennt das gestartete Modul auch mit Leerzeichen und Umlaut im Pfad', () => {
    expect(isMain(url, script)).toBe(true);
  });

  it('erkennt das Modul auch, wenn der Pfad relativ zum Arbeitsverzeichnis angegeben ist', () => {
    expect(isMain(url, relative(process.cwd(), script))).toBe(true);
  });

  it('ist falsch für ein anderes Modul und ohne Skript', () => {
    expect(isMain(url, join(dir, 'anderes.ts'))).toBe(false);
    expect(isMain(url, undefined)).toBe(false);
  });
});

describe('pnpm ohne Shell', () => {
  it('nimmt pnpm aus npm_execpath, als Programm oder als Skript für Node', () => {
    expect(
      pnpmCommand(['test'], { npm_execpath: 'C:\\pnpm\\12.23.0\\pnpm-native.exe' }, 'win32'),
    ).toEqual(['C:\\pnpm\\12.23.0\\pnpm-native.exe', ['test']]);
    expect(pnpmCommand(['test'], { npm_execpath: '/opt/pnpm/bin/pnpm.cjs' }, 'linux')).toEqual([
      process.execPath,
      ['/opt/pnpm/bin/pnpm.cjs', 'test'],
    ]);
  });

  it('nimmt nicht npm, wenn npm das Werkzeug gestartet hat', () => {
    const npm = { npm_execpath: '/usr/lib/node_modules/npm/bin/npm-cli.js' };
    expect(pnpmCommand(['test'], npm, 'linux')).toEqual(['pnpm', ['test']]);
  });

  it('startet unter Windows ohne npm_execpath über cmd.exe, weil pnpm dort eine .cmd-Datei ist', () => {
    expect(pnpmCommand(['test'], { ComSpec: 'C:\\Windows\\system32\\cmd.exe' }, 'win32')).toEqual([
      'C:\\Windows\\system32\\cmd.exe',
      ['/d', '/s', '/c', 'pnpm', 'test'],
    ]);
  });

  it('startet pnpm auf diesem System in der Version aus package.json', () => {
    const [command, args] = pnpmCommand(['--version']);
    const version = execFileSync(command, args, { cwd: root, encoding: 'utf8' }).trim();
    const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      packageManager: string;
    };
    expect(`pnpm@${version}`).toBe(manifest.packageManager);
  });
});

describe('Pfade mit Schrägstrich', () => {
  it('ersetzt den Trenner des Systems durch /', () => {
    expect(toPosix('packages\\shared\\test\\a.test.ts', '\\')).toBe(
      'packages/shared/test/a.test.ts',
    );
    expect(toPosix('content/quellen.md', '/')).toBe('content/quellen.md');
  });
});
