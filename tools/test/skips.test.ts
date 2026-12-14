import { describe, expect, it } from 'vitest';
import { skipReason, skipReasons } from '../tests/skips.ts';

describe('Gründe ausgelassener Tests', () => {
  it('nimmt das letzte Literal, nicht den Vergleich davor', () => {
    expect(skipReason(`browserName !== 'chromium', 'Nur in Chromium.'`)).toBe('Nur in Chromium.');
  });
  it('liest auch Vorlagen und setzt Ausdrücke in Codeschrift', () => {
    expect(skipReason('!emulated, `${browserName} kann erzwungene Farben nicht nachbilden.`')).toBe(
      '`browserName` kann erzwungene Farben nicht nachbilden.',
    );
  });
  it('findet jeden Aufruf einer Spec, auch über mehrere Zeilen', () => {
    const source = [
      "test.skip(({ browserName }) => browserName !== 'chromium', 'Kamera nur in Chromium.');",
      'test.skip(',
      '  !emulated,',
      '  `${browserName} kann es nicht.`,',
      ');',
      '',
    ].join('\n');
    expect(skipReasons(source)).toEqual([
      'Kamera nur in Chromium.',
      '`browserName` kann es nicht.',
    ]);
  });
});
