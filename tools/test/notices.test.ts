import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { collectPackages, noticesMarkdown, readmeLicenseSection } from '../licenses/notices.ts';

const root = mkdtempSync(join(tmpdir(), 'hinweise-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

/** Legt ein Paket so ab, wie `pnpm deploy --legacy` es tut. */
function add(name: string, version: string, license: string, files: Record<string, string>) {
  const dir = join(
    root,
    'node_modules',
    '.pnpm',
    `${name.replace('/', '+')}@${version}`,
    'node_modules',
    name,
  );
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name, version, license, author: 'Beispiel' }),
  );
  for (const [file, text] of Object.entries(files)) writeFileSync(join(dir, file), text);
  return dir;
}

const APACHE =
  'Apache License\n                           Version 2.0, January 2004\n\nTERMS AND CONDITIONS';

add('mit-datei', '1.0.0', 'MIT', { LICENSE: 'MIT License\n\nCopyright (c) 2020 Beispiel' });
add('@scope/apache-datei', '2.0.0', 'Apache-2.0', { 'LICENSE.txt': APACHE });
add('apache-ohne', '3.0.0', 'Apache-2.0', { 'README.md': '# apache-ohne\n\nText.' });
add('mit-readme', '4.0.0', 'MIT', {
  'README.md':
    '# mit-readme\n\n## License\n\nCopyright (c) 2014 Beispiel\n\nPermission is hereby granted\n\n## Weiteres\n\nnicht mehr',
});
// Eine Verknüpfung auf ein Paket zählt nicht doppelt. Unter Windows ist sie wie bei pnpm
// eine Junction, die ohne Administratorrechte entsteht, unter Linux gilt der Typ nicht.
const target = add('verknuepft', '1.0.0', 'ISC', { LICENSE: 'ISC License' });
mkdirSync(join(root, 'node_modules', '.pnpm', 'andere@1.0.0', 'node_modules'), { recursive: true });
symlinkSync(
  target,
  join(root, 'node_modules', '.pnpm', 'andere@1.0.0', 'node_modules', 'verknuepft'),
  'junction',
);

describe('Lizenzhinweise der API', () => {
  const packages = collectPackages(join(root, 'node_modules'));
  const markdown = noticesMarkdown(packages);

  it('findet jedes Paket einmal, auch mit Scope, ohne Verknüpfungen', () => {
    expect(packages.map((pkg) => pkg.name)).toEqual([
      '@scope/apache-datei',
      'apache-ohne',
      'mit-datei',
      'mit-readme',
      'verknuepft',
    ]);
  });

  it('übernimmt die Lizenzdatei des Pakets wörtlich', () => {
    expect(markdown).toContain(
      '## mit-datei 1.0.0 (MIT)\n\nUrheber laut package.json: Beispiel\n\nMIT License\n\nCopyright (c) 2020 Beispiel',
    );
  });

  it('nimmt ohne Lizenzdatei den Abschnitt der README bis zur nächsten Überschrift', () => {
    const section = markdown.slice(markdown.indexOf('## mit-readme'));
    expect(section).toContain('Das Paket bringt keine Lizenzdatei mit.');
    expect(section).toContain('Copyright (c) 2014 Beispiel\n\nPermission is hereby granted');
    expect(section).not.toContain('nicht mehr');
  });

  it('ergänzt bei Apache-2.0 ohne Lizenzdatei den vollen Wortlaut aus einem anderen Paket', () => {
    const section = markdown.slice(
      markdown.indexOf('## apache-ohne'),
      markdown.indexOf('## mit-datei'),
    );
    expect(section).toContain('Wortlaut der Lizenz wie im Paket @scope/apache-datei:');
    expect(section).toContain('Version 2.0, January 2004');
  });

  it('erkennt Überschriften zur Lizenz in verschiedenen Schreibweisen', () => {
    expect(readmeLicenseSection('# x\n\n### Licence\n\nISC\n')).toBe('ISC');
    expect(readmeLicenseSection('# x\n\nkein Abschnitt')).toBeUndefined();
  });
});
