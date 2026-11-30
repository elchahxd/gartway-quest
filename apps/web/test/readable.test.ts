import { describe, expect, it } from 'vitest';
import { sentencesOf, silentBlock, spokenText } from '../src/speech/readable.ts';

function element(html: string) {
  const host = document.createElement('div');
  host.innerHTML = html;
  return host.firstElementChild!;
}

describe('Text für die Vorleseleiste', () => {
  it('trennt Teile, die ohne Leerzeichen aneinanderstoßen, mit einem Satzende', () => {
    const hint = element(
      '<li><span>Hinweis</span><span>Ein Haus mit vier Stockwerken ist ungefähr 12 Meter hoch.</span></li>',
    );
    expect(sentencesOf(hint).map((part) => part.text)).toEqual([
      'Hinweis.',
      'Ein Haus mit vier Stockwerken ist ungefähr 12 Meter hoch.',
    ]);
    const card = element(
      '<li><span>1851</span><span>Die Brücke aus Stein wird gebaut.</span></li>',
    );
    expect(spokenText(card).text).toBe('1851. Die Brücke aus Stein wird gebaut.');
  });

  it('lässt Schmuck, Text nur für Screenreader und Schaltflächen weg', () => {
    const card = element(
      '<li><span aria-hidden="true">2</span><span>Sand im Meer</span><button><span class="visually-hidden">nach oben</span></button></li>',
    );
    expect(spokenText(card).text).toBe('Sand im Meer');
  });

  it('liest zugeklappte Details nicht, nur ihre Überschrift', () => {
    const box = element(
      '<section><p>Bereit für unterwegs</p><details><summary><p>Details</p></summary><div><p>Geprüft wurden 110 Dateien.</p></div></details></section>',
    );
    const [ready, summary, inside] = [...box.querySelectorAll('p')];
    expect([ready, summary, inside].map((block) => silentBlock(block!))).toEqual([
      false,
      false,
      true,
    ]);
    box.querySelector('details')!.open = true;
    expect(silentBlock(inside!)).toBe(false);
    expect(silentBlock(element('<nav><p>Zur Karte</p></nav>').firstElementChild!)).toBe(true);
  });

  it('lässt Text mit Leerzeichen und Auszeichnung im Satz, wie er ist', () => {
    const reward = element('<p><strong>Sandstein</strong> kommt in eure Sammelkiste.</p>');
    expect(spokenText(reward).text).toBe('Sandstein kommt in eure Sammelkiste.');
  });

  it('nennt die Lage jedes Satzes im ursprünglichen Text für die Hervorhebung', () => {
    const hint = element(
      '<li><span aria-hidden="true">✓</span><span>Hinweis</span><span>Ein Satz. Noch einer.</span></li>',
    );
    const content = hint.textContent!;
    const parts = sentencesOf(hint);
    expect(parts.map((part) => content.slice(part.start, part.end))).toEqual([
      'Hinweis',
      'Ein Satz.',
      'Noch einer.',
    ]);
  });
});
