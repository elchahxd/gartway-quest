import { useCallback } from 'react';
import { SidePanel, Slider, Switch, Button } from '../design/components/index.ts';
import { useSettings, type Settings } from './settings.tsx';
import { useRecordings } from '../speech/recordings.ts';
import { useGermanVoice } from '../speech/useGermanVoice.ts';

const TEMPO_OPTIONS: Array<{ value: Settings['tempo']; label: string }> = [
  { value: 'calm', label: 'Ruhig' },
  { value: 'normal', label: 'Normal' },
  { value: 'brisk', label: 'Zügig' },
];

/** Einstellungen zur Darstellung. Sie gelten nur auf diesem Gerät. */
export function SettingsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, update, reset } = useSettings();
  const voice = useGermanVoice();
  const recordings = useRecordings(voice === null);
  const close = useCallback(() => onClose(), [onClose]);
  return (
    <SidePanel open={open} title="Einstellungen" onClose={close}>
      <div className="settings">
        <p className="settings__note">
          Alles gilt nur auf diesem Gerät und wird nirgends hingeschickt.
        </p>
        <Slider
          label="Schriftgröße"
          value={settings.fontScalePercent}
          min={100}
          max={200}
          step={25}
          unit="Prozent"
          withNumberInput
          numberInputLabel="Schriftgröße in Prozent"
          onChange={(value) => update({ fontScalePercent: value })}
        />
        {voice || recordings ? (
          <Switch
            label="Vorlesen"
            description={
              voice
                ? `Satz für Satz mit der Stimme „${voice.name}“ auf diesem Gerät, auch ohne Netz`
                : 'Dieses Gerät hat keine deutsche Stimme. Vorgelesen werden Aufnahmen einer freien Stimme für den Schnellweg und die Bastei, auch ohne Netz.'
            }
            checked={settings.readAloud}
            onChange={(checked) => update({ readAloud: checked })}
          />
        ) : (
          <div className="settings__unavailable" role="status">
            <strong>Vorlesen</strong>
            <span>
              {voice === null && recordings === null
                ? 'Auf diesem Gerät gibt es keine deutsche Stimme, die ohne Netz vorliest. Vorlesen ist deshalb hier nicht verfügbar. Texte gehen nie an einen Dienst im Netz.'
                : 'Die Stimmen des Geräts werden geprüft.'}
            </span>
          </div>
        )}
        <Switch
          label="Einfache Sprache"
          description="Kürzere Sätze und bekannte Wörter"
          checked={settings.plainLanguage}
          onChange={(checked) => update({ plainLanguage: checked })}
        />
        <Switch
          label="Hoher Kontrast"
          description="Kräftige Ränder, Schwarz auf Weiß"
          checked={settings.contrast === 'high'}
          onChange={(checked) => update({ contrast: checked ? 'high' : 'standard' })}
        />
        <Switch
          label="Abendstimmung"
          description="Dunkler Grund mit hellem Text"
          checked={settings.theme === 'evening'}
          onChange={(checked) => update({ theme: checked ? 'evening' : 'day' })}
        />
        <Switch
          label="Bewegung reduzieren"
          description="Keine Flüge, keine Schnipsel, kein Verschieben"
          checked={settings.reduceMotion}
          onChange={(checked) => update({ reduceMotion: checked })}
        />
        <fieldset className="settings__group">
          <legend>Tempo für Vorlesen und Animationen</legend>
          <div className="settings__choices">
            {TEMPO_OPTIONS.map((option) => (
              <label key={option.value} className="choice-chip">
                <input
                  type="radio"
                  name="tempo"
                  value={option.value}
                  checked={settings.tempo === option.value}
                  onChange={() => update({ tempo: option.value })}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Button variant="quiet" onClick={reset}>
          Alles zurücksetzen
        </Button>
      </div>
    </SidePanel>
  );
}
