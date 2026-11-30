/** Abstand zwischen zwei Rahmen in Pixeln */
export const GAP = 24;

/** Größte Kachel, mit der alle Bilder ohne Scrollen auf die Fläche passen */
export function fitMosaic(count: number, width: number, height: number, gap = GAP) {
  let best = { columns: 1, size: 0 };
  for (let columns = 1; columns <= Math.max(1, count); columns += 1) {
    const rows = Math.ceil(count / columns);
    const size = Math.min(
      (width - gap * (columns - 1)) / columns,
      (height - gap * (rows - 1)) / rows,
    );
    if (size > best.size) best = { columns, size };
  }
  return { columns: best.columns, size: Math.floor(best.size) };
}
