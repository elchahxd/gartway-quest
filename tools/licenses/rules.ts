/**
 * Lizenzregeln nach Art der Abhängigkeit.
 * Laufzeit: alles, was im Browser oder in der API ausgeliefert wird.
 * Werkzeug: alles, was nur zum Bauen, Prüfen und Testen dient.
 */
export const RUNTIME_ALLOWED = new Set([
  'MIT',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  '0BSD',
  'MPL-2.0',
  'Unlicense',
  'CC0-1.0',
]);

/** Schriften dürfen unter OFL-1.1 stehen, aber nur Schriftpakete. */
export const FONT_LICENSES = new Set(['OFL-1.1']);
export const FONT_PACKAGES = /^@fontsource(-variable)?\//;

/**
 * Für reine Werkzeuge zusätzlich erlaubt. CC-BY-4.0 betrifft Daten im Build
 * (zum Beispiel caniuse-lite), BlueOak-1.0.0 ist eine freizügige Lizenz, die
 * verbreitete Hilfspakete wie glob und minimatch nutzen (siehe docs/entscheidungen.md).
 */
export const TOOLING_EXTRA = new Set(['CC-BY-4.0', 'BlueOak-1.0.0']);

export type Kind = 'runtime' | 'tooling';

/** Wertet einen SPDX-Ausdruck mit OR und AND gegen eine Prüffunktion aus. */
export function spdxAllowed(expression: string, allowed: (id: string) => boolean): boolean {
  const cleaned = expression.trim().replace(/^\((.*)\)$/, '$1');
  if (/\sOR\s/i.test(cleaned)) {
    return cleaned.split(/\s+OR\s+/i).some((part) => spdxAllowed(part, allowed));
  }
  if (/\sAND\s/i.test(cleaned)) {
    return cleaned.split(/\s+AND\s+/i).every((part) => spdxAllowed(part, allowed));
  }
  return allowed(cleaned.replace(/[()]/g, '').trim());
}

export function isAllowed(pkg: string, license: string, kind: Kind): boolean {
  return spdxAllowed(license, (id) => {
    if (RUNTIME_ALLOWED.has(id)) return true;
    if (FONT_LICENSES.has(id) && FONT_PACKAGES.test(pkg)) return true;
    if (kind === 'tooling' && TOOLING_EXTRA.has(id)) return true;
    return false;
  });
}
