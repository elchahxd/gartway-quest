import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from '../design/Icon.tsx';
import { SettingsPanel } from '../settings/SettingsPanel.tsx';
import { SyncFlag } from '../offline/OfflineUi.tsx';
import { useGroup } from '../offline/GroupProvider.tsx';

/**
 * Kopfleiste jeder Ansicht im Spielbereich: Wortmarke, Demohinweis und
 * die feste Schaltfläche für die Einstellungen.
 */
export function Header({ middle, end }: { middle?: ReactNode; end?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { access } = useGroup();
  return (
    <header className="site-header">
      <a className="skip-link" href="#inhalt">
        Zum Inhalt springen
      </a>
      <Link to="/" className="site-header__brand" aria-label="Gartway Quest, zur Karte">
        <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
          <path d="M5 30 20 6l15 24Z" fill="var(--forest)" />
          <path d="M20 6l15 24H20Z" fill="var(--forest-deep)" />
          <path
            d="M3 31c8-5 26-5 34 0"
            fill="none"
            stroke="var(--river)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path d="M15 16h10" stroke="var(--candle-500)" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <span>Gartway Quest</span>
      </Link>
      {middle && <div className="site-header__middle">{middle}</div>}
      <p className="site-header__demo">Demo von Gartway mit Beispielinhalten</p>
      <div className="site-header__end">
        {end}
        {access && (
          <Link to="/kiste" className="site-header__box">
            <Icon name="box" />
            <span>Kiste</span>
          </Link>
        )}
        <SyncFlag />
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
