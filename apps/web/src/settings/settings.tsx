import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

/** Einstellungen gelten je Gerät und liegen nur im Browser. */
export interface Settings {
  readAloud: boolean;
  plainLanguage: boolean;
  /** 100 bis 200 Prozent */
  fontScalePercent: number;
  contrast: 'standard' | 'high';
  theme: 'day' | 'evening';
  tempo: 'calm' | 'normal' | 'brisk';
  reduceMotion: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  readAloud: false,
  plainLanguage: false,
  fontScalePercent: 100,
  contrast: 'standard',
  theme: 'day',
  tempo: 'normal',
  reduceMotion: false,
};

export const SETTINGS_STORAGE_KEY = 'gartway-quest.settings';

const TEMPO_FACTOR: Record<Settings['tempo'], number> = { calm: 1.15, normal: 1, brisk: 0.75 };

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const stored = JSON.parse(raw) as Partial<Settings>;
    const scale = Number(stored.fontScalePercent);
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      fontScalePercent: Number.isFinite(scale) ? Math.min(200, Math.max(100, scale)) : 100,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Überträgt die Einstellungen auf das Wurzelelement, damit CSS sie sofort nutzt. */
export function applySettings(settings: Settings, root: HTMLElement = document.documentElement) {
  root.dataset.contrast = settings.contrast;
  root.dataset.theme = settings.theme;
  root.dataset.motion = settings.reduceMotion ? 'reduced' : 'full';
  root.dataset.language = settings.plainLanguage ? 'plain' : 'standard';
  root.style.setProperty('--font-scale', String(settings.fontScalePercent / 100));
  // Ab 150 Prozent ordnen sich Schaltflächen auf schmalen Geräten anders an
  root.dataset.textSize = settings.fontScalePercent >= 150 ? 'large' : 'standard';
  root.style.setProperty('--tempo-factor', String(TEMPO_FACTOR[settings.tempo]));
}

interface SettingsContextValue {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);

  useEffect(() => {
    applySettings(settings);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ohne Speicher gelten die Einstellungen nur bis zum Neuladen.
    }
  }, [settings]);

  const update = useCallback(
    (patch: Partial<Settings>) => setSettings((previous) => ({ ...previous, ...patch })),
    [],
  );
  const reset = useCallback(() => setSettings(DEFAULT_SETTINGS), []);
  const value = useMemo(() => ({ settings, update, reset }), [settings, update, reset]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings außerhalb von SettingsProvider');
  return context;
}

function systemPrefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Bewegung ist reduziert, wenn das System oder die Einstellung es verlangt. */
export function useReducedMotion(): boolean {
  const { settings } = useSettings();
  const [system, setSystem] = useState(systemPrefersReducedMotion);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setSystem(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return settings.reduceMotion || system;
}

export function useTempoFactor(): number {
  return TEMPO_FACTOR[useSettings().settings.tempo];
}
