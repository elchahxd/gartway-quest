import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { spokenForm } from '../speech/spoken.ts';

const DIR = join(import.meta.dirname, '../../apps/web/public/vorlesen');

describe('Aufnahmen für Geräte ohne deutsche Stimme', () => {
  it('dauern nicht länger, als ihr Text braucht, sonst kam der Text verstümmelt bei der Stimme an', () => {
    const { sentences } = JSON.parse(readFileSync(join(DIR, 'index.json'), 'utf8')) as {
      sentences: Record<string, string>;
    };
    const tooLong = Object.entries(sentences)
      .filter(([text, file]) => {
        // MP3 mit fester Bitrate von 32 kbit/s und ohne Tags: 4.000 Byte je Sekunde
        const seconds = statSync(join(DIR, file)).size / 4000;
        // Gut eine Sekunde Pause und Anlauf, dazu höchstens 0,1 Sekunden je Zeichen
        return seconds > 1 + 0.1 * spokenForm(text).length;
      })
      .map(([text]) => text);
    expect(tooLong).toEqual([]);
  });
});
