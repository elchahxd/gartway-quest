import { Header } from '../../layout/Header.tsx';
import { PaperGround } from '../../design/PaperGround.tsx';
import { Button, ButtonLink, Loader, PaperCard } from '../../design/components/index.ts';

export function NotFound() {
  return (
    <div className="simple-page">
      <Header />
      <main id="inhalt" className="simple-page__content">
        <PaperCard depth={2} textured as="section" aria-labelledby="titel">
          <h1 id="titel">Diese Seite gibt es hier nicht</h1>
          <p>Die Adresse führt zu keiner Ansicht. Von der Karte aus kommt ihr überall hin.</p>
          <ButtonLink to="/" icon="map">
            Zur Karte
          </ButtonLink>
        </PaperCard>
      </main>
      <PaperGround />
    </div>
  );
}

/**
 * Fängt Fehler beim Aufbau einer Ansicht ab. Statt eines Fehlerbilds steht
 * hier, was die Gruppe tun kann. Gesicherter Fortschritt bleibt erhalten.
 */
export function RouteError() {
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  return (
    <div className="simple-page">
      <Header />
      <main id="inhalt" className="simple-page__content">
        <PaperCard depth={2} textured as="section" aria-labelledby="titel">
          <h1 id="titel">
            {offline ? 'Diese Ansicht braucht einmal Netz' : 'Diese Ansicht hat sich verhakt'}
          </h1>
          {offline ? (
            <p>
              Ohne Netz lässt sich diese Ansicht auf diesem Gerät noch nicht öffnen, weil sie noch
              nicht geladen war. Euer gesicherter Stand ist nicht verloren. Sobald wieder Netz da
              ist, geht es weiter. Für den Ausflug ladet die Quest vorher mit „Für unterwegs laden“.
            </p>
          ) : (
            <p>
              Euer gesicherter Stand ist nicht verloren. Ladet die Seite neu oder geht zurück zur
              Karte.
            </p>
          )}
          <div className="simple-page__actions">
            <Button icon="sync" onClick={() => window.location.reload()}>
              Seite neu laden
            </Button>
            <ButtonLink to="/" variant="secondary" icon="map">
              Zur Karte
            </ButtonLink>
          </div>
        </PaperCard>
      </main>
      <PaperGround />
    </div>
  );
}

/**
 * Ein Inhalt ließ sich nicht laden. Wie die übrigen Hinweise auf einer
 * Papierkarte mit Überschrift, dazu erneut laden und der Weg zur Karte.
 */
export function LoadError({
  title,
  text,
  onRetry,
}: {
  title: string;
  text: string;
  onRetry: () => void;
}) {
  return (
    <div className="simple-page">
      <Header />
      <main id="inhalt" className="simple-page__content">
        <PaperCard depth={2} textured as="section" aria-labelledby="titel">
          <h1 id="titel">{title}</h1>
          <p>{text}</p>
          <div className="simple-page__actions">
            <Button icon="sync" onClick={onRetry}>
              Noch einmal laden
            </Button>
            <ButtonLink to="/" variant="secondary" icon="map">
              Zur Karte
            </ButtonLink>
          </div>
        </PaperCard>
      </main>
      <PaperGround />
    </div>
  );
}

/** Eine Ansicht lädt noch. Kopfleiste und Demohinweis stehen schon, die Falte zeigt, dass es weitergeht. */
export function PageLoader({ text }: { text: string }) {
  return (
    <div className="simple-page">
      <Header />
      <main id="inhalt" className="simple-page__content simple-page__content--loading">
        <Loader text={text} />
      </main>
      <PaperGround />
    </div>
  );
}
