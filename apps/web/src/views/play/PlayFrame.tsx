import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useReducedMotion } from '../../settings/settings.tsx';
import { CollectionBox } from '../../graphics/CollectionBox.tsx';
import { Header } from '../../layout/Header.tsx';
import { PaperLayers } from '../../design/PaperLayers.tsx';
import { Badge } from '../../design/components/index.ts';
import { Icon } from '../../design/Icon.tsx';
import { ItemImage } from '../../graphics/ItemImage.tsx';

export interface Scene {
  viewBox: string;
  label: string;
  back: ReactNode;
  middle: ReactNode;
  front: ReactNode;
}

export interface Reward {
  itemId: string;
  name: string;
  /** Beschreibung, Wendungen in anderer Sprache mit `lang` */
  text: ReactNode;
  /** Nach der Auflösung liegt das Item in der Sammelkiste. */
  won?: boolean;
  /** Zahl der Items in der Kiste, mit dem gewonnenen */
  boxCount?: number;
  /** Weg nach dem Gewinn, direkt beim Item, etwa im Schnellweg */
  action?: ReactNode;
}

const SNIPPET_COLOURS = ['#f2b632', '#1d4aa8', '#2fa3b5', '#2f6b4f', '#d6b27a', '#f8fafd'];

/**
 * Das gewonnene Item fliegt in einer Bahn in die Sammelkiste, beim Landen
 * springen ein paar Papierschnipsel heraus. Unter 600 ms, mit reduzierter
 * Bewegung entfällt alles und die Kiste zeigt den neuen Stand sofort.
 */
function useFlightIntoBox(won: boolean | undefined) {
  const image = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const from = image.current?.querySelector('svg');
    const to = box.current;
    const host = layer.current;
    if (!won || reduced || !from || !to || !host || typeof from.animate !== 'function') return;
    const hostRect = host.getBoundingClientRect();
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const clone = from.cloneNode(true) as SVGSVGElement;
    clone.classList.add('reward-flight');
    clone.style.left = `${a.left - hostRect.left}px`;
    clone.style.top = `${a.top - hostRect.top}px`;
    clone.style.width = `${a.width}px`;
    clone.style.height = `${a.height}px`;
    host.append(clone);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height * 0.35 - (a.top + a.height / 2);
    const lift = Math.min(90, Math.abs(dy) * 0.5 + 40);
    const flight = clone.animate(
      [
        { transform: 'translate(0, 0) scale(1) rotate(0deg)', opacity: 1 },
        {
          transform: `translate(${dx * 0.5}px, ${dy * 0.5 - lift}px) scale(0.7) rotate(-14deg)`,
          opacity: 1,
          offset: 0.5,
        },
        { transform: `translate(${dx}px, ${dy}px) scale(0.28) rotate(8deg)`, opacity: 0.2 },
      ],
      { duration: 520, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'forwards' },
    );
    const pieces: HTMLSpanElement[] = [];
    const timer = window.setTimeout(() => {
      to.animate(
        [
          { transform: 'translateY(0) rotate(0)' },
          { transform: 'translateY(3px) rotate(-3deg)' },
          { transform: 'translateY(-2px) rotate(2deg)' },
          { transform: 'translateY(0) rotate(0)' },
        ],
        { duration: 300, easing: 'ease-out' },
      );
      SNIPPET_COLOURS.forEach((colour, index) => {
        const piece = document.createElement('span');
        piece.className = 'reward-snippet';
        piece.style.background = colour;
        piece.style.left = `${b.left - hostRect.left + b.width / 2}px`;
        piece.style.top = `${b.top - hostRect.top + b.height * 0.3}px`;
        host.append(piece);
        pieces.push(piece);
        const angle = -Math.PI / 2 + (index - (SNIPPET_COLOURS.length - 1) / 2) * 0.45;
        piece.animate(
          [
            { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
            {
              transform: `translate(${Math.cos(angle) * 46}px, ${Math.sin(angle) * 46}px) rotate(${index % 2 ? 160 : -140}deg)`,
              opacity: 0,
            },
          ],
          { duration: 420, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' },
        );
      });
    }, 480);
    void flight.finished.then(
      () => clone.remove(),
      () => clone.remove(),
    );
    return () => {
      window.clearTimeout(timer);
      clone.remove();
      for (const piece of pieces) piece.remove();
    };
  }, [won, reduced]);
  return { image, box, layer };
}

interface Props {
  placeName: string;
  region: string;
  back: { to: string; text: string };
  scene: Scene;
  format: string;
  reward: Reward;
  /** Kennzeichnung, etwa „Ausprobieren ohne Klasse“ */
  marker?: ReactNode;
  children: ReactNode;
}

/**
 * Referenzansicht 2: Szene in drei Ebenen, darunter Aufgabe und Gewinn nebeneinander.
 * Die Gruppe sieht immer, was sie gewinnen kann.
 */
export function PlayFrame({
  placeName,
  region,
  back,
  scene,
  format,
  reward,
  marker,
  children,
}: Props) {
  const flight = useFlightIntoBox(reward.won);
  return (
    <div className="play-page">
      <Header
        middle={
          <Link to={back.to} className="play-page__back">
            <Icon name="back" />
            {back.text}
          </Link>
        }
      />
      <div className="play-page__scene">
        <PaperLayers
          viewBox={scene.viewBox}
          label={scene.label}
          back={scene.back}
          middle={scene.middle}
          front={scene.front}
          aspect="xMidYMax slice"
          keepTop
        />
        <div className="play-page__place">
          <span className="play-page__place-name">{placeName}</span>
          <span className="play-page__region">{region}</span>
        </div>
      </div>
      <main id="inhalt" className="play-page__main">
        <section className="play-page__task paper-texture" aria-labelledby="aufgabe-titel">
          <div className="play-page__task-header">
            <Badge tone="cobalt">{format}</Badge>
            {marker}
          </div>
          {children}
        </section>
        <aside
          className={reward.won ? 'play-page__reward play-page__reward--won' : 'play-page__reward'}
          aria-labelledby="gewinn-titel"
        >
          <h2 id="gewinn-titel" className="play-page__reward-title">
            {reward.won ? 'Das habt ihr gewonnen' : 'Das könnt ihr hier gewinnen'}
          </h2>
          <div className="play-page__reward-image" ref={flight.image}>
            <ItemImage id={reward.itemId} size={180} />
          </div>
          <div className="play-page__reward-text">
            <h3 className="play-page__reward-name">{reward.name}</h3>
            <p>{reward.text}</p>
          </div>
          <div className="play-page__box" ref={flight.box}>
            <CollectionBox size={72} />
            <p className="play-page__box-text" role="status">
              {reward.won ? (
                <>
                  <Icon name="check" size={18} />
                  <span>
                    Liegt in eurer Sammelkiste
                    {reward.boxCount !== undefined &&
                      `, ${reward.boxCount} ${reward.boxCount === 1 ? 'Item' : 'Items'}`}
                  </span>
                </>
              ) : (
                'Eure Sammelkiste'
              )}
            </p>
          </div>
          {reward.won && reward.action && (
            <div className="play-page__reward-action">{reward.action}</div>
          )}
          <div className="play-page__flight" ref={flight.layer} aria-hidden="true" />
        </aside>
      </main>
    </div>
  );
}
