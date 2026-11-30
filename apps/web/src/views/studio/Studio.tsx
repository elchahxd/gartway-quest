import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ARRANGEMENTS,
  ARRANGEMENT_NAMES,
  MAX_COLLAGE_ITEMS,
  MOODS,
  MOOD_NAMES,
  MOOD_PALETTES,
  RENDERER_VERSION,
  renderCollageSvg,
  type Arrangement,
  type CollageInput,
  type Mood,
} from '@gartway-quest/shared/collage';
import type { ContentPackage } from '@gartway-quest/shared/content';
import { GRAPHICS_VERSION } from '@gartway-quest/shared/graphics';
import { Button, Slider } from '../../design/components/index.ts';
import { Icon } from '../../design/Icon.tsx';
import { useText } from '../../content/text.ts';
import { ItemImage } from '../../graphics/ItemImage.tsx';
import { nextSeed, toggleItem, type StudioDraft } from '../../studio/draft.ts';

const SIZE_NAMES = ['sehr klein', 'klein', 'mittel', 'groß', 'sehr groß'] as const;

/** Kleine Skizze je Anordnung, damit man die Wahl auch ohne Lesen erkennt */
const ARRANGEMENT_SKETCH: Record<Arrangement, ReactNode> = {
  mosaic: (
    <>
      <rect x="5" y="5" width="13" height="13" rx="2" />
      <rect x="22" y="5" width="13" height="13" rx="2" />
      <rect x="5" y="22" width="13" height="13" rx="2" />
      <rect x="22" y="22" width="13" height="13" rx="2" />
    </>
  ),
  circle: (
    <>
      <circle cx="20" cy="20" r="12" fill="none" strokeWidth="3" />
      <circle cx="20" cy="8" r="4.5" />
      <circle cx="32" cy="20" r="4.5" />
      <circle cx="20" cy="32" r="4.5" />
      <circle cx="8" cy="20" r="4.5" />
    </>
  ),
  layers: (
    <>
      <circle cx="12" cy="11" r="3.5" />
      <circle cx="26" cy="11" r="3.5" />
      <circle cx="10" cy="21" r="4.5" />
      <circle cx="28" cy="21" r="4.5" />
      <circle cx="12" cy="32" r="5.5" />
      <circle cx="28" cy="32" r="5.5" />
    </>
  ),
  scatter: (
    <>
      <circle cx="9" cy="10" r="4" />
      <circle cx="28" cy="8" r="3" />
      <circle cx="20" cy="21" r="5" />
      <circle cx="32" cy="27" r="4" />
      <circle cx="9" cy="31" r="3.5" />
    </>
  ),
};

function MoodSwatch({ mood }: { mood: Mood }) {
  const palette = MOOD_PALETTES[mood];
  return (
    <svg className="studio-choice__sketch" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="6" fill={palette.sky} />
      <path d="M0 22c8-5 14-5 20-2s14 4 20-2v22H0Z" fill={palette.back} />
      <path d="M0 29c10-4 18-3 24-1s12 2 16-1v13H0Z" fill={palette.middle} />
      <path d="M0 35c12-3 26-3 40 0v5H0Z" fill={palette.front} />
      <circle cx="30" cy="11" r="4" fill={palette.accent} />
    </svg>
  );
}

interface StudioProps {
  /** Überschrift und Einleitung, im breiten Raum über den Reglern */
  intro: ReactNode;
  pkg: ContentPackage;
  /** Alle Items, die in der Kiste der Gruppe liegen */
  owned: readonly string[];
  draft: StudioDraft;
  onDraft: (draft: StudioDraft) => void;
  /** Ein Item, das besonders gekennzeichnet wird, etwa der gerade gewonnene Sandstein */
  highlight?: string;
  /** Bereich unter den Reglern: Einreichen oder ein Hinweis */
  actions: (input: CollageInput) => ReactNode;
}

/** Baut die Eingabe des Renderers aus dem Entwurf. */
export function collageFor(pkg: ContentPackage, draft: StudioDraft): CollageInput {
  return {
    questId: pkg.id,
    itemIds: draft.itemIds,
    params: draft.params,
    versions: { content: pkg.version, graphics: GRAPHICS_VERSION, renderer: RENDERER_VERSION },
  };
}

/**
 * Collage-Studio. Die Vorschau entsteht im Browser aus demselben Renderer wie
 * das maßgebliche Bild auf dem Server und funktioniert daher auch offline.
 */
export function Studio({ intro, pkg, owned, draft, onDraft, highlight, actions }: StudioProps) {
  const pick = useText();
  const headingId = useId();
  const input = useMemo(() => collageFor(pkg, draft), [pkg, draft]);
  const svg = useMemo(() => renderCollageSvg(input), [input]);
  const items = useMemo(
    () => pkg.items.filter((item) => owned.includes(item.id)),
    [pkg.items, owned],
  );
  const [notice, setNotice] = useState<string>();
  const { params } = draft;
  const setParams = (change: Partial<StudioDraft['params']>) =>
    onDraft({ ...draft, params: { ...params, ...change } });

  const description = `Vorschau eures Bildes: ${draft.itemIds.length} ${
    draft.itemIds.length === 1 ? 'Item' : 'Items'
  }, Anordnung ${ARRANGEMENT_NAMES[params.arrangement]}, Größe ${
    SIZE_NAMES[params.size - 1]
  }, Stimmung ${MOOD_NAMES[params.mood]}.`;

  // Nach jedem Wechsel blendet die Vorschau kurz über. Die Fassung mit wenig Bewegung zeigt sofort.
  const art = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = art.current;
    if (!node) return;
    node.classList.remove('studio-frame__art--fresh');
    void node.offsetWidth;
    node.classList.add('studio-frame__art--fresh');
  }, [svg]);

  const toggle = (id: string) => {
    const next = toggleItem(draft, id);
    if (next === draft) {
      setNotice(
        draft.itemIds.length === 1
          ? 'Mindestens ein Item bleibt im Bild.'
          : `Mehr als ${MAX_COLLAGE_ITEMS} Items passen nicht in ein Bild.`,
      );
      return;
    }
    setNotice(undefined);
    onDraft(next);
  };

  return (
    <div className="studio">
      <div className="studio__intro">{intro}</div>
      <h2 id={headingId} className="visually-hidden">
        Bild gestalten
      </h2>
      <figure className="studio__stage">
        <div className="studio-frame">
          <div
            ref={art}
            className="studio-frame__art"
            role="img"
            aria-label={description}
            data-testid="collage-preview"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>
        <figcaption className="studio__caption">
          {draft.itemIds.length} {draft.itemIds.length === 1 ? 'Item' : 'Items'},{' '}
          {ARRANGEMENT_NAMES[params.arrangement]}, {MOOD_NAMES[params.mood]}
        </figcaption>
      </figure>

      <div className="studio__controls paper-card paper-card--depth-2 paper-card--porcelain">
        <fieldset className="studio-group">
          <legend className="studio-group__legend">Anordnung</legend>
          <div className="studio-choices">
            {ARRANGEMENTS.map((arrangement) => (
              <label key={arrangement} className="studio-choice">
                <input
                  type="radio"
                  name="anordnung"
                  value={arrangement}
                  checked={params.arrangement === arrangement}
                  onChange={() => setParams({ arrangement })}
                />
                <svg
                  className="studio-choice__sketch studio-choice__sketch--shape"
                  viewBox="0 0 40 40"
                  aria-hidden="true"
                  focusable="false"
                >
                  {ARRANGEMENT_SKETCH[arrangement]}
                </svg>
                <span className="studio-choice__name">{ARRANGEMENT_NAMES[arrangement]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="studio-group">
          <legend className="studio-group__legend">Stimmung</legend>
          <div className="studio-choices">
            {MOODS.map((mood) => (
              <label key={mood} className="studio-choice">
                <input
                  type="radio"
                  name="stimmung"
                  value={mood}
                  checked={params.mood === mood}
                  onChange={() => setParams({ mood })}
                />
                <MoodSwatch mood={mood} />
                <span className="studio-choice__name">{MOOD_NAMES[mood]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="studio-group studio-group--size">
          <Slider
            label="Größe der Items"
            value={params.size}
            min={1}
            max={5}
            unit={`von 5, ${SIZE_NAMES[params.size - 1]}`}
            onChange={(size) => setParams({ size })}
          />
          <p className="studio-group__scale" aria-hidden="true">
            <span>klein</span>
            <span>groß</span>
          </p>
        </div>

        <div className="studio-group studio-group--mix">
          <Button
            variant="secondary"
            icon="shuffle"
            onClick={() => setParams({ seed: nextSeed(params.seed) })}
          >
            Neu mischen
          </Button>
          <p className="studio-group__help">
            Verschiebt die Items ein wenig. Dieselbe Einstellung ergibt immer dasselbe Bild.
          </p>
        </div>

        <div className="studio__actions">{actions(input)}</div>
      </div>

      <fieldset className="studio__tray">
        <legend className="studio-group__legend">
          <Icon name="box" size={22} /> Aus eurer Kiste, {draft.itemIds.length} von {items.length}{' '}
          im Bild
        </legend>
        <ul className="studio-tray">
          {items.map((item) => {
            const chosen = draft.itemIds.includes(item.id);
            return (
              <li key={item.id}>
                <label
                  className={[
                    'studio-tray__item',
                    chosen && 'studio-tray__item--chosen',
                    item.id === highlight && 'studio-tray__item--new',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <input type="checkbox" checked={chosen} onChange={() => toggle(item.id)} />
                  <ItemImage id={item.id} size={64} />
                  <span className="studio-tray__name">{pick(item.name)}</span>
                  {item.id === highlight && (
                    <span className="studio-tray__new">Gerade gewonnen</span>
                  )}
                </label>
              </li>
            );
          })}
        </ul>
        <p className="studio-tray__notice" role="status">
          {notice}
        </p>
      </fieldset>
    </div>
  );
}
