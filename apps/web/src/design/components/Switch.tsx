import { useId } from 'react';

/** Umschalter nach dem Muster „switch“ mit sichtbarem Zustandstext. */
export function Switch({
  label,
  checked,
  onChange,
  description,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
}) {
  const id = useId();
  return (
    <div className="switch">
      <div className="switch__texts">
        <span id={`${id}-label`} className="switch__label">
          {label}
        </span>
        {description && (
          <span id={`${id}-description`} className="switch__description">
            {description}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-description` : undefined}
        className="switch__button"
        onClick={() => onChange(!checked)}
      >
        <span className="switch__track" aria-hidden="true">
          <span className="switch__thumb" />
        </span>
        <span className="switch__state" aria-hidden="true">
          {checked ? 'An' : 'Aus'}
        </span>
      </button>
    </div>
  );
}
