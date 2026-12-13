import { describe, expect, it } from 'vitest';
import {
  pickGermanLocalVoice,
  sentences,
  speechPlan,
  type VoiceLike,
} from '../src/speech/voices.ts';

const voice = (
  name: string,
  lang: string,
  localService: boolean,
  isDefault = false,
): VoiceLike => ({
  name,
  lang,
  localService,
  default: isDefault,
});

describe('Stimme zum Vorlesen', () => {
  it('wählt nie eine deutsche Stimme aus dem Netz', () => {
    const remote = voice('Netzstimme Deutsch', 'de-DE', false, true);
    expect(pickGermanLocalVoice([remote])).toBeUndefined();
    expect(pickGermanLocalVoice([remote, voice('Local English', 'en-US', true)])).toBeUndefined();
  });

  it('wählt die deutsche Stimme auf dem Gerät, bevorzugt de-DE und die Voreinstellung', () => {
    const austria = voice('Gerät Österreich', 'de-AT', true);
    const germany = voice('Gerät Deutschland', 'de_DE', true);
    const preferred = voice('Gerät Standard', 'de-DE', true, true);
    expect(pickGermanLocalVoice([austria])).toBe(austria);
    expect(pickGermanLocalVoice([austria, germany])).toBe(germany);
    expect(
      pickGermanLocalVoice([voice('Netz', 'de-DE', false, true), austria, germany, preferred]),
    ).toBe(preferred);
  });

  it('liest Wendungen einer anderen Sprache mit einer Stimme dieser Sprache auf dem Gerät', () => {
    const german = voice('Gerätestimme', 'de-DE', true);
    const sorbian = voice('Gerät Obersorbisch', 'hsb_DE', true);
    const parts = [
      { text: '„' },
      { text: 'Dobry dźeń', lang: 'hsb' },
      { text: '“ heißt Guten Tag.' },
    ];
    // Ein Teil nur aus Satzzeichen wird nicht eigens gesprochen
    expect(speechPlan(parts, german, [german, sorbian])).toEqual([
      { text: 'Dobry dźeń', voice: sorbian },
      { text: '“ heißt Guten Tag.', voice: german },
    ]);
  });

  it('spricht ohne Stimme der Sprache die Wendung nicht mit der deutschen Stimme, sondern sagt das', () => {
    const german = voice('Gerätestimme', 'de-DE', true);
    const remote = voice('Netzstimme Obersorbisch', 'hsb', false);
    const parts = [
      { text: '„' },
      { text: 'Dobry dźeń', lang: 'hsb' },
      { text: '“ heißt „Guten Tag“. Danke heißt „' },
      { text: 'Dźakuju so', lang: 'hsb' },
      { text: '“. Die Stadt heißt ' },
      { text: 'Budyšin', lang: 'hsb' },
      { text: '.' },
    ];
    expect(speechPlan(parts, german, [german, remote])).toEqual([
      {
        text: '„Wörter auf Obersorbisch“ heißt „Guten Tag“. Danke heißt „Wörter auf Obersorbisch“. Die Stadt heißt ein Wort auf Obersorbisch.',
        voice: german,
      },
    ]);
    expect(speechPlan([{ text: 'Grüß Gott' }], german, [german])).toEqual([
      { text: 'Grüß Gott', voice: german },
    ]);
  });

  it('zerlegt Texte in Sätze mit ihrer Lage', () => {
    const text = 'Wie hoch liegt die Aussicht? Stellt eure Schätzung ein. Los!';
    const parts = sentences(text);
    expect(parts.map((part) => part.text)).toEqual([
      'Wie hoch liegt die Aussicht?',
      'Stellt eure Schätzung ein.',
      'Los!',
    ]);
    for (const part of parts) expect(text.slice(part.start, part.end)).toBe(part.text);
  });

  it('trennt nicht an Satzzeichen in Anführungszeichen mitten im Satz', () => {
    const text = 'Tippt in „Was ist das?“ das passende Wort an. Dann prüft ihr.';
    expect(sentences(text).map((part) => part.text)).toEqual([
      'Tippt in „Was ist das?“ das passende Wort an.',
      'Dann prüft ihr.',
    ]);
    expect(sentences('„Fertig?“ Ja.').map((part) => part.text)).toEqual(['„Fertig?“', 'Ja.']);
  });
});
