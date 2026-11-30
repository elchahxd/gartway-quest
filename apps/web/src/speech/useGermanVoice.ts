import { useEffect, useState } from 'react';
import { pickGermanLocalVoice } from './voices.ts';

/**
 * Prüft die Stimmen beim Start und bei jedem `voiceschanged`. Liefert die
 * deutsche Stimme auf dem Gerät oder `null`, wenn es keine gibt.
 */
export function useGermanVoice() {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null | undefined>(undefined);
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoice(null);
      return;
    }
    const synth = window.speechSynthesis;
    const update = () => setVoice(pickGermanLocalVoice(synth.getVoices()) ?? null);
    update();
    synth.addEventListener('voiceschanged', update);
    // Manche Browser melden die Stimmen spät und ohne Ereignis.
    const late = window.setTimeout(update, 1500);
    return () => {
      synth.removeEventListener('voiceschanged', update);
      window.clearTimeout(late);
    };
  }, []);
  return voice;
}
