/**
 * Kleines Balkendiagramm neben einer Angabe wie „4 von 8“. Der Text daneben
 * trägt den Wert, der Balken zeigt ihn nur auf einen Blick und bleibt für
 * Screenreader verborgen.
 */
export function MiniBar({ part, total }: { part: number; total: number }) {
  const share = total > 0 ? Math.min(1, part / total) : 0;
  return (
    <span className="mini-bar" aria-hidden="true">
      <span className="mini-bar__fill" style={{ inlineSize: `${share * 100}%` }} />
    </span>
  );
}
