/** Ladeanzeige als sich faltendes Papier. Bei reduzierter Bewegung ruht die Falte. */
export function Loader({ text = 'Wird geladen' }: { text?: string }) {
  return (
    <div className="loader" role="status">
      <span className="loader__fold" aria-hidden="true">
        <span />
        <span />
      </span>
      <span className="loader__text">{text}</span>
    </div>
  );
}
