import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Button } from '../design/components/index.ts';
import { useSettings } from '../settings/settings.tsx';
import { collect, type Sentence } from './readable.ts';
import { useRecordings, useStoredRecordings } from './recordings.ts';
import { useDeviceVoices } from './useGermanVoice.ts';
import { RATE, speechPlan } from './voices.ts';

/** Bereich eines Satzes im Text eines Elements, für die Hervorhebung */
function rangeOf(sentence: Sentence): Range | null {
  const walker = document.createTreeWalker(sentence.node, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let offset = 0;
  let started = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.textContent?.length ?? 0;
    if (!started && sentence.start < offset + length) {
      range.setStart(node, sentence.start - offset);
      started = true;
    }
    if (started && sentence.end <= offset + length) {
      range.setEnd(node, sentence.end - offset);
      return range;
    }
    offset += length;
  }
  return null;
}

interface HighlightRegistry {
  set(name: string, value: unknown): void;
  delete(name: string): void;
}
const highlights = (): HighlightRegistry | undefined =>
  (globalThis as { CSS?: { highlights?: HighlightRegistry } }).CSS?.highlights;
const HighlightClass = (globalThis as { Highlight?: new (range: Range) => unknown }).Highlight;

/**
 * Vorleseleiste. Sie erscheint, wenn „Vorlesen“ eingeschaltet ist und das
 * Gerät eine deutsche Stimme hat, die ohne Netz arbeitet. Ohne eine solche
 * Stimme spielt sie vorab erzeugte Aufnahmen ab, soweit es für die Sätze der
 * Ansicht welche gibt. Jeder Satz wird einzeln gesprochen und beim Start
 * hervorgehoben.
 */
export function ReadAloudBar() {
  const { settings } = useSettings();
  const { voice, voices } = useDeviceVoices();
  const recordings = useRecordings(voice === null);
  useStoredRecordings(settings.readAloud && voice === null && !!recordings);
  const location = useLocation();
  const [state, setState] = useState<'idle' | 'speaking' | 'paused'>('idle');
  const [current, setCurrent] = useState<string>();
  const [notice, setNotice] = useState<string>();
  /** Hinweis, dass Sätze ohne Aufnahme übersprungen werden. Er bleibt, bis die Ansicht wechselt. */
  const [gaps, setGaps] = useState<string>();
  const queue = useRef<Sentence[]>([]);
  const index = useRef(0);
  const marked = useRef<Element | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  /** Zählt jeden Start eines Satzes und jedes Stopp. Ein altes `onend` spricht dann nicht weiter. */
  const run = useRef(0);
  /**
   * Pause gedrückt. Endet der Satz trotzdem, wie oft in Chrome und Edge unter
   * Windows, merkt sich die Leiste hier, wo es mit „Fortsetzen“ weitergeht.
   */
  const paused = useRef(false);
  const resumeWith = useRef<(() => void) | null>(null);

  const clearMark = () => {
    highlights()?.delete('vorlesen');
    marked.current?.classList.remove('read-aloud--current');
    marked.current = null;
  };

  const stop = useCallback(() => {
    // „Weiter“ und „Stopp“ verschwinden. Stand der Fokus dort, geht er an die Umschalttaste.
    const active = document.activeElement;
    if (active && active !== toggle.current && bar.current?.contains(active)) {
      refocus.current = true;
    }
    run.current += 1;
    paused.current = false;
    resumeWith.current = null;
    window.speechSynthesis?.cancel();
    if (audio.current) {
      audio.current.onended = null;
      audio.current.pause();
    }
    clearMark();
    setState('idle');
    setCurrent(undefined);
    setNotice(undefined);
  }, []);

  const speakAt = useCallback(
    (position: number) => {
      const sentence = queue.current[position];
      const recording = sentence && recordings?.get(sentence.text);
      if (!sentence || (!voice && !recording)) {
        stop();
        return;
      }
      index.current = position;
      // Auch „Weiter“ in der Pause liest den nächsten Satz, die Pause endet damit
      paused.current = false;
      resumeWith.current = null;
      clearMark();
      const range = sentence.whole ? null : rangeOf(sentence);
      if (range && HighlightClass && highlights()) {
        highlights()!.set('vorlesen', new HighlightClass(range));
      } else {
        sentence.node.classList.add('read-aloud--current');
      }
      marked.current = sentence.node;
      sentence.node.scrollIntoView({ block: 'nearest' });
      setCurrent(sentence.text);
      const next = () => {
        if (index.current === position) speakAt(position + 1);
      };
      if (voice) {
        // Deutsch mit der deutschen Stimme, Wendungen in anderer Sprache mit ihrer Stimme oder als Hinweis auf die Sprache
        const synth = window.speechSynthesis;
        const plan = speechPlan(sentence.parts, voice, voices);
        const turn = ++run.current;
        const sayFrom = (step: number) => {
          const entry = plan[step];
          if (!entry) {
            next();
            return;
          }
          const utterance = new SpeechSynthesisUtterance(entry.text);
          utterance.voice = entry.voice;
          utterance.lang = entry.voice.lang;
          utterance.rate = RATE[settings.tempo];
          utterance.onend = () => {
            if (run.current !== turn) return;
            if (paused.current) resumeWith.current = () => sayFrom(step + 1);
            else sayFrom(step + 1);
          };
          synth.speak(utterance);
        };
        synth.cancel();
        // War die Stimme angehalten, spräche sie den neuen Satz sonst nicht
        if (synth.paused) synth.resume();
        sayFrom(0);
      } else if (recording) {
        // Ein Element für alle Sätze. Safari erlaubt das Weiterspielen dann ohne neuen Tipp.
        const player = (audio.current ??= new Audio());
        player.onended = next;
        player.src = recording;
        player.defaultPlaybackRate = RATE[settings.tempo];
        player.playbackRate = RATE[settings.tempo];
        player.play().catch(stop);
      }
      setState('speaking');
    },
    [voice, voices, recordings, settings.tempo, stop],
  );

  useEffect(() => {
    if (state !== 'idle' || !refocus.current) return;
    refocus.current = false;
    toggle.current?.focus();
  }, [state]);

  useEffect(() => stop, [location.pathname, stop]);
  useEffect(() => setGaps(undefined), [location.pathname]);
  useEffect(() => {
    if (!settings.readAloud) stop();
  }, [settings.readAloud, stop]);

  const start = () => {
    const all = collect();
    // Aufnahmen sprechen Deutsch. Ein Satz mit einer Wendung in anderer Sprache bleibt ohne Aufnahme.
    queue.current = voice
      ? all
      : all.filter(
          (sentence) =>
            recordings?.has(sentence.text) && sentence.parts.every((part) => !part.lang),
        );
    if (queue.current.length === 0) {
      setGaps(undefined);
      setNotice(
        'Für diese Ansicht gibt es keine Aufnahme. Aufnahmen gibt es für den Schnellweg und die Bastei.',
      );
      return;
    }
    // Fehlen Aufnahmen für einen Teil der Sätze, sagt die Leiste das, statt sie still zu überspringen
    setGaps(
      queue.current.length < all.length
        ? `Für diese Ansicht gibt es nur für ${queue.current.length} von ${all.length} Sätzen eine Aufnahme. Die anderen Sätze überspringt das Vorlesen.`
        : undefined,
    );
    speakAt(0);
  };

  if (!settings.readAloud || !(voice || recordings)) return null;

  return (
    <div ref={bar} className="read-aloud" role="region" aria-label="Vorlesen">
      <p className="read-aloud__current" aria-hidden="true">
        {notice ?? current ?? 'Liest die Ansicht Satz für Satz vor.'}
      </p>
      <p className="visually-hidden" role="status">
        {notice ?? gaps}
      </p>
      <div className="read-aloud__buttons">
        {/* Eine Taste für Start, Pause und Fortsetzen: Sie bleibt dasselbe Element und behält den Fokus */}
        <Button
          ref={toggle}
          icon={state === 'idle' ? 'speaker' : state === 'speaking' ? 'pause' : 'play'}
          onClick={() => {
            if (state === 'idle') {
              start();
            } else if (state === 'speaking') {
              paused.current = true;
              if (voice) window.speechSynthesis.pause();
              else audio.current?.pause();
              setState('paused');
            } else {
              paused.current = false;
              setState('speaking');
              if (voice) {
                window.speechSynthesis.resume();
                // Endete der Satz in der Pause, geht es mit dem nächsten weiter
                const go = resumeWith.current;
                resumeWith.current = null;
                go?.();
              } else {
                audio.current?.play().catch(stop);
              }
            }
          }}
        >
          {state === 'idle' ? 'Vorlesen starten' : state === 'speaking' ? 'Pause' : 'Fortsetzen'}
        </Button>
        {state !== 'idle' && (
          <>
            <Button variant="secondary" icon="forward" onClick={() => speakAt(index.current + 1)}>
              Weiter
            </Button>
            <Button variant="quiet" icon="close" onClick={stop}>
              Stopp
            </Button>
          </>
        )}
      </div>
      {gaps && !notice && <p className="read-aloud__note">{gaps}</p>}
    </div>
  );
}
