interface Props {
  value: number;
  total: number;
  label: string;
  /** Kurztext, etwa „2 von 5 Spielen“ */
  text?: string;
}

/** Fortschritt als Papierkerben mit Text. Keine Punkte, kein Vergleich. */
export function Progress({ value, total, label, text }: Props) {
  const visible = text ?? `${value} von ${total}`;
  return (
    <div className="progress">
      <div
        className="progress__notches"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={value}
        aria-valuetext={visible}
      >
        {Array.from({ length: total }, (_, index) => (
          <span
            key={index}
            className={index < value ? 'progress__notch progress__notch--done' : 'progress__notch'}
          />
        ))}
      </div>
      <span className="progress__text">{visible}</span>
    </div>
  );
}
