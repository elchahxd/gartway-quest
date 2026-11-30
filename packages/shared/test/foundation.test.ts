import { describe, expect, it } from 'vitest';
import { API_PREFIX } from '../src/index.ts';

describe('Grundlage', () => {
  it('nutzt die versionierte API', () => {
    expect(API_PREFIX).toBe('/api/v1');
  });
});
