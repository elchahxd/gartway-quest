import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { announce, AnnounceRegions } from '../src/design/announce.tsx';
import { StatusMessage } from '../src/design/components/StatusMessage.tsx';

/**
 * Statusmeldungen (WCAG 4.1.3): Die Region steht schon im DOM, bevor ihr Text
 * kommt. Eine Region, die mit ihrem Text entsteht, sagen Screenreader nicht an.
 */

const region = (kind: 'status' | 'alert') =>
  document.querySelector<HTMLElement>(`#ansagen [data-ansage="${kind}"]`)!;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  // Eine Eingabe beendet den Aufbau der Ansicht, danach wird angesagt
  document.dispatchEvent(new KeyboardEvent('keydown'));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Ansagen', () => {
  it('setzen den Text erst, wenn die Region schon steht, und leeren sie vorher', () => {
    render(<AnnounceRegions id="ansagen" />);
    const status = region('status');
    expect(status.getAttribute('role')).toBe('status');
    expect(status.textContent).toBe('');

    announce('Freigabe gespeichert.');
    expect(status.textContent).toBe('');
    act(() => vi.advanceTimersByTime(100));
    expect(region('status')).toBe(status);
    expect(status.textContent).toBe('Freigabe gespeichert.');

    // Dieselbe Meldung noch einmal: erst leer, dann wieder gesetzt
    announce('Freigabe gespeichert.');
    expect(status.textContent).toBe('');
    act(() => vi.advanceTimersByTime(100));
    expect(status.textContent).toBe('Freigabe gespeichert.');

    // Später leert sich die Region, alte Meldungen bleiben nicht stehen
    act(() => vi.advanceTimersByTime(7000));
    expect(status.textContent).toBe('');
  });

  it('fassen Meldungen aus einem Takt zusammen und sagen Fehler über role="alert" an', () => {
    render(<AnnounceRegions id="ansagen" />);
    announce('Bereit für unterwegs.');
    announce('Euer Bild ist eingereicht.');
    announce('Das hat nicht geklappt.', 'alert');
    act(() => vi.advanceTimersByTime(100));
    expect(region('status').textContent).toBe('Bereit für unterwegs. Euer Bild ist eingereicht.');
    expect(region('alert').getAttribute('role')).toBe('alert');
    expect(region('alert').textContent).toBe('Das hat nicht geklappt.');
  });

  it('StatusMessage ist selbst keine Region und meldet ihren Text an die Region der App', () => {
    const { rerender } = render(
      <>
        <AnnounceRegions id="ansagen" />
        <p>Ansicht</p>
      </>,
    );
    const status = region('status');
    rerender(
      <>
        <AnnounceRegions id="ansagen" />
        <StatusMessage kind="success">Freigabe gespeichert.</StatusMessage>
      </>,
    );
    expect(document.querySelector('.status-message')?.getAttribute('role')).toBeNull();
    act(() => vi.advanceTimersByTime(100));
    expect(region('status')).toBe(status);
    expect(status.textContent).toBe('Freigabe gespeichert.');

    rerender(
      <>
        <AnnounceRegions id="ansagen" />
        <StatusMessage kind="problem">Das Speichern hat nicht geklappt.</StatusMessage>
      </>,
    );
    act(() => vi.advanceTimersByTime(100));
    expect(region('alert').textContent).toBe('Das Speichern hat nicht geklappt.');
  });

  it('behalten die Sprache einer Wendung in der Meldung (WCAG 3.1.2)', () => {
    const { rerender } = render(<AnnounceRegions id="ansagen" />);
    rerender(
      <>
        <AnnounceRegions id="ansagen" />
        <StatusMessage kind="success">
          <p>
            „<span lang="hsb">Dźakuju so</span>“ heißt Danke.
          </p>
        </StatusMessage>
      </>,
    );
    act(() => vi.advanceTimersByTime(100));
    const status = region('status');
    expect(status.textContent).toBe('„Dźakuju so“ heißt Danke.');
    expect(status.querySelector('[lang="hsb"]')?.textContent).toBe('Dźakuju so');
    // Nur Text und Sprache kommen in die Region, keine Elemente der Ansicht
    expect([...status.querySelectorAll('*')].map((node) => node.tagName)).toEqual(['SPAN']);
  });

  it('sagt eine Meldung nicht an, die mit der Ansicht erscheint, bevor jemand etwas tut', async () => {
    vi.resetModules();
    const fresh = await import('../src/design/announce.tsx');
    const { StatusMessage: Message } = await import('../src/design/components/StatusMessage.tsx');
    fresh.markViewChange();
    render(
      <>
        <fresh.AnnounceRegions id="ansagen" />
        <Message kind="info">Diese Lerngruppe ist eine Kopie.</Message>
      </>,
    );
    act(() => vi.advanceTimersByTime(100));
    expect(region('status').textContent).toBe('');
  });
});
