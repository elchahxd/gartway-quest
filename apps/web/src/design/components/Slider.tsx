import { useId, useState, type CSSProperties } from 'react';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  /** Neuer Wert und der Weg, über den er kam */
  onChange: (value: number, via: 'slider' | 'number') => void;
  /** zusätzlich ein Zahlenfeld zur genauen Eingabe */
  withNumberInput?: boolean;
  numberInputLabel?: string;
  description?: string;
  disabled?: boolean;
}

/** Schieberegler mit großer Griffläche und optionalem Zahlenfeld. Beide sind gleichwertig. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
  withNumberInput,
  numberInputLabel,
  description,
  disabled,
}: Props) {
  const id = useId();
  // Während des Tippens zeigt das Feld genau die Eingabe. Gerundet wird erst im Wert,
  // sonst würde aus „724“ bei Schrittweite 10 Zeichen für Zeichen „10“, „100“ und „1000“.
  const [draft, setDraft] = useState<string | null>(null);
  const fill = ((value - min) / (max - min)) * 100;
  const clamp = (number: number) => Math.min(max, Math.max(min, number));
  return (
    <div className="slider">
      <label htmlFor={`${id}-range`} className="slider__label">
        {label}
      </label>
      {description && (
        <p id={`${id}-description`} className="slider__description">
          {description}
        </p>
      )}
      <div className="slider__row">
        <input
          id={`${id}-range`}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-valuetext={unit ? `${value} ${unit}` : String(value)}
          aria-describedby={description ? `${id}-description` : undefined}
          onChange={(event) => onChange(Number(event.target.value), 'slider')}
          className="slider__range"
          style={{ '--fill': `${fill}%` } as CSSProperties}
        />
        {withNumberInput && (
          <div className="slider__number">
            <label htmlFor={`${id}-number`} className="visually-hidden">
              {numberInputLabel ?? label}
            </label>
            <input
              id={`${id}-number`}
              type="number"
              inputMode="numeric"
              min={min}
              max={max}
              step={step}
              value={draft ?? value}
              disabled={disabled}
              onChange={(event) => {
                setDraft(event.target.value);
                const number = Number(event.target.value);
                if (event.target.value.trim() !== '' && Number.isFinite(number)) {
                  onChange(clamp(number), 'number');
                }
              }}
              onBlur={() => setDraft(null)}
              className="slider__number-input"
            />
            {unit && <span className="slider__unit">{unit}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
