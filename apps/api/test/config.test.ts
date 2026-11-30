import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/config.ts';

describe('Konfiguration', () => {
  it('liest gültige Werte und setzt Vorgaben', () => {
    const config = loadConfig({ DATABASE_URL: 'postgres://u:p@localhost:5432/gq' });
    expect(config.PORT).toBe(3100);
    expect(config.NODE_ENV).toBe('development');
  });

  it('lässt die Demo-Anmeldung aus, außer DEMO_LOGIN ist true', () => {
    const base = { DATABASE_URL: 'postgres://u:p@localhost:5432/gq' };
    expect(loadConfig(base).DEMO_LOGIN).toBe(false);
    // Ohne Profil setzt Compose einen leeren Wert ein
    expect(loadConfig({ ...base, DEMO_LOGIN: '' }).DEMO_LOGIN).toBe(false);
    expect(loadConfig({ ...base, DEMO_LOGIN: 'false' }).DEMO_LOGIN).toBe(false);
    expect(loadConfig({ ...base, DEMO_LOGIN: 'true' }).DEMO_LOGIN).toBe(true);
    expect(() => loadConfig({ ...base, DEMO_LOGIN: 'ja' })).toThrow(ConfigError);
  });

  it('nennt fehlerhafte Variablen, aber nie ihre Werte', () => {
    expect(() => loadConfig({ DATABASE_URL: 'mysql://geheim@host/db', PORT: 'x' })).toThrow(
      ConfigError,
    );
    try {
      loadConfig({ DATABASE_URL: 'mysql://geheim@host/db', PORT: 'x' });
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain('DATABASE_URL');
      expect(message).toContain('PORT');
      expect(message).not.toContain('geheim');
    }
  });
});
