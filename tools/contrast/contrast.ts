/** Kontrastverhältnis nach WCAG 2.1 für Hex-Farben. */
export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.trim().replace('#', '');
  if (h.length === 3)
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`Keine Hex-Farbe: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [light, dark] = la > lb ? [la, lb] : [lb, la];
  return (light + 0.05) / (dark + 0.05);
}

/**
 * Fokusanzeige auf einem Grund: Trägt das Gelb allein (3 zu 1), oder braucht
 * es den dunklen Rand (`--focus-ring`), der dann selbst 3 zu 1 gegen den Grund
 * hat? `null` heißt, keins von beiden reicht. Dass sich Gelb und Rand
 * voneinander abheben, prüft ein eigenes Farbpaar.
 */
export function focusOnGround(focus: string, rim: string, ground: string) {
  const alone = contrast(focus, ground);
  const rimOnGround = contrast(rim, ground);
  const carriedBy: 'Gelb' | 'Rand' | null = alone >= 3 ? 'Gelb' : rimOnGround >= 3 ? 'Rand' : null;
  return { alone, rimOnGround, carriedBy };
}

/** Liest die Variablenblöcke aus tokens.css. */
export function readBlocks(css: string): Map<string, Map<string, string>> {
  const blocks = new Map<string, Map<string, string>>();
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of withoutComments.matchAll(pattern)) {
    const selector = (match[1] ?? '').trim();
    const values = blocks.get(selector) ?? new Map<string, string>();
    for (const line of (match[2] ?? '').split(';')) {
      const m = /^\s*(--[\w-]+)\s*:\s*([\s\S]+?)\s*$/.exec(line);
      if (m?.[1] && m[2]) values.set(m[1], m[2]);
    }
    blocks.set(selector, values);
  }
  return blocks;
}

/** Mischt zwei Hex-Farben wie `color-mix(in srgb, a share, b)`. */
export function mixColors(a: string, share: number, b: string): string {
  const [x, y] = [hexToRgb(a), hexToRgb(b)];
  return `#${x
    .map((value, i) =>
      Math.round(value * share + y[i]! * (1 - share))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Löst ein Token, `var(--x)` oder `color-mix(in srgb, A n%, B)` zu einem Hex-Wert auf. */
export function resolveColor(values: Map<string, string>, expression: string): string {
  const plain = expression.trim();
  const mix = /^color-mix\(in srgb,\s*(.+?)\s+(\d+(?:\.\d+)?)%,\s*(.+)\)$/.exec(plain);
  if (mix) {
    return mixColors(
      resolveColor(values, mix[1]!),
      Number(mix[2]) / 100,
      resolveColor(values, mix[3]!),
    );
  }
  const name = /^var\((--[\w-]+)\)$/.exec(plain)?.[1] ?? plain;
  if (!name.startsWith('--')) return name;
  const value = resolve(values, name);
  return value.startsWith('color-mix(') ? resolveColor(values, value) : value;
}

/** Löst var()-Verweise auf, bis ein Hex-Wert übrig bleibt. */
export function resolve(values: Map<string, string>, name: string, depth = 0): string {
  if (depth > 10) throw new Error(`Zirkulärer Verweis bei ${name}`);
  const value = values.get(name);
  if (!value) throw new Error(`Variable fehlt: ${name}`);
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  if (reference?.[1]) return resolve(values, reference[1], depth + 1);
  return value;
}
