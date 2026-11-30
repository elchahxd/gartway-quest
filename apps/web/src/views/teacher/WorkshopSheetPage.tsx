import { useState } from 'react';
import { allMinigames, FORMAT_NAMES } from '@gartway-quest/shared/content';
import {
  WORKSHOP_QUESTIONS,
  WORKSHOP_QUESTION_TEXT,
  WORKSHOP_TAGS,
  WORKSHOP_TAG_NAMES,
} from '@gartway-quest/shared/workshop';
import { Button, ButtonLink, Loader } from '../../design/components/index.ts';
import { DEFAULT_QUEST_ID, useQuestPackage } from '../../content/packages.ts';
import { plural } from '../../teacher/format.ts';

/** Kästchen zum Ankreuzen auf Papier */
function Box({ children }: { children: string }) {
  return (
    <span className="workshop-sheet__option">
      <span className="workshop-sheet__box" aria-hidden="true" />
      {children}
    </span>
  );
}

/**
 * Druckbarer Bewertungsbogen für Workshops ohne Geräte. Je Aufgabe dieselben
 * Fragen wie im Werkstatt-Modus, zum Ankreuzen. Kein Feld für Namen.
 */
export function WorkshopSheetPage() {
  const query = useQuestPackage(DEFAULT_QUEST_ID);
  const pkg = query.data?.pkg;
  const [placeIds, setPlaceIds] = useState<string[] | null>(null);
  if (!pkg) return <Loader />;
  const chosen = placeIds ?? pkg.places.map((place) => place.id);
  const games = allMinigames(pkg).filter((entry) => chosen.includes(entry.place.id));
  const toggle = (id: string, on: boolean) =>
    setPlaceIds(on ? [...chosen, id] : chosen.filter((entry) => entry !== id));

  return (
    <div className="teacher-page workshop-sheet-page">
      <div className="teacher-page__head teacher-print__hide">
        <h1>Bewertungsbogen</h1>
        <div className="teacher-form__actions">
          <ButtonLink to="/lehrkraefte/werkstatt" variant="quiet" icon="back">
            Zur Werkstatt
          </ButtonLink>
          <Button icon="print" onClick={() => window.print()} disabled={games.length === 0}>
            Drucken oder als PDF speichern
          </Button>
        </div>
      </div>
      <div className="teacher-card teacher-print__hide workshop-sheet__settings">
        <p className="teacher-note">
          Für Workshops ohne Geräte. Eine Gruppe kreuzt nach jedem Spiel gemeinsam an. Der Bogen hat
          kein Feld für Namen. Die Antworten tragt ihr hinterher nicht in die App ein, sie gehören
          in euren Änderungsbericht.
        </p>
        <fieldset className="teacher-field">
          <legend>Orte auf dem Bogen</legend>
          <div className="teacher-checks">
            {pkg.places.map((place) => (
              <label key={place.id} className="teacher-check">
                <input
                  type="checkbox"
                  checked={chosen.includes(place.id)}
                  onChange={(event) => toggle(place.id, event.target.checked)}
                />
                <span>
                  {place.name}
                  <small>
                    {plural(
                      place.stations.reduce((sum, station) => sum + station.minigames.length, 0),
                      'Spiel',
                      'Spiele',
                    )}
                  </small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <article className="workshop-sheet" aria-label="Bewertungsbogen zum Drucken">
        <header className="workshop-sheet__head">
          <h2 className="workshop-sheet__title">Bewertungsbogen Werkstatt</h2>
          <dl className="workshop-sheet__meta">
            <div>
              <dt>Quest</dt>
              <dd>{pkg.title.standard}</dd>
            </div>
            <div>
              <dt>Spielversion</dt>
              <dd>{pkg.version}</dd>
            </div>
            <div>
              <dt>Workshop am</dt>
              <dd className="workshop-sheet__line" />
            </div>
          </dl>
          <p className="workshop-sheet__hint">
            Kreuzt nach jedem Spiel gemeinsam an, was für eure Gruppe stimmt. Je Frage ein Kreuz,
            bei den Stichworten so viele, wie passen. Keine Namen.
          </p>
        </header>
        {games.length === 0 ? (
          <p className="teacher-empty">Wählt mindestens einen Ort.</p>
        ) : (
          <ol className="workshop-sheet__tasks">
            {games.map(({ place, game }) => (
              <li key={game.id} className="workshop-sheet__task">
                <h3>{game.title.standard}</h3>
                <p className="workshop-sheet__task-meta">
                  {place.name}, {FORMAT_NAMES[game.format]}, Kennung {game.id}
                </p>
                <div className="workshop-sheet__questions">
                  {WORKSHOP_QUESTIONS.map((question) => (
                    <div key={question} className="workshop-sheet__question">
                      <p>{WORKSHOP_QUESTION_TEXT[question].title}</p>
                      <div className="workshop-sheet__options">
                        {WORKSHOP_QUESTION_TEXT[question].answers.map((answer) => (
                          <Box key={answer}>{answer}</Box>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="workshop-sheet__question workshop-sheet__question--tags">
                    <p>Passt eines dieser Stichworte?</p>
                    <div className="workshop-sheet__options">
                      {WORKSHOP_TAGS.map((tag) => (
                        <Box key={tag}>{WORKSHOP_TAG_NAMES[tag]}</Box>
                      ))}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </article>
    </div>
  );
}
