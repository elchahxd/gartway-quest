import { useState } from 'react';
import { Link } from 'react-router';
import { Icon } from '../design/Icon.tsx';
import { SettingsPanel } from '../settings/SettingsPanel.tsx';

/**
 * Kopfleiste des Lehrkräftebereichs. Dieselbe Farbwelt wie im Spiel, aber
 * ruhig: keine Sammelkiste, kein Abgleich-Fähnchen, kein Spielschmuck.
 */
export function TeacherHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header teacher-header">
      <a className="skip-link" href="#inhalt">
        Zum Inhalt springen
      </a>
      <Link to="/lehrkraefte" className="site-header__brand teacher-header__brand">
        <svg width="30" height="30" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
          <path d="M5 30 20 6l15 24Z" fill="var(--forest)" />
          <path d="M20 6l15 24H20Z" fill="var(--forest-deep)" />
          <path
            d="M3 31c8-5 26-5 34 0"
            fill="none"
            stroke="var(--river)"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </svg>
        <span>
          Gartway Quest <span className="teacher-header__area">Lehrkräftebereich</span>
        </span>
      </Link>
      <nav className="teacher-header__nav" aria-label="Bereiche">
        <Link to="/" className="teacher-header__link">
          <Icon name="map" size={20} />
          Zur Karte
        </Link>
      </nav>
      <p className="site-header__demo">Demo von Gartway mit Beispielinhalten</p>
      <div className="site-header__end">
        <button
          type="button"
          className="site-header__settings"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
        >
          <Icon name="settings" />
          <span>Einstellungen</span>
        </button>
      </div>
      <SettingsPanel open={open} onClose={() => setOpen(false)} />
    </header>
  );
}
