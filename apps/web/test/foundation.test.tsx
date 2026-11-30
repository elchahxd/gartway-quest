import { describe, expect, it } from 'vitest';

describe('Web-Grundlage', () => {
  it('hat eine Testumgebung mit DOM', () => {
    expect(typeof document.createElement).toBe('function');
  });
});
