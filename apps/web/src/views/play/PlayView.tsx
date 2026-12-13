import { lazy, Suspense, useCallback, useMemo, useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { FORMAT_NAMES } from '@gartway-quest/shared/content';
import {
  dilemmaGame,
  estimateGame,
  matchingGame,
  puzzleGame,
  timelineGame,
} from '@gartway-quest/shared/content';
import { Badge, ButtonLink, Progress } from '../../design/components/index.ts';
import { DEFAULT_QUEST_ID, findMinigame, useQuestPackage } from '../../content/packages.ts';
import { useRichText, useText } from '../../content/text.ts';
import { EstimateGame } from '../../games/estimate/EstimateGame.tsx';
import { DilemmaGame } from '../../games/dilemma/DilemmaGame.tsx';
import { MatchingGame } from '../../games/matching/MatchingGame.tsx';
import { PuzzleGame } from '../../games/puzzle/PuzzleGame.tsx';
import { TimelineGame } from '../../games/timeline/TimelineGame.tsx';
import { sceneFor } from '../../graphics/scenes/index.tsx';
import { LoadError, NotFound, PageLoader } from '../common/NotFound.tsx';
import { useGroup } from '../../offline/GroupProvider.tsx';
import { PlayFrame } from './PlayFrame.tsx';
import { WorkshopFeedback } from './WorkshopFeedback.tsx';

// Nur die finale Quest braucht den Abschlussmoment mit Bewegung, die übrigen Spiele nicht
const FinalMoment = lazy(() =>
  import('./FinalMoment.tsx').then((module) => ({ default: module.FinalMoment })),
);

interface Props {
  placeId: string;
  gameId: string;
  /** Ausprobieren ohne Klasse, etwa im Schnellweg */
  trial?: boolean;
  /** Wege nach der Auflösung */
  next?: ReactNode;
  /** Weg direkt beim gewonnenen Item, etwa „Meinen Sandstein im Bild ansehen“ */
  rewardAction?: ReactNode;
}

/** Baut ein Minigame aus dem Inhaltspaket auf, mit Szene, Aufgabe und Gewinn nebeneinander. */
export function PlayView({ placeId, gameId, trial, next, rewardAction }: Props) {
  const query = useQuestPackage(DEFAULT_QUEST_ID);
  const pick = useText();
  const rich = useRichText();
  const { progress: completions, access } = useGroup();
  const [won, setWon] = useState(false);
  const onResolved = useCallback(() => setWon(true), []);
  const found = useMemo(
    () => (query.data ? findMinigame(query.data.pkg, placeId, gameId) : undefined),
    [query.data, placeId, gameId],
  );
  const context = useMemo(
    () => ({
      questId: DEFAULT_QUEST_ID,
      placeId,
      stationId: found?.station.id ?? '',
      taskId: gameId,
    }),
    [placeId, gameId, found?.station.id],
  );

  if (query.isPending) return <PageLoader text="Die Aufgabe wird geladen" />;
  if (query.isError) {
    return (
      <LoadError
        title="Die Aufgabe fehlt noch"
        text="Die Aufgabe ließ sich gerade nicht laden. Prüft die Verbindung und versucht es noch einmal. Euer gesicherter Stand ist nicht verloren."
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (!found) return <NotFound />;

  const { place, station, game, item, position, total } = found;
  const inBox = new Set(
    completions.filter((entry) => entry.questId === DEFAULT_QUEST_ID).map((entry) => entry.itemId),
  );
  if (won) inBox.add(item.id);
  const stationGameIds = station.minigames.map((entry) => entry.id);
  const after =
    next ??
    (place.kind === 'final' ? (
      <Suspense fallback={null}>
        <FinalMoment />
      </Suspense>
    ) : (
      <ButtonLink to={`/ort/${place.id}`} large icon="map">
        Zurück zu {place.name}
      </ButtonLink>
    ));
  const workshop = !trial && access?.session.workshopMode === true;
  const afterGame = workshop ? (
    <>
      <WorkshopFeedback
        key={game.id}
        questId={DEFAULT_QUEST_ID}
        taskId={game.id}
        contentVersion={query.data.pkg.version}
      />
      {after}
    </>
  ) : (
    after
  );
  const progress = (
    <Progress
      value={won ? position : position - 1}
      total={total}
      label="Fortschritt an diesem Ort"
      text={`Spiel ${position} von ${total}`}
    />
  );

  const shared = { context, item, stationGameIds, next: afterGame, footer: progress, onResolved };
  let body: ReactNode;
  switch (game.format) {
    case 'estimate':
      body = <EstimateGame game={estimateGame.parse(game)} {...shared} />;
      break;
    case 'puzzle':
      body = <PuzzleGame game={puzzleGame.parse(game)} {...shared} />;
      break;
    case 'timeline':
      body = <TimelineGame game={timelineGame.parse(game)} {...shared} />;
      break;
    case 'matching':
      body = <MatchingGame game={matchingGame.parse(game)} {...shared} />;
      break;
    case 'dilemma':
      body = <DilemmaGame game={dilemmaGame.parse(game)} {...shared} />;
      break;
  }

  return (
    <PlayFrame
      placeName={place.name}
      region={place.region}
      back={{ to: '/', text: 'Zur Karte' }}
      scene={sceneFor(place.id, pick(place.scene.alt))}
      format={FORMAT_NAMES[game.format]}
      reward={{
        itemId: item.id,
        name: pick(item.name),
        text: rich(item.description),
        won,
        boxCount: inBox.size,
        action: rewardAction,
      }}
      marker={
        trial ? (
          <Badge tone="sandstone" icon="info">
            Ausprobieren ohne Klasse
          </Badge>
        ) : undefined
      }
    >
      {body}
    </PlayFrame>
  );
}

/** Route `/ort/:placeId/:gameId` */
export function PlayRoute() {
  const { placeId = '', gameId = '' } = useParams();
  return <PlayView key={`${placeId}/${gameId}`} placeId={placeId} gameId={gameId} />;
}
