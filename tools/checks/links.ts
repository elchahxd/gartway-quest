/**
 * Prüft die internen Verweise der Dokumentation: Markdown-Links auf Dateien und
 * Überschriften sowie Pfade in Backticks, die mit einem Verzeichnis des
 * Repositorys beginnen. Testdateien in Backticks gelten auch in Kurzform, etwa
 * `api/groups.test.ts` oder `speech.spec.ts`, wenn genau eine Datei passt. Steht
 * hinter einer Testdatei ein Name in „…“, muss es einen Test mit diesem Namen
 * geben. Geprüft werden alle eingecheckten Markdown-Dateien außer verborgenen
 * Verzeichnissen und Abhängigkeiten.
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

/** Platzhalter für `${…}` in einem Testnamen aus einem Template-String */
const SLOT = '\u0000';

/**
 * Namen der Tests und Gruppen einer Testdatei: das erste Argument von `test`,
 * `it` und `describe`, auch mit `.each(…)`, `.skip` und ähnlichem davor.
 */
function testNames(root: string, file: string): string[] {
  const text = readFileSync(join(root, file), 'utf8');
  const names: string[] = [];
  const call =
    /\b(?:test|it|describe)(?:\.\w+)*(?:\((?:\[[\s\S]*?\]|[^()'"`])*\))?\s*\(\s*(['"`])/g;
  for (const match of text.matchAll(call)) {
    const quote = match[1]!;
    let index = match.index! + match[0].length;
    let name = '';
    while (index < text.length && text[index] !== quote) {
      if (text[index] === '\\') {
        name += text[index + 1] ?? '';
        index += 2;
      } else if (quote === '`' && text.startsWith('${', index)) {
        let depth = 1;
        index += 2;
        while (index < text.length && depth > 0) {
          if (text[index] === '{') depth += 1;
          if (text[index] === '}') depth -= 1;
          index += 1;
        }
        name += SLOT;
      } else {
        name += text[index];
        index += 1;
      }
    }
    names.push(name.replace(/%[sdifjo]/g, SLOT).replace(/\s+/g, ' '));
  }
  return names;
}

/**
 * Ein genannter Name passt, wenn er Teil eines Testnamens ist oder ihn mit
 * eingesetzten Werten wiedergibt. „…“ im genannten Namen kürzt ab.
 */
function namesTest(name: string, title: string): boolean {
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (name.includes('…')) {
    const pieces = name
      .split('…')
      .map((piece) => piece.trim())
      .filter(Boolean);
    return new RegExp(pieces.map(escape).join('.*?')).test(title.replaceAll(SLOT, ' '));
  }
  const parts = title.split(SLOT);
  if (parts.some((part) => part.includes(name))) return true;
  return new RegExp(parts.map(escape).join('.+?')).test(name);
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

  /** Testdatei zu einem Pfad oder einer Kurzform wie `api/groups.test.ts`: alle eingecheckten Kandidaten */
  const testFiles = (token: string): string[] => {
    if (known.has(token)) return [token];
    const segments = token.split('/');
    const base = segments.pop()!;
    return tracked.filter((file) => {
      const parts = file.split('/');
      return parts.at(-1) === base && segments.every((segment) => parts.includes(segment));
    });
  };
  const names = new Map<string, string[]>();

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
        if (/\.(?:spec|test)\.tsx?$/.test(token) && !/[*<>{}$]/.test(token)) {
          checked += 1;
          const candidates = testFiles(token);
          if (candidates.length === 0) {
            if (!topLevel.has(first)) problems.push(`${where}: Testdatei ${token} gibt es nicht`);
          } else if (candidates.length > 1) {
            problems.push(
              `${where}: Testdatei ${token} ist nicht eindeutig: ${candidates.join(', ')}`,
            );
          } else {
            // Namen in „…“ direkt hinter der Datei, verbunden mit Komma, „und“ oder „oder“
            const file = candidates[0]!;
            const after = line.slice(match.index! + match[0].length);
            const quoted = /^,?\s*((?:„[^“]+“(?:\s*(?:,|und|oder)\s*(?=„))?)+)/.exec(after);
            for (const named of quoted?.[1]!.matchAll(/„([^“]+)“/g) ?? []) {
              checked += 1;
              const name = named[1]!.replace(/\s+/g, ' ');
              if (!names.has(file)) names.set(file, testNames(root, file));
              if (!names.get(file)!.some((title) => namesTest(name, title))) {
                problems.push(`${where}: Test „${name}“ gibt es in ${file} nicht`);
              }
            }
          }
        }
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
