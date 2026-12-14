import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { ContentPackage, Item, Text } from '@gartway-quest/shared/content';
import { GROUP_FIGURE_NAMES } from '@gartway-quest/shared/groups';
import { ButtonLink, Dialog, PaperCard, Progress, Switch } from '../../design/components/index.ts';
import { Icon } from '../../design/Icon.tsx';
import { DEFAULT_QUEST_ID, useQuestPackage } from '../../content/packages.ts';
import { useRichText, useText } from '../../content/text.ts';
import { CollectionBox } from '../../graphics/CollectionBox.tsx';
import { DressedFigure, EQUIPMENT, type EquipmentId } from '../../graphics/equipment.tsx';
import { ItemImage } from '../../graphics/ItemImage.tsx';
import { Header } from '../../layout/Header.tsx';
import { PageLoader } from '../common/NotFound.tsx';
import { useGroup } from '../../offline/GroupProvider.tsx';

const WORN_KEY = 'figur-ausruestung';

interface Slot {
  item: Item;
  gameId: string;
  gameTitle: Text;
  placeId: string;
}

/** Items je Ort in der Reihenfolge der Spiele */
function compartments(pkg: ContentPackage) {
  return pkg.places.map((place) => ({
    place,
    slots: place.stations.flatMap((station) =>
      station.minigames.map<Slot>((game) => ({
        item: pkg.items.find((entry) => entry.id === game.itemId)!,
        gameId: game.id,
        gameTitle: game.title,
        placeId: place.id,
      })),
    ),
  }));
}

/** Ausrüstung, die die Gruppe trägt, gespeichert auf dem Gerät der Gruppe */
function useWorn(unlocked: ReadonlySet<EquipmentId>) {
  const { access, recall, remember } = useGroup();
  const [worn, setWorn] = useState<EquipmentId[]>([]);
  useEffect(() => {
    if (!access) return;
    void recall(WORN_KEY).then((value) => {
      if (!value) return;
      const parsed = JSON.parse(value) as string[];
      setWorn(EQUIPMENT.map((piece) => piece.id).filter((id) => parsed.includes(id)));
    });
  }, [access, recall]);
  const toggle = (id: EquipmentId, on: boolean) => {
    const next = on ? [...new Set([...worn, id])] : worn.filter((entry) => entry !== id);
    setWorn(next);
    void remember(WORN_KEY, JSON.stringify(next));
  };
  return { worn: worn.filter((id) => unlocked.has(id)), toggle };
}

/**
 * Sammelkiste: Fächer je Ort mit jedem Item, das die Gruppe gewonnen hat, und
 * offenen Plätzen für die übrigen. Dazu die Gruppenfigur mit freigeschalteter
 * Ausrüstung. Keine Punkte, kein Vergleich mit anderen Gruppen.
 */
export function BoxView() {
  const query = useQuestPackage(DEFAULT_QUEST_ID);
  const pick = useText();
  const rich = useRichText();
  const { access, progress } = useGroup();
  const [detail, setDetail] = useState<Slot>();
  const pkg = query.data?.pkg;
  const owned = useMemo(
    () =>
      new Set(
        progress.filter((entry) => entry.questId === DEFAULT_QUEST_ID).map((entry) => entry.itemId),
      ),
    [progress],
  );
  const unlocked = useMemo(
    () => new Set(EQUIPMENT.filter((piece) => owned.has(piece.itemId)).map((piece) => piece.id)),
    [owned],
  );
  const { worn, toggle } = useWorn(unlocked);

  if (!pkg) {
    return <PageLoader text="Die Sammelkiste wird geladen" />;
  }
  const total = pkg.items.length;
  const figure = access?.session.figure ?? null;
  const itemName = (id: string) => pick(pkg.items.find((entry) => entry.id === id)!.name);

  return (
    <div className="box-page">
      <Header />
      <main id="inhalt" className="box-page__main">
        <PaperCard
          depth={2}
          textured
          as="section"
          aria-labelledby="kiste-titel"
          className="box-page__intro"
        >
          <div className="box-page__heading">
            <CollectionBox size={72} />
            <div>
              <h1 id="kiste-titel">Eure Sammelkiste</h1>
              {access ? (
                <p>
                  Gruppe {access.session.name}. Jedes Spiel bringt ein festes Item, das vorher zu
                  sehen ist.
                </p>
              ) : (
                <p>
                  Ohne Klasse wird nichts gesammelt. Mit einem Klassencode bekommt eure Gruppe eine
                  eigene Kiste auf diesem Gerät.{' '}
                  <Link to="/beitreten">Mit Klassencode beitreten</Link>
                </p>
              )}
            </div>
          </div>
          <Progress
            value={owned.size}
            total={total}
            label="Items in der Kiste"
            text={`${owned.size} von ${total} Items gesammelt`}
          />
        </PaperCard>

        {access && figure && (
          <PaperCard
            depth={1}
            as="section"
            aria-labelledby="figur-titel"
            className="box-page__figure"
          >
            <h2 id="figur-titel">Eure Figur {GROUP_FIGURE_NAMES[figure]}</h2>
            <div className="box-page__figure-body">
              <DressedFigure figure={figure} worn={worn} size={168} />
              <div className="box-page__equipment">
                <p>
                  Ausrüstung schaltet ihr mit bestimmten Items frei. Sie bleibt eurer Figur
                  erhalten.
                </p>
                {EQUIPMENT.map((piece) =>
                  unlocked.has(piece.id) ? (
                    <Switch
                      key={piece.id}
                      label={piece.name}
                      description={`Freigeschaltet mit: ${itemName(piece.itemId)}`}
                      checked={worn.includes(piece.id)}
                      onChange={(on) => toggle(piece.id, on)}
                    />
                  ) : (
                    <p key={piece.id} className="box-page__locked">
                      <Icon name="lock" size={18} />
                      <span>
                        <strong>{piece.name}</strong>, noch gesperrt. Schaltet ihr frei mit:{' '}
                        {itemName(piece.itemId)}
                      </span>
                    </p>
                  ),
                )}
              </div>
            </div>
          </PaperCard>
        )}

        <section aria-labelledby="faecher-titel" className="box-page__box">
          <h2 id="faecher-titel" className="visually-hidden">
            Fächer der Kiste
          </h2>
          {compartments(pkg).map(({ place, slots }) => {
            const have = slots.filter((slot) => owned.has(slot.item.id)).length;
            return (
              <section
                key={place.id}
                className="box-compartment"
                aria-labelledby={`fach-${place.id}`}
              >
                <h3 id={`fach-${place.id}`} className="box-compartment__title">
                  {place.name}
                  <span className="box-compartment__count">
                    {have} von {slots.length}
                  </span>
                </h3>
                <ul className="box-compartment__slots">
                  {slots.map((slot) =>
                    owned.has(slot.item.id) ? (
                      <li key={slot.item.id}>
                        <button
                          type="button"
                          className="box-slot box-slot--owned"
                          onClick={() => setDetail(slot)}
                        >
                          <ItemImage id={slot.item.id} size={72} />
                          <span>{pick(slot.item.name)}</span>
                        </button>
                      </li>
                    ) : (
                      <li key={slot.item.id} className="box-slot box-slot--open">
                        <span className="box-slot__empty" aria-hidden="true">
                          <ItemImage id={slot.item.id} size={48} />
                        </span>
                        <span>
                          <strong>{pick(slot.item.name)}</strong>
                          <Link to={`/ort/${slot.placeId}/${slot.gameId}`}>
                            zu gewinnen bei „{pick(slot.gameTitle)}“
                          </Link>
                        </span>
                      </li>
                    ),
                  )}
                </ul>
              </section>
            );
          })}
        </section>
        <ButtonLink to="/" variant="secondary" icon="map">
          Zur Karte
        </ButtonLink>
      </main>
      <Dialog
        open={Boolean(detail)}
        title={detail ? pick(detail.item.name) : ''}
        onClose={() => setDetail(undefined)}
      >
        {detail && (
          <div className="box-detail">
            <ItemImage id={detail.item.id} size={160} alt={pick(detail.item.image.alt)} />
            <p>{rich(detail.item.description)}</p>
            {/* Ein Satz in einem Textknoten. Für sich las NVDA den Punkt am Ende als „Punkt“ */}
            <p className="box-detail__origin">
              {`Gewonnen bei „${pick(detail.gameTitle)}“ in ${pkg.places.find((place) => place.id === detail.placeId)!.name}.`}
            </p>
          </div>
        )}
      </Dialog>
    </div>
  );
}
