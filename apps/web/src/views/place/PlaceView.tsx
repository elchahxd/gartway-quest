import { useParams } from 'react-router';
import { FORMAT_NAMES, type Minigame } from '@gartway-quest/shared/content';
import { mayRecord } from '@gartway-quest/shared/engine';
import { GROUP_FIGURE_NAMES } from '@gartway-quest/shared/groups';
import { Badge, ButtonLink, PaperCard, Progress } from '../../design/components/index.ts';
import { Icon } from '../../design/Icon.tsx';
import { PaperLayers } from '../../design/PaperLayers.tsx';
import { DEFAULT_QUEST_ID, useQuestPackage } from '../../content/packages.ts';
import { useRichText, useText } from '../../content/text.ts';
import { FigureImage } from '../../graphics/figures.tsx';
import { ItemImage } from '../../graphics/ItemImage.tsx';
import { sceneFor } from '../../graphics/scenes/index.tsx';
import { Header } from '../../layout/Header.tsx';
import { useGroup } from '../../offline/GroupProvider.tsx';
import { TravelPanel } from '../../offline/OfflineUi.tsx';
import { scopeFor } from '../../offline/sync.ts';
import { LoadError, NotFound, PageLoader } from '../common/NotFound.tsx';
import { PlaceCheck } from './PlaceCheck.tsx';

/** Formate, für die es schon ein Spielmodul gibt */
export const PLAYABLE_FORMATS: ReadonlySet<Minigame['format']> = new Set([
  'estimate',
  'puzzle',
  'dilemma',
  'timeline',
  'matching',
]);

/**
 * Ortsprofil: Szene, worum es am Ort geht, Stationen mit ihren Aufgaben und
 * was die Gruppe schon erledigt hat. Dazu „Für unterwegs laden“.
 */
export function PlaceView() {
  const { placeId = '' } = useParams();
  const query = useQuestPackage(DEFAULT_QUEST_ID);
  const pick = useText();
  const rich = useRichText();
  const { access, progress } = useGroup();

  if (query.isPending) return <PageLoader text="Der Ort wird geladen" />;
  if (query.isError) {
    return (
      <LoadError
        title="Der Ort fehlt noch"
        text="Der Ort ließ sich gerade nicht laden. Prüft die Verbindung und versucht es noch einmal. Euer gesicherter Stand ist nicht verloren."
        onRetry={() => void query.refetch()}
      />
    );
  }
  const { pkg } = query.data;
  const place = pkg.places.find((entry) => entry.id === placeId);
  if (!place) return <NotFound />;

  const done = new Set(progress.filter((entry) => entry.placeId === place.id).map((e) => e.gameId));
  const games = place.stations.flatMap((station) => station.minigames);
  const next = games.find((game) => PLAYABLE_FORMATS.has(game.format) && !done.has(game.id));
  const scene = sceneFor(place.id, pick(place.scene.alt));
  const session = access?.session;
  const released = session
    ? session.releases.some((r) => r.questId === pkg.id && r.placeId === place.id)
    : false;
  const recorded = mayRecord(scopeFor(session), pkg.id, place.id);
  const classroomRelease = Boolean(
    session?.releases.some(
      (r) => r.questId === pkg.id && r.placeId === place.id && r.classroomVariant,
    ),
  );

  return (
    <div className="place-page">
      <Header
        middle={
          <ButtonLink to="/" variant="quiet" icon="back">
            Zur Karte
          </ButtonLink>
        }
      />
      <div className="place-page__scene">
        <PaperLayers
          viewBox={scene.viewBox}
          label={scene.label}
          back={scene.back}
          middle={scene.middle}
          front={scene.front}
          aspect="xMidYMax slice"
          keepTop
        />
      </div>
      <main id="inhalt" className="place-page__main">
        <PaperCard
          depth={2}
          textured
          as="section"
          aria-labelledby="ort-titel"
          className="place-page__intro"
        >
          <div className="place-page__badges">
            <Badge tone="sandstone">{place.region}</Badge>
            <Badge tone="cobalt">{pick(place.perspective)}</Badge>
          </div>
          <h1 id="ort-titel">{place.name}</h1>
          <p className="place-page__lead">{rich(place.intro)}</p>
          <Progress
            value={games.filter((game) => done.has(game.id)).length}
            total={games.length}
            label={`Erledigte Spiele in ${place.name}`}
            text={`${games.filter((game) => done.has(game.id)).length} von ${games.length} Spielen erledigt`}
          />
          {next && (
            <ButtonLink
              to={`/ort/${place.id}/${next.id}`}
              icon="play"
              large
              className="place-page__next"
            >
              {done.size === 0 ? 'Erstes Spiel' : 'Als Nächstes'}: {pick(next.title)}
            </ButtonLink>
          )}
          <PlaceCheck place={place} classroom={classroomRelease} />

          {place.stations.map((station) => {
            const playable = station.minigames.filter((game) => PLAYABLE_FORMATS.has(game.format));
            if (playable.length === 0) return null;
            return (
              <section
                key={station.id}
                className="station"
                aria-labelledby={`station-${station.id}`}
              >
                <h2 id={`station-${station.id}`} className="station__title">
                  {pick(station.title)}
                </h2>
                <p className="station__intro">{rich(station.intro)}</p>
                <ul className="station__games">
                  {playable.map((game) => {
                    const item = pkg.items.find((entry) => entry.id === game.itemId);
                    const finished = done.has(game.id);
                    return (
                      <li
                        key={game.id}
                        className={finished ? 'game-row game-row--done' : 'game-row'}
                      >
                        {item && <ItemImage id={item.id} size={56} />}
                        <div className="game-row__text">
                          <span className="game-row__format">{FORMAT_NAMES[game.format]}</span>
                          <span className="game-row__title">{pick(game.title)}</span>
                          <span className="game-row__state">
                            {finished ? (
                              <>
                                <Icon name="check" size={18} /> Erledigt
                                {item ? `, ${pick(item.name)} liegt in der Kiste` : ''}
                              </>
                            ) : (
                              <>Zu gewinnen: {item ? pick(item.name) : ''}</>
                            )}
                          </span>
                        </div>
                        <ButtonLink
                          to={`/ort/${place.id}/${game.id}`}
                          variant={finished ? 'secondary' : 'primary'}
                          icon={finished ? undefined : 'play'}
                          label={`${finished ? 'Noch einmal' : 'Spielen'}: ${pick(game.title)}`}
                        >
                          {finished ? 'Noch einmal' : 'Spielen'}
                        </ButtonLink>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
          <p className="place-page__sample">
            <Icon name="info" size={18} />
            Beispielinhalte, fachlich nicht geprüft
          </p>
        </PaperCard>

        <aside className="place-page__side" aria-label="Eure Gruppe und unterwegs">
          <PaperCard
            depth={1}
            as="section"
            aria-labelledby="gruppe-titel"
            className="place-page__group"
          >
            {session ? (
              <>
                <div className="place-page__figure">
                  {session.figure && <FigureImage figure={session.figure} size={56} />}
                  <div>
                    <h2 id="gruppe-titel">Gruppe {session.name}</h2>
                    <p>
                      {session.classLabel}
                      {session.figure ? `, Figur ${GROUP_FIGURE_NAMES[session.figure]}` : ''}
                    </p>
                  </div>
                </div>
                <p>
                  {released
                    ? recorded
                      ? 'Eure Lehrkraft hat diesen Ort freigegeben. Was ihr hier tut, sieht sie als Beobachtung eurer Gruppe.'
                      : 'Eure Lehrkraft hat diesen Ort freigegeben. Für eure Klasse werden keine Beobachtungen übertragen.'
                    : 'Dieser Ort ist für eure Klasse nicht freigegeben. Ihr könnt trotzdem spielen, es wird nichts übertragen.'}
                </p>
              </>
            ) : (
              <>
                <h2 id="gruppe-titel">Ausprobieren ohne Klasse</h2>
                <p>
                  Ihr könnt alles spielen. Gespeichert und übertragen wird nichts, nach dem
                  Schließen ist der Stand weg.
                </p>
                <ButtonLink to="/beitreten" variant="secondary" icon="forward">
                  Mit Klassencode beitreten
                </ButtonLink>
              </>
            )}
          </PaperCard>
          <PaperCard depth={1} as="div" className="place-page__travel">
            <TravelPanel questId={pkg.id} questTitle={pick(pkg.title)} />
          </PaperCard>
        </aside>
      </main>
    </div>
  );
}
