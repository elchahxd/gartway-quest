import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQueries, useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { z } from 'zod';
import { collageParams, type CollageParams } from '@gartway-quest/shared/collage';
import { publicContributionList, type PublicContribution } from '@gartway-quest/shared/teacher';
import { DEFAULT_QUEST_ID, useQuestPackage } from '../../content/packages.ts';
import { AnnouncedText } from '../../design/components/index.ts';
import { Icon } from '../../design/Icon.tsx';
import { useCollageDescription } from '../../graphics/collage-description.ts';
import { SkipLink } from '../../layout/SkipLink.tsx';
import { useReducedMotion } from '../../settings/settings.tsx';
import { GAP, fitMosaic } from './mosaic.ts';

/** So oft fragt die Wand nach neuen oder widerrufenen Bildern. */
export const WALL_REFRESH_MS = 10_000;
/** Mehr Bilder passen auf keine Wand im Raum. Die ältesten treten zurück. */
const MAX_FRAMES = 48;
/** Unterhalb dieser Kantenlänge wird die Wand zur Liste zum Scrollen (Telefon). */
const MIN_TILE = 132;

/** Kleine, feste Neigung je Bild, damit die Wand nach Papier aussieht und nicht springt */
function tilt(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return ((Math.abs(hash) % 33) - 16) / 10;
}

/** Aus den Angaben zu einem Bild braucht die Wand nur die Reglerwerte */
const designOf = z.object({ params: collageParams });

/**
 * Reglerwerte der Bilder an der Wand, für ihre Beschreibung. Die Liste nennt
 * sie nicht, sie stehen in den Angaben zu jedem Bild. Ein Bild ändert sich
 * nie, jede Angabe wird deshalb nur einmal geladen.
 */
function useDesigns(shown: PublicContribution[]): Map<string, CollageParams | undefined> {
  const designs = useQueries({
    queries: shown.map((contribution) => ({
      queryKey: ['gallery-design', contribution.id],
      queryFn: async () => {
        const response = await fetch(contribution.links.json);
        if (!response.ok) throw new Error(`Angaben zum Bild ${response.status}`);
        return designOf.parse(await response.json()).params;
      },
      staleTime: Infinity,
      retry: false,
    })),
  });
  return new Map(shown.map((contribution, index) => [contribution.id, designs[index]?.data]));
}

/**
 * Abruf der Wand. Angehalten fragt sie nicht nach, auch nicht nach einer neuen
 * Verbindung, und behält den letzten Stand.
 */
function useWall(key: string | null, paused: boolean) {
  return useQuery({
    queryKey: ['gallery-wall', key],
    queryFn: async () => {
      const url = key
        ? `/api/v1/contributions?wand=${encodeURIComponent(key)}`
        : '/api/v1/contributions';
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Galerie ${response.status}`);
      return publicContributionList.parse(await response.json()).contributions;
    },
    refetchInterval: paused ? false : WALL_REFRESH_MS,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: !paused,
    refetchOnReconnect: !paused,
    retry: false,
  });
}

function useArea() {
  const ref = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ width: 0, height: 0, viewport: '' });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () =>
      setArea({
        width: element.clientWidth,
        height: element.clientHeight,
        viewport: `${window.innerWidth}x${window.innerHeight}`,
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  return [ref, area] as const;
}

function Frame({
  contribution,
  index,
  size,
  label,
  reduced,
}: {
  contribution: PublicContribution;
  index: number;
  size: number;
  label: string;
  reduced: boolean;
}) {
  const angle = tilt(contribution.id);
  return (
    <motion.li
      className="wall-frame"
      layout={!reduced}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: -28, scale: 1.06, rotate: angle * 3 }}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: angle }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
      transition={
        reduced
          ? { duration: 0.4 }
          : { type: 'spring', duration: 0.6, bounce: 0.25, opacity: { duration: 0.4 } }
      }
      style={{ width: size, height: size }}
    >
      <figure className="wall-frame__paper">
        <img
          src={contribution.links.webp}
          srcSet={`${contribution.links.webp} 512w, ${contribution.links.png} 2048w`}
          sizes={`${size}px`}
          width={512}
          height={512}
          alt={label}
          decoding="async"
        />
        <figcaption className="visually-hidden">Bild {index + 1}</figcaption>
      </figure>
    </motion.li>
  );
}

/**
 * Galeriewand für Bildschirme im Raum (`/galerie`). Freigegebene Beiträge
 * hängen als Mosaik aus Papierrahmen, das mit jedem Bild dichter wird. Die Wand
 * fragt regelmäßig nach, widerrufene Bilder verschwinden beim nächsten Abruf.
 * Das Nachfragen lässt sich anhalten (WCAG 2.2.2).
 */
export function GalleryWall() {
  const [params] = useSearchParams();
  const key = params.get('wand');
  const [paused, setPaused] = useState(false);
  const wall = useWall(key, paused);
  const pkg = useQuestPackage(DEFAULT_QUEST_ID).data?.pkg;
  const reduced = useReducedMotion();
  const [areaRef, area] = useArea();
  const [fullscreen, setFullscreen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const previous = useRef<Set<string> | null>(null);

  const all = wall.data ?? [];
  const shown = all.slice(-MAX_FRAMES);
  // Dieselbe Beschreibung wie im Studio und im Lehrkräftebereich, in der gewählten Sprachfassung
  const describeCollage = useCollageDescription(pkg);
  const designs = useDesigns(shown);
  const describe = (contribution: PublicContribution) =>
    describeCollage(contribution.items, designs.get(contribution.id));

  // Ansage, wenn Bilder dazukommen oder zurückgenommen werden
  useEffect(() => {
    if (!wall.data) return;
    const ids = new Set(wall.data.map((entry) => entry.id));
    const before = previous.current;
    previous.current = ids;
    if (!before) return;
    const added = [...ids].filter((id) => !before.has(id)).length;
    const removed = [...before].filter((id) => !ids.has(id)).length;
    if (added === 0 && removed === 0) return;
    const parts = [];
    if (added > 0)
      parts.push(
        added === 1
          ? 'Ein neues Bild hängt an der Wand.'
          : `${added} neue Bilder hängen an der Wand.`,
      );
    if (removed > 0)
      parts.push(
        removed === 1 ? 'Ein Bild wurde abgenommen.' : `${removed} Bilder wurden abgenommen.`,
      );
    setAnnouncement(parts.join(' '));
  }, [wall.data]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  const canFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  };

  const fit = fitMosaic(shown.length, area.width, area.height);
  // Passen die Bilder nicht ohne Scrollen auf die Wand, scrollt sie. Dabei wächst die Fläche
  // mit dem Mosaik, deshalb bleibt es beim Scrollen, bis sich Fenster oder Zahl der Bilder
  // ändern. Sonst wechselte die Wand bei kleinem Fenster ständig hin und her.
  const layoutKey = `${area.viewport}|${shown.length}`;
  const [scrollingFor, setScrollingFor] = useState<string>();
  const tooSmall = shown.length > 0 && area.width > 0 && fit.size < MIN_TILE;
  const scrolling = tooSmall || (shown.length > 0 && scrollingFor === layoutKey);
  useLayoutEffect(() => {
    if (tooSmall) setScrollingFor(layoutKey);
  }, [tooSmall, layoutKey]);
  const size = scrolling
    ? Math.floor((area.width - GAP) / 2)
    : Math.min(fit.size, Math.round(area.height * 0.9));
  const columns = scrolling ? 2 : fit.columns;
  const count = all.length === 1 ? '1 Bild' : `${all.length} Bilder`;
  // Ohne Bilder zeigt die Wand nur Text. Sie wächst dann mit ihm, und die Seite scrollt.
  const modifier = scrolling ? ' wall--scrolling' : shown.length === 0 ? ' wall--text' : '';

  return (
    <>
      {/* Wie in den anderen Ansichten vor dem Hauptbereich. Die Bedienelemente stehen im Kopf
          der Wand, deshalb führt der Sprunglink zu den Bildern dahinter. */}
      <SkipLink target="bilder" />
      <main id="inhalt" className={`wall${modifier}`}>
        <div className="wall__backdrop paper-texture" aria-hidden="true" />
        <header className="wall__head">
          <h1 className="wall__title">
            <span className="visually-hidden">Galeriewand, </span>
            {pkg?.title.standard ?? 'Was ist sächsisch?'}
          </h1>
          <p className="wall__lead">
            Bilder der Gruppen, freigegeben von der Lehrkraft. Ohne Namen.
            {all.length > 0 && <span className="wall__count"> {count}</span>}
          </p>
          <div className="wall__controls">
            <p className="wall__demo">Demo mit Beispielinhalten</p>
            <button
              type="button"
              className="wall__control"
              onClick={() => {
                if (paused) void wall.refetch();
                setPaused(!paused);
                setAnnouncement(
                  paused
                    ? 'Die Wand fragt wieder nach neuen Bildern.'
                    : 'Die Wand ist angehalten und zeigt den letzten Stand.',
                );
              }}
            >
              <Icon name={paused ? 'play' : 'pause'} size={20} />
              {paused ? 'Weiter aktualisieren' : 'Aktualisierung anhalten'}
            </button>
            {canFullscreen && (
              <button type="button" className="wall__control" onClick={toggleFullscreen}>
                {fullscreen ? 'Vollbild beenden' : 'Vollbild'}
              </button>
            )}
            {!fullscreen && (
              <Link className="wall__control" to="/">
                <Icon name="map" size={20} />
                Zur Karte
              </Link>
            )}
          </div>
        </header>
        <p className="visually-hidden" role="status">
          {announcement}
        </p>
        {wall.isError && wall.data && (
          <AnnouncedText as="p" kind="status" className="wall__offline">
            Gerade keine Verbindung. Die Wand zeigt den letzten Stand und fragt weiter nach.
          </AnnouncedText>
        )}
        <div id="bilder" className="wall__area" ref={areaRef}>
          {wall.isPending && <p className="wall__empty">Die Bilder werden geholt.</p>}
          {wall.isError && !wall.data && (
            <AnnouncedText as="div" kind="status" className="wall__empty">
              <h2 className="wall__empty-title">Die Wand wartet auf Verbindung.</h2>
              <p>
                Der Server antwortet gerade nicht. Die Wand fragt von selbst weiter nach und zeigt
                die freigegebenen Bilder, sobald er wieder erreichbar ist.
              </p>
            </AnnouncedText>
          )}
          {wall.data && shown.length === 0 && (
            <div className="wall__empty">
              <h2 className="wall__empty-title">Noch hängt hier kein Bild.</h2>
              <p>Sobald die Lehrkraft ein Bild freigibt, erscheint es auf dieser Wand.</p>
            </div>
          )}
          {shown.length > 0 && size > 0 && (
            <ul
              className="wall__mosaic"
              aria-label={`Freigegebene Bilder, ${count}`}
              style={{ gridTemplateColumns: `repeat(${columns}, ${size}px)`, gap: GAP }}
            >
              <AnimatePresence initial={false}>
                {shown.map((contribution, index) => (
                  <Frame
                    key={contribution.id}
                    contribution={contribution}
                    index={index}
                    size={size}
                    label={describe(contribution)}
                    reduced={reduced}
                  />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
        {all.length > shown.length && (
          <p className="wall__more">
            Es hängen die {MAX_FRAMES} jüngsten von {all.length} Bildern.
          </p>
        )}
      </main>
    </>
  );
}
