import { readFileSync, statSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '../..');
const compose = readFileSync(join(root, 'compose.yaml'), 'utf8');

describe('compose.yaml', () => {
  // Docker Compose baut über Bake und liest Dateien außerhalb des Projekts nur mit
  // Freigabe. /dev/null gibt es unter Windows außerdem nicht.
  it('ohne EXTRA_CA_FILE bekommt der Bau eine leere Datei im Projekt', () => {
    const secret = /\n {2}extra_ca:\n {4}file: \$\{EXTRA_CA_FILE:-([^}]+)\}\n/.exec(compose);
    expect(secret, 'Secret extra_ca mit Vorgabe').not.toBeNull();
    const file = secret![1]!;
    expect(isAbsolute(file), file).toBe(false);
    expect(relative(root, join(root, file)).startsWith('..'), file).toBe(false);
    expect(statSync(join(root, file)).size).toBe(0);
  });
});
