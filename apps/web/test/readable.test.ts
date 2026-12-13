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

  it('liest Inhalt in Schaltflächen nur, wenn er mit data-vorlesen zum Inhalt gehört', () => {
    const choice = element(
      '<li><button><span data-vorlesen="">Felsen</span><span data-vorlesen="">gehört zu <span lang="de">Bastei</span></span></button><button>Lösen</button></li>',
    );
    const [term, partner] = [...choice.querySelectorAll('[data-vorlesen]')];
    expect(silentBlock(term!)).toBe(false);
    expect(silentBlock(partner!)).toBe(false);
    expect(sentencesOf(term!).map((sentence) => sentence.text)).toEqual(['Felsen']);
    expect(sentencesOf(partner!).map((sentence) => sentence.text)).toEqual(['gehört zu Bastei']);
    const unmarked = element('<div><button><span>Lösen</span></button></div>');
    expect(silentBlock(unmarked.querySelector('span')!)).toBe(true);
  });

  it('liest bei data-vorlesen mit Wert den Wert Satz für Satz und hebt das ganze Element hervor', () => {
    const piece = element(
      '<button data-vorlesen="Platz 1, oben links. Fels mit Baum."><svg aria-hidden="true"></svg></button>',
    );
    expect(silentBlock(piece)).toBe(false);
    expect(
      sentencesOf(piece).map(({ text, whole, start, end }) => ({ text, whole, start, end })),
    ).toEqual([
      { text: 'Platz 1, oben links.', whole: true, start: 0, end: 0 },
      { text: 'Fels mit Baum.', whole: true, start: 0, end: 0 },
    ]);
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

  it('nennt die Sprache jedes Teils eines Satzes, Deutsch ohne Angabe', () => {
    const explanation = element(
      '<p lang="de">„<span lang="hsb">Dobry dźeń</span>“ heißt Guten Tag. Die Stadt heißt <span lang="hsb">Budyšin</span>.</p>',
    );
    expect(sentencesOf(explanation).map((sentence) => sentence.parts)).toEqual([
      [{ text: '„' }, { text: 'Dobry dźeń', lang: 'hsb' }, { text: '“ heißt Guten Tag.' }],
      [{ text: 'Die Stadt heißt ' }, { text: 'Budyšin', lang: 'hsb' }, { text: '.' }],
    ]);
    // Ein Paar beim Zuordnen: zwei Teile ohne Leerzeichen, der eingefügte Punkt gehört zum ersten
    const pair = element('<li><strong>Bautzen</strong><span lang="hsb">Budyšin</span></li>');
    expect(sentencesOf(pair).map((sentence) => sentence.parts)).toEqual([
      [{ text: 'Bautzen.' }],
      [{ text: 'Budyšin', lang: 'hsb' }],
    ]);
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
