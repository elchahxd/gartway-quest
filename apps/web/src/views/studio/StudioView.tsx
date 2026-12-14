import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  MAX_CONTRIBUTIONS_PER_GROUP,
  renderCollageSvg,
  type CollageInput,
} from '@gartway-quest/shared/collage';
import type { ContentPackage } from '@gartway-quest/shared/content';
import { uuidv7 } from '@gartway-quest/shared/engine';
import { ITEM_GRAPHICS } from '@gartway-quest/shared/graphics';
import {
  Badge,
  Button,
  ButtonLink,
  Dialog,
  PaperCard,
  StatusMessage,
} from '../../design/components/index.ts';
import { Icon } from '../../design/Icon.tsx';
import { PaperGround } from '../../design/PaperGround.tsx';
import { DEFAULT_QUEST_ID, useQuestPackage } from '../../content/packages.ts';
import { useText } from '../../content/text.ts';
import { useCollageDescription } from '../../graphics/collage-description.ts';
import { ItemImage } from '../../graphics/ItemImage.tsx';
import { Header } from '../../layout/Header.tsx';
import { LoadError, PageLoader } from '../common/NotFound.tsx';
import { useGroup } from '../../offline/GroupProvider.tsx';
import type { GroupAccess } from '../../offline/store.ts';
import {
  STATE_TEXT,
  SubmitError,
  submitContribution,
  useGroupContributions,
} from '../../studio/contributions.ts';
import { initialDraft, restoreDraft, type StudioDraft } from '../../studio/draft.ts';
import { Studio } from './Studio.tsx';

/** Das Item, das der Schnellweg an der Bastei gewinnt */
export const TRIAL_ITEM = 'bastei-sandstein';

/** Nur Items mit Grafik können ins Bild. Ein Test prüft, dass jedes Item der Beispielquest eine hat. */
const placeable = (ids: Iterable<string>) =>
  [...new Set(ids)].filter((id) => ITEM_GRAPHICS[id]).sort();

function finalPlace(pkg: ContentPackage) {
  return pkg.places.find((place) => place.kind === 'final');
}

function Intro({ title, lead, badge }: { title: string; lead: string; badge?: string }) {
  return (
    <div className="studio-page__intro">
      {badge && <Badge tone="sandstone">{badge}</Badge>}
      <h1>{title}</h1>
      <p className="studio-page__lead">{lead}</p>
    </div>
  );
}

/** Seite des Studios. `ground` legt unter gesperrte Zustände den Papierboden. */
function StudioPage({ children, ground = false }: { children: React.ReactNode; ground?: boolean }) {
  return (
    <div className={ground ? 'studio-page studio-page--ground' : 'studio-page'}>
      <Header
        middle={
          <ButtonLink to="/" variant="quiet" icon="back">
            Zur Karte
          </ButtonLink>
        }
      />
      <main id="inhalt" className="studio-page__main">
        {children}
      </main>
      {ground && <PaperGround />}
    </div>
  );
}

function PackageState({ query }: { query: ReturnType<typeof useQuestPackage> }) {
  if (query.isPending) return <PageLoader text="Das Studio wird geladen" />;
  return (
    <LoadError
      title="Das Studio fehlt noch"
      text="Das Studio ließ sich gerade nicht laden. Prüft die Verbindung und versucht es noch einmal. Euer gesicherter Stand ist nicht verloren."
      onRetry={() => void query.refetch()}
    />
  );
}

/**
 * Vorbereiteter Spielstand für den Schnellweg: Die finale Quest ist schon
 * erledigt, alle Items liegen in der Kiste. Gespeichert und eingereicht wird nichts.
 */
export function PreparedStudioView() {
  const query = useQuestPackage(DEFAULT_QUEST_ID);
  const pkg = query.data?.pkg;
  const owned = useMemo(() => placeable(pkg?.items.map((item) => item.id) ?? []), [pkg]);
  const [draft, setDraft] = useState<StudioDraft>();
  useEffect(() => {
    if (pkg && !draft) setDraft(initialDraft(owned));
  }, [pkg, draft, owned]);

  if (!pkg) return <PackageState query={query} />;
  if (!draft) return <PageLoader text="Das Studio wird geladen" />;
  return (
    <StudioPage>
      <Studio
        intro={
          <Intro
            badge="Vorbereiteter Spielstand"
            title="Euer Bild"
            lead="Hier ist die letzte Aufgabe in Meißen schon erledigt, und alle Items liegen in der Kiste. Euer Sandstein von der Bastei ist auch dabei."
          />
        }
        pkg={pkg}
        owned={owned}
        draft={draft}
        onDraft={setDraft}
        highlight={TRIAL_ITEM}
        actions={() => (
          <div className="studio-submit">
            <p className="studio-submit__text">
              Im vorbereiteten Spielstand wird nichts gespeichert und nichts eingereicht. Mit einer
              Klasse reicht eure Gruppe ihr Bild bei der Lehrkraft ein, und sie entscheidet über die
              Galeriewand.
            </p>
            <ButtonLink to="/beitreten" variant="secondary" icon="forward">
              Mit Klassencode beitreten
            </ButtonLink>
          </div>
        )}
      />
    </StudioPage>
  );
}

/** Studio einer beigetretenen Gruppe. Es öffnet sich nach der finalen Quest. */
export function GroupStudioView() {
  const query = useQuestPackage(DEFAULT_QUEST_ID);
  const pick = useText();
  const { ready, access, progress, recall, remember } = useGroup();
  const pkg = query.data?.pkg;
  const final = pkg ? finalPlace(pkg) : undefined;
  const owned = useMemo(
    () =>
      placeable(progress.filter((entry) => entry.questId === pkg?.id).map((entry) => entry.itemId)),
    [progress, pkg],
  );
  const finalDone = Boolean(
    pkg &&
    final &&
    final.stations
      .flatMap((station) => station.minigames)
      .every((game) => progress.some((entry) => entry.gameId === game.id)),
  );
  const draftKey = `studio/${DEFAULT_QUEST_ID}`;
  const [draft, setDraft] = useState<StudioDraft>();
  useEffect(() => {
    if (!pkg || !finalDone || draft) return;
    let cancelled = false;
    void recall(draftKey).then((stored) => {
      if (!cancelled) setDraft(restoreDraft(stored, owned));
    });
    return () => {
      cancelled = true;
    };
  }, [pkg, finalDone, draft, owned, recall, draftKey]);
  const changeDraft = useCallback(
    (next: StudioDraft) => {
      setDraft(next);
      void remember(draftKey, JSON.stringify(next));
    },
    [remember, draftKey],
  );

  if (!pkg) return <PackageState query={query} />;
  if (!ready) return <PageLoader text="Das Studio wird geladen" />;
  if (!access) {
    return (
      <StudioPage ground>
        <PaperCard depth={2} textured className="studio-page__locked-card">
          <Intro
            title="Euer Bild"
            lead="Das Studio gehört zu einer Gruppe, die mit dem Klassencode beigetreten ist."
          />
          <div className="studio-page__locked">
            <ButtonLink to="/beitreten" icon="forward">
              Mit Klassencode beitreten
            </ButtonLink>
            <ButtonLink to="/ausprobieren/studio" variant="secondary">
              Vorbereiteten Spielstand ansehen
            </ButtonLink>
          </div>
        </PaperCard>
      </StudioPage>
    );
  }
  if (!finalDone) {
    return (
      <StudioPage ground>
        <PaperCard depth={2} textured className="studio-page__locked-card">
          <Intro
            title="Euer Bild"
            lead={`Das Studio öffnet sich nach der letzten Aufgabe am Ort ${final ? `„${final.name}“` : 'der finalen Quest'}. Dort gestaltet ihr aus euren Items ein gemeinsames Bild.`}
          />
          <div className="studio-page__locked">
            <p className="studio-page__count">
              <Icon name="box" /> In eurer Kiste {owned.length === 1 ? 'liegt' : 'liegen'}{' '}
              {owned.length} {owned.length === 1 ? 'Item' : 'Items'}.
            </p>
            {owned.length > 0 && (
              <ul className="studio-page__owned">
                {pkg.items
                  .filter((item) => owned.includes(item.id))
                  .map((item) => (
                    <li key={item.id}>
                      <ItemImage id={item.id} size={64} />
                      <span>{pick(item.name)}</span>
                    </li>
                  ))}
              </ul>
            )}
            <ButtonLink to="/" icon="map">
              Zur Karte
            </ButtonLink>
          </div>
        </PaperCard>
      </StudioPage>
    );
  }
  if (!draft) return <PageLoader text="Das Studio wird geladen" />;
  return (
    <StudioPage>
      <Studio
        intro={
          <Intro
            title={`Euer Bild, Gruppe ${access.session.name}`}
            lead="Wählt Items aus eurer Kiste und probiert aus, wie sie zusammen wirken. Auf dem Bild stehen keine Namen."
          />
        }
        pkg={pkg}
        owned={owned}
        draft={draft}
        onDraft={changeDraft}
        actions={(input) => <SubmitArea access={access} input={input} pkg={pkg} />}
      />
    </StudioPage>
  );
}

function SubmitArea({
  access,
  input,
  pkg,
}: {
  access: GroupAccess;
  input: CollageInput;
  pkg: ContentPackage;
}) {
  const { status } = useGroup();
  // Eingereichte Bilder heißen wie die Vorschau, im Lehrkräftebereich und auf der Wand
  const describe = useCollageDescription(pkg);
  const queryClient = useQueryClient();
  const list = useGroupContributions(access, status.online);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<SubmitError>();
  const [sent, setSent] = useState(false);
  // Dieselbe Kennung für Wiederholungen, damit kein zweiter Beitrag entsteht
  const pendingId = useRef<string>(undefined);
  const result = useRef<HTMLDivElement>(null);
  const showResult = useRef(false);
  const contributions = list.data ?? [];
  const full = contributions.length >= MAX_CONTRIBUTIONS_PER_GROUP;

  const send = async () => {
    setConfirming(false);
    setSending(true);
    setError(undefined);
    pendingId.current ??= uuidv7();
    try {
      await submitContribution(access, pendingId.current, input);
      pendingId.current = undefined;
      setSent(true);
      await queryClient.invalidateQueries({ queryKey: ['group-contributions'] });
    } catch (caught) {
      setError(
        caught instanceof SubmitError
          ? caught
          : new SubmitError('Das Einreichen hat gerade nicht geklappt.', 'other'),
      );
    } finally {
      showResult.current = true;
      setSending(false);
    }
  };

  // Nach dem Einreichen liegt der Fokus auf der Meldung, Erfolg oder Problem. Screenreader
  // lesen dort weiter statt am Seitenanfang.
  useEffect(() => {
    if (!showResult.current || sending) return;
    showResult.current = false;
    result.current?.focus();
  });

  return (
    <div className="studio-submit">
      {(sent || error) && (
        <div ref={result} tabIndex={-1} className="studio-submit__result">
          {/* Auch mit Fokus angesagt: Firefox kann zugleich nach dauerhaftem Speicher fragen */}
          {sent && (
            <StatusMessage kind="success" announce="always">
              <p>Euer Bild ist eingereicht. Es wartet auf die Freigabe durch eure Lehrkraft.</p>
            </StatusMessage>
          )}
          {error && (
            <StatusMessage kind="problem">
              <p>{error.message}</p>
            </StatusMessage>
          )}
        </div>
      )}
      {full ? (
        <p className="studio-submit__text">
          Ihr habt {MAX_CONTRIBUTIONS_PER_GROUP} Bilder eingereicht. Mehr gehen nicht, ihr könnt
          aber weiter gestalten.
        </p>
      ) : (
        <>
          <Button
            large
            icon="send"
            disabled={!status.online}
            aria-disabled={sending || undefined}
            onClick={() => setConfirming(true)}
          >
            {sending ? 'Wird eingereicht' : 'Bild einreichen'}
          </Button>
          <p className="studio-submit__text">
            {status.online
              ? 'Eure Lehrkraft sieht das Bild und entscheidet, ob es auf die Galeriewand kommt.'
              : 'Zum Einreichen braucht das Gerät Netz. Euer Entwurf bleibt auf dem Gerät.'}
          </p>
        </>
      )}
      {contributions.length > 0 && (
        <section className="studio-sent" aria-labelledby="eingereicht-titel">
          <h3 id="eingereicht-titel" className="studio-sent__title">
            Eingereicht
          </h3>
          <ul className="studio-sent__list">
            {contributions.map((entry, index) => (
              <li key={entry.id} className={`studio-sent__item studio-sent__item--${entry.state}`}>
                <span
                  className="studio-sent__thumb"
                  role="img"
                  aria-label={describe(entry.input.itemIds, entry.input.params)}
                  dangerouslySetInnerHTML={{ __html: renderCollageSvg(entry.input) }}
                />
                <span>
                  <span className="studio-sent__name">Bild {index + 1}</span>
                  <span className="studio-sent__state">{STATE_TEXT[entry.state]}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Dialog open={confirming} title="Bild einreichen?" onClose={() => setConfirming(false)}>
        <p>
          Eure Lehrkraft sieht das Bild und entscheidet, ob es auf die Galeriewand kommt. Auf dem
          Bild stehen keine Namen. Eure Gruppe kann bis zu {MAX_CONTRIBUTIONS_PER_GROUP} Bilder
          einreichen.
        </p>
        <div className="studio-dialog__actions">
          <Button icon="send" onClick={() => void send()}>
            Jetzt einreichen
          </Button>
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            Weiter gestalten
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
