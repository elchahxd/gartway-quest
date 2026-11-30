import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findTriggers } from '../checks/no-workflows.ts';

describe('Sperre für Actions-Dateien', () => {
  it('meldet nichts ohne .github', () => {
    const dir = mkdtempSync(join(tmpdir(), 'gq-'));
    expect(findTriggers(dir)).toEqual([]);
  });
  it('scheitert an .github/workflows und Dependabot', () => {
    const dir = mkdtempSync(join(tmpdir(), 'gq-'));
    mkdirSync(join(dir, '.github', 'workflows'), { recursive: true });
    writeFileSync(join(dir, '.github', 'dependabot.yml'), 'version: 2\n');
    expect(findTriggers(dir)).toEqual(['.github/workflows', '.github/dependabot.yml']);
  });
});
