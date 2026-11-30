import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from '../../apps/web/security-headers.ts';

const caddyfile = readFileSync(new URL('../../deploy/Caddyfile', import.meta.url), 'utf8');

/** Kopfzeilen aus dem ersten header-Block der Seite im Caddyfile. */
function caddyHeaders(): Record<string, string> {
  const block = /\n\theader \{\n([\s\S]*?)\n\t\}/.exec(caddyfile);
  if (!block) throw new Error('header-Block im Caddyfile nicht gefunden');
  const result: Record<string, string> = {};
  for (const line of block[1]!.split('\n')) {
    const match = /^\t\t([A-Za-z-]+) "(.*)"$/.exec(line);
    if (match) result[match[1]!] = match[2]!;
  }
  return result;
}

describe('Sicherheitskopfzeilen', () => {
  it('Caddy und die Vorschau der Tests senden dieselben Werte', () => {
    expect(caddyHeaders()).toEqual(SECURITY_HEADERS);
  });

  it('die Content-Security-Policy erlaubt weder Inline-Code noch eval noch Einbettung', () => {
    expect(CONTENT_SECURITY_POLICY).not.toContain('unsafe-inline');
    expect(CONTENT_SECURITY_POLICY).not.toContain('unsafe-eval');
    expect(CONTENT_SECURITY_POLICY).toContain("frame-ancestors 'none'");
    expect(CONTENT_SECURITY_POLICY).toContain("object-src 'none'");
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/https?:/);
  });

  it('Kamera und Standort nur für die eigene Herkunft', () => {
    expect(SECURITY_HEADERS['Permissions-Policy']).toContain('camera=(self)');
    expect(SECURITY_HEADERS['Permissions-Policy']).toContain('geolocation=(self)');
    expect(SECURITY_HEADERS['Permissions-Policy']).toContain('microphone=()');
  });

  it('Caddy entfernt die Kennung des Servers', () => {
    expect(caddyfile).toMatch(/\n\t\t-Server\n/);
  });
});
