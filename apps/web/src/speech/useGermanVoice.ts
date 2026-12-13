import { useEffect, useState } from 'react';
import { pickGermanLocalVoice } from './voices.ts';

interface DeviceVoices {
  /** Die deutsche Stimme auf dem Gerät, `null` ohne eine, `undefined` vor der Prüfung */
  voice: SpeechSynthesisVoice | null | undefined;
  /** Alle Stimmen auf dem Gerät, für Wendungen in einer anderen Sprache */
  voices: SpeechSynthesisVoice[];
}

/**
 * Prüft die Stimmen beim Start und bei jedem `voiceschanged`. Liefert die
 * deutsche Stimme auf dem Gerät und alle Stimmen auf dem Gerät. Stimmen aus
 * dem Netz zählen nicht.
 */
export function useDeviceVoices(): DeviceVoices {
  const [state, setState] = useState<DeviceVoices>({ voice: undefined, voices: [] });
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setState({ voice: null, voices: [] });
      return;
    }
    const synth = window.speechSynthesis;
    const update = () => {
      const all = synth.getVoices();
      setState({
        voice: pickGermanLocalVoice(all) ?? null,
        voices: all.filter((entry) => entry.localService === true),
      });
    };
    update();
    synth.addEventListener('voiceschanged', update);
    // Manche Browser melden die Stimmen spät und ohne Ereignis.
    const late = window.setTimeout(update, 1500);
    return () => {
      synth.removeEventListener('voiceschanged', update);
      window.clearTimeout(late);
    };
  }, []);
  return state;
}

/** Die deutsche Stimme auf dem Gerät oder `null`, wenn es keine gibt. */
export function useGermanVoice() {
  return useDeviceVoices().voice;
}
