import { spawnSync } from 'node:child_process';

/**
 * Prüft die Urheber- und Lizenzangaben jeder Datei nach der REUSE-Spezifikation
 * (REUSE.toml, LICENSES/). Braucht das Werkzeug reuse, etwa aus `pipx install reuse`,
 * und ein Git-Repository: Nur mit Git lässt reuse die Verzeichnisse aus `.gitignore` aus.
 */
const inGit = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { encoding: 'utf8' });
if (inGit.status !== 0) {
  console.error(
    'Die REUSE-Prüfung braucht ein Git-Repository, sonst prüft reuse auch node_modules/. In einem Stand ohne .git vorher „git init“ und „git add -A“ aufrufen.',
  );
  process.exit(1);
}

const binary = process.env.REUSE_BIN ?? 'reuse';
const result = spawnSync(binary, ['lint', '--lines'], { encoding: 'utf8' });

if (result.error) {
  console.error(
    `reuse fehlt (${binary}). Installieren mit „pipx install reuse“ oder „pip install --user reuse“, oder REUSE_BIN setzen.`,
  );
  process.exit(1);
}
if (result.status !== 0) {
  console.error('REUSE-Prüfung fehlgeschlagen:');
  console.error(result.stdout.trim());
  process.exit(1);
}
console.log('REUSE-Prüfung bestanden: Jede Datei hat Urheber- und Lizenzangabe.');
