import { describe, expect, it } from 'vitest';
import { recordingFile } from '../speech/record.ts';
import { numberWord, spokenForm, yearWord } from '../speech/spoken.ts';

describe('Aussprache für die Aufnahmen', () => {
  it('bildet Zahlwörter von 1 bis 99', () => {
    expect(numberWord(1)).toBe('eins');
    expect(numberWord(7)).toBe('sieben');
    expect(numberWord(12)).toBe('zwölf');
    expect(numberWord(30)).toBe('dreißig');
    expect(numberWord(51)).toBe('einundfünfzig');
    expect(numberWord(99)).toBe('neunundneunzig');
    expect(() => numberWord(100)).toThrow(RangeError);
  });

  it('spricht Jahreszahlen als Hunderter', () => {
    expect(yearWord(1851)).toBe('achtzehnhunderteinundfünfzig');
    expect(yearWord(1900)).toBe('neunzehnhundert');
    expect(yearWord(1801)).toBe('achtzehnhunderteins');
    expect(yearWord(1471)).toBe('vierzehnhunderteinundsiebzig');
  });

  it('ersetzt nur Jahreszahlen, keine Mengen und keine längeren Zahlen', () => {
    expect(spokenForm('1851 entstand eine Brücke aus Sandstein.')).toBe(
      'achtzehnhunderteinundfünfzig entstand eine Brücke aus Sandstein.',
    );
    expect(spokenForm('Seit 1990 ist das so.')).toBe('Seit neunzehnhundertneunzig ist das so.');
    expect(spokenForm('Der Weg ist 1200 Meter lang.')).toBe('Der Weg ist 1200 Meter lang.');
    expect(spokenForm('Es sind 194 Meter.')).toBe('Es sind 194 Meter.');
    expect(spokenForm('Das waren 18512 Steine.')).toBe('Das waren 18512 Steine.');
    expect(spokenForm('Es sind 2024 Stufen, im Jahr 2024.')).toBe(
      'Es sind 2024 Stufen, im Jahr 2024.',
    );
  });

  it('schreibt Wörter um, die die Synthese falsch ausspricht', () => {
    expect(spokenForm('Auf der Basteibrücke mit dem Fernglas.')).toBe(
      'Auf der Bastei-Brücke mit dem Fern-Glas.',
    );
    expect(spokenForm('Die Bastei und ihre Items.')).toBe('Die Bastei und ihre Eitäms.');
    expect(spokenForm('Ein Item, fünf Minigames.')).toBe('Ein Eitem, fünf Mini-Gehms.');
  });

  it('glättet Leerzeichen und weiche Trennstriche', () => {
    expect(spokenForm('rund 194 Meter Sand­stein  ')).toBe('rund 194 Meter Sandstein');
  });

  it('benennt eine Aufnahme nach Stimme und gesprochenem Text', () => {
    expect(recordingFile('Ein Satz.')).toMatch(/^[0-9a-f]{16}\.mp3$/);
    expect(recordingFile('Ein Satz.')).toBe(recordingFile('Ein Satz.'));
    expect(recordingFile('Ein Satz.')).not.toBe(recordingFile('Ein anderer Satz.'));
  });
});
