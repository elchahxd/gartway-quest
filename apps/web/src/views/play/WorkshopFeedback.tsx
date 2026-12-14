import { useEffect, useId, useRef, useState } from 'react';
import {
  WORKSHOP_QUESTIONS,
  WORKSHOP_QUESTION_TEXT,
  WORKSHOP_TAGS,
  WORKSHOP_TAG_NAMES,
  type WorkshopQuestion,
  type WorkshopTag,
} from '@gartway-quest/shared/workshop';
import { Button, StatusMessage } from '../../design/components/index.ts';
import { useGroup } from '../../offline/GroupProvider.tsx';

type Answers = Partial<Record<WorkshopQuestion, 1 | 2 | 3>>;

/** Zufällige UUID v4, auch wo `crypto.randomUUID` fehlt. Sie trägt weder Zeit noch Gerät. */
function randomId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function Question({
  question,
  value,
  onChange,
}: {
  question: WorkshopQuestion;
  value: 1 | 2 | 3 | undefined;
  onChange: (value: 1 | 2 | 3) => void;
}) {
  const name = useId();
  const { title, answers } = WORKSHOP_QUESTION_TEXT[question];
  return (
    <fieldset className="workshop-question">
      <legend>{title}</legend>
      <div className="workshop-question__answers workshop-question__answers--scale">
        {answers.map((answer, index) => {
          const rating = (index + 1) as 1 | 2 | 3;
          return (
            <label key={answer} className="workshop-chip">
              <input
                type="radio"
                name={name}
                checked={value === rating}
                onChange={() => onChange(rating)}
              />
              <span>{answer}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * Freiwillige, gemeinsame Rückmeldung nach einem Minigame im Werkstatt-Modus.
 * Nur Antippen und Stichworte aus der festen Liste, kein Freitext. Gesendet
 * wird ohne Gruppe, ohne Rolle und ohne Uhrzeit.
 */
export function WorkshopFeedback({
  questId,
  taskId,
  contentVersion,
}: {
  questId: string;
  taskId: string;
  contentVersion: string;
}) {
  const { sendWorkshopFeedback, status } = useGroup();
  const [answers, setAnswers] = useState<Answers>({});
  const [tags, setTags] = useState<WorkshopTag[]>([]);
  const [state, setState] = useState<'open' | 'sent' | 'skipped'>('open');
  const titleId = useId();
  const complete = WORKSHOP_QUESTIONS.every((question) => answers[question]);
  const thanks = useRef<HTMLDivElement>(null);

  // Senden und Überspringen nehmen das Feld weg: Der Fokus geht an den Dank oder an das Ergebnis
  useEffect(() => {
    if (state === 'sent') thanks.current?.focus();
    if (state === 'skipped') document.getElementById('ergebnis-titel')?.focus();
  }, [state]);

  if (state === 'skipped') return null;
  if (state === 'sent') {
    return (
      <div ref={thanks} tabIndex={-1} className="workshop-feedback workshop-feedback--sent">
        <StatusMessage kind="success">
          <p>
            Danke, eure Rückmeldung ist gespeichert
            {status.online ? '.' : ' und geht beim nächsten Abgleich an den Server.'}
          </p>
        </StatusMessage>
      </div>
    );
  }

  const send = async () => {
    if (!complete) return;
    const sent = await sendWorkshopFeedback({
      id: randomId(),
      questId,
      taskId,
      contentVersion,
      fun: answers.fun!,
      difficulty: answers.difficulty!,
      understandable: answers.understandable!,
      tags,
    });
    setState(sent ? 'sent' : 'skipped');
  };

  return (
    <section className="workshop-feedback" aria-labelledby={titleId}>
      <div className="workshop-feedback__head">
        <h3 id={titleId}>Werkstatt: Wie war dieses Spiel?</h3>
        <p>
          Freiwillig. Tippt gemeinsam an, was für eure Gruppe stimmt. Ihr helft damit, das Spiel zu
          verbessern. Namen werden nicht gespeichert.
        </p>
      </div>
      {WORKSHOP_QUESTIONS.map((question) => (
        <Question
          key={question}
          question={question}
          value={answers[question]}
          onChange={(value) => setAnswers((current) => ({ ...current, [question]: value }))}
        />
      ))}
      <fieldset className="workshop-question">
        <legend>Passt eines dieser Stichworte? (freiwillig)</legend>
        <div className="workshop-question__answers">
          {WORKSHOP_TAGS.map((tag) => (
            <label key={tag} className="workshop-chip workshop-chip--tag">
              <input
                type="checkbox"
                checked={tags.includes(tag)}
                onChange={(event) =>
                  setTags((current) =>
                    event.target.checked
                      ? [...current, tag]
                      : current.filter((entry) => entry !== tag),
                  )
                }
              />
              <span>{WORKSHOP_TAG_NAMES[tag]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="workshop-feedback__actions">
        <Button icon="send" disabled={!complete} onClick={() => void send()}>
          Rückmeldung senden
        </Button>
        <Button variant="quiet" onClick={() => setState('skipped')}>
          Überspringen
        </Button>
        {!complete && (
          <p className="workshop-feedback__hint">Zum Senden alle drei Fragen beantworten.</p>
        )}
      </div>
    </section>
  );
}
