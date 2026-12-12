import { describe, expect, it } from 'vitest';
import { comparableMarkdown, comparableSbom, platformPackages } from '../licenses/system.ts';

const LOCKFILE = `lockfileVersion: '9.0'

packages:

  '@esbuild/linux-x64@0.25.12':
    resolution: {integrity: sha512-a}
    engines: {node: '>=18'}
    cpu: [x64]
    os: [linux]

  '@esbuild/win32-x64@0.25.12':
    resolution: {integrity: sha512-b}
    engines: {node: '>=18'}
    cpu: [x64]
    os: [win32]

  esbuild@0.25.12:
    resolution: {integrity: sha512-c}
    engines: {node: '>=18'}
    hasBin: true

  lightningcss-linux-x64-gnu@1.33.0:
    resolution: {integrity: sha512-d}
    cpu: [x64]
    os: [linux]
    libc: [glibc]

  napi-windows-process-start-time@0.1.0:
    resolution: {integrity: sha512-e}
    os: [win32]

snapshots:

  '@esbuild/linux-x64@0.25.12':
    optional: true

  esbuild@0.25.12:
    optionalDependencies:
      '@esbuild/linux-x64': 0.25.12
      '@esbuild/win32-x64': 0.25.12
`;

const skip = platformPackages(LOCKFILE);

function markdown(rows: string[], count: number) {
  return [
    '# Lizenzen von Drittkomponenten',
    '',
    `## Build und Prüfung (${count} Pakete)`,
    '',
    '| Paket | Version | Lizenz | Urheber | Quelle |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');
}

function sbom(variant: string, extra: string[] = []) {
  const ref = (name: string) => `pkg:npm/${name.replace('@', '%40')}@0.25.12`;
  const names = ['esbuild', `@esbuild/${variant}`, ...extra];
  return JSON.stringify({
    components: names.map((name) => ({ name, 'bom-ref': ref(name) })),
    dependencies: [
      { ref: ref('esbuild'), dependsOn: [ref(`@esbuild/${variant}`)] },
      { ref: ref(`@esbuild/${variant}`) },
    ],
  });
}

describe('Liste und Stücklisten auf anderen Systemen als Linux', () => {
  it('erkennt die Pakete, die es je System gibt, an os, cpu oder libc im Lockfile', () => {
    expect([...skip].sort()).toEqual([
      '@esbuild/linux-x64',
      '@esbuild/win32-x64',
      'lightningcss-linux-x64-gnu',
      'napi-windows-process-start-time',
    ]);
  });

  it('vergleicht THIRD_PARTY_LICENSES.md ohne diese Pakete, Änderungen an anderen fallen auf', () => {
    const esbuild = '| esbuild | 0.25.12 | MIT | – | https://github.com/evanw/esbuild#readme |';
    const linux = markdown(
      [esbuild, '| @esbuild/linux-x64 | 0.25.12 | MIT | – | https://github.com/evanw/esbuild |'],
      2,
    );
    const windows = markdown(
      [
        esbuild,
        '| @esbuild/win32-x64 | 0.25.12 | MIT | – | https://github.com/evanw/esbuild |',
        '| napi-windows-process-start-time | 0.1.0 | MIT | – | – |',
      ],
      3,
    );
    expect(comparableMarkdown(windows, skip)).toBe(comparableMarkdown(linux, skip));
    const changed = windows.replace('| esbuild | 0.25.12 |', '| esbuild | 0.25.13 |');
    expect(comparableMarkdown(changed, skip)).not.toBe(comparableMarkdown(linux, skip));
  });

  it('vergleicht die Stücklisten ohne diese Pakete und ohne Abhängigkeiten auf sie', () => {
    expect(comparableSbom(sbom('win32-x64'), skip)).toBe(comparableSbom(sbom('linux-x64'), skip));
    expect(comparableSbom(sbom('win32-x64', ['react']), skip)).not.toBe(
      comparableSbom(sbom('linux-x64'), skip),
    );
  });
});
