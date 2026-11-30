import { describe, expect, it } from 'vitest';
import { isAllowed, spdxAllowed } from '../licenses/rules.ts';

describe('Lizenzregeln', () => {
  it('erlaubt freizügige Lizenzen zur Laufzeit', () => {
    expect(isAllowed('react', 'MIT', 'runtime')).toBe(true);
    expect(isAllowed('x', '(MIT OR CC0-1.0)', 'runtime')).toBe(true);
  });
  it('weist starke Copyleft-Lizenzen zur Laufzeit ab', () => {
    expect(isAllowed('x', 'GPL-3.0-only', 'runtime')).toBe(false);
    expect(isAllowed('x', 'LGPL-3.0-or-later', 'runtime')).toBe(false);
  });
  it('erlaubt CC-BY-4.0 nur für Werkzeuge', () => {
    expect(isAllowed('caniuse-lite', 'CC-BY-4.0', 'runtime')).toBe(false);
    expect(isAllowed('caniuse-lite', 'CC-BY-4.0', 'tooling')).toBe(true);
  });
  it('erlaubt OFL-1.1 nur für Schriftpakete', () => {
    expect(isAllowed('@fontsource-variable/fraunces', 'OFL-1.1', 'runtime')).toBe(true);
    expect(isAllowed('irgendwas', 'OFL-1.1', 'runtime')).toBe(false);
  });
  it('wertet AND-Ausdrücke streng aus', () => {
    expect(spdxAllowed('MIT AND GPL-2.0-only', (id) => id === 'MIT')).toBe(false);
  });
});
