/**
 * Prüft die internen Verweise der Dokumentation: Markdown-Links auf Dateien und
 * Überschriften sowie Pfade in Backticks, die mit einem Verzeichnis des
 * Repositorys beginnen. Geprüft werden alle eingecheckten Markdown-Dateien
 * außer verborgenen Verzeichnissen und Abhängigkeiten.
 * Ein Ziel gilt als vorhanden, wenn es eingecheckt ist oder Git es mit Absicht
 * ignoriert (Zwischenspeicher, Bau). So gilt das Ergebnis auch in einem frischen
 * Klon und nicht nur im Arbeitsverzeichnis, in dem die Datei zufällig liegt.
 * Pfade im Repository haben wie bei Git immer `/` als Trenner, auch unter Windows.
 * Aufruf: pnpm verweise:check
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../lib/platform.ts';

export interface LinkCheck {
  problems: string[];
  checked: number;
  files: number;
}

function trackedFiles(root: string): string[] {
  try {
    return execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
      .split('\0')
      .filter(Boolean);
  } catch {
    console.error(
      'Die Verweisprüfung braucht ein Git-Repository. In einem Stand ohne .git vorher „git init“ und „git add -A“ aufrufen.',
    );
    process.exit(1);
  }
}

/** Von Git mit Absicht ignoriert, mit dem Schrägstrich am Ende, damit Muster für Verzeichnisse greifen */
function gitIgnores(root: string) {
  return (path: string): boolean => {
    try {
      execFileSync('git', ['check-ignore', '-q', '--no-index', path], { cwd: root });
      return true;
    } catch {
      return false;
    }
  };
}

/** Anker einer Überschrift wie auf GitHub: klein, ohne Satzzeichen, Leerzeichen zu Bindestrichen */
function slug(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

function anchorsOf(root: string, file: string): Set<string> {
  const text = readFileSync(join(root, file), 'utf8');
  const seen = new Map<string, number>();
  const anchors = new Set<string>();
  let fenced = false;
  for (const line of text.split('\n')) {
    if (line.startsWith('```')) fenced = !fenced;
    const match = !fenced && /^#{1,6}\s+(.*)$/.exec(line);
    if (!match) continue;
    const base = slug(match[1]!);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    anchors.add(count === 0 ? base : `${base}-${count}`);
  }
  return anchors;
}

/**
 * Prüft die Markdown-Dateien unter `tracked`, den eingecheckten Dateien relativ zu
 * `root` mit `/` als Trenner wie aus `git ls-files`. `ignored` sagt, ob Git einen
 * Pfad mit Absicht ignoriert.
 */
export function checkLinks(
  root: string,
  tracked: readonly string[],
  ignored: (path: string) => boolean = gitIgnores(root),
): LinkCheck {
  const files = tracked.filter(
    (file) => file.endsWith('.md') && !file.startsWith('.') && !file.includes('node_modules/'),
  );
  const topLevel = new Set(tracked.map((file) => file.split('/')[0]!));
  const known = new Set(tracked);
  for (const file of tracked) {
    const parts = file.split('/');
    for (let depth = 1; depth < parts.length; depth += 1)
      known.add(parts.slice(0, depth).join('/'));
  }

  /** Eingecheckt, Verzeichnis mit eingecheckten Dateien oder von Git mit Absicht ignoriert */
  const exists = (path: string): boolean => {
    const clean = posix.normalize(path).replace(/\/+$/, '');
    if (known.has(clean)) return true;
    return ignored(path.endsWith('/') ? `${clean}/` : clean);
  };

  const problems: string[] = [];
  let checked = 0;
  for (const file of files) {
    const text = readFileSync(join(root, file), 'utf8');
    const lines = text.split('\n');
    let fenced = false;
    lines.forEach((line, index) => {
      if (line.trimStart().startsWith('```')) {
        fenced = !fenced;
        return;
      }
      if (fenced) return;
      const where = `${file}:${index + 1}`;

      // Markdown-Links und Bilder auf Dateien im Repository
      for (const match of line.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
        const target = match[1]!;
        if (/^[a-z]+:/i.test(target) || target.startsWith('//')) continue;
        checked += 1;
        const [path, anchor] = target.split('#') as [string, string | undefined];
        const resolved = path
          ? posix.normalize(posix.join(posix.dirname(file), decodeURI(path)))
          : file;
        if (path && !exists(resolved)) {
          problems.push(`${where}: Link auf ${target}, die Datei fehlt`);
          continue;
        }
        if (anchor && resolved.endsWith('.md') && !anchorsOf(root, resolved).has(anchor)) {
          problems.push(`${where}: Link auf ${target}, die Überschrift fehlt`);
        }
      }

      // Pfade in Backticks, die mit einem Verzeichnis oder einer Datei des Repositorys beginnen
      for (const match of line.matchAll(/`([^`\s]+)`/g)) {
        const token = match[1]!.replace(/[.,:;]$/, '');
        const first = token.split('/')[0]!;
        if (!token.includes('/') || !topLevel.has(first)) continue;
        if (/[*<>{}$]/.test(token)) continue;
        checked += 1;
        const path = token.split(/[#:]/)[0]!;
        if (!exists(path)) {
          problems.push(`${where}: Pfad ${token} gibt es nicht`);
        }
      }
    });
  }
  return { problems, checked, files: files.length };
}

if (isMain(import.meta.url)) {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const { problems, checked, files } = checkLinks(root, trackedFiles(root));
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(
      `Verweisprüfung fehlgeschlagen: ${problems.length} von ${checked} Verweisen in ${files} Dateien.`,
    );
    process.exit(1);
  }
  console.log(
    `Verweisprüfung bestanden: ${checked} interne Verweise in ${files} Markdown-Dateien (${relative(process.cwd(), root) || '.'}).`,
  );
}
