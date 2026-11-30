import { useRef, useState } from 'react';
import {
  Badge,
  Button,
  Dialog,
  Loader,
  PaperCard,
  Progress,
  SidePanel,
  Slider,
  SpeechBubble,
  StatusMessage,
  Switch,
  Tabs,
} from '../../design/components/index.ts';
import { PaperLayers } from '../../design/PaperLayers.tsx';
import { FlightIntoBox, FlyIn, PaperSnippets, Springy } from '../../design/motion/Motion.tsx';
import { Icon } from '../../design/Icon.tsx';
import { ItemImage } from '../../graphics/ItemImage.tsx';
import { BASTEI_SCENE } from '../../graphics/scenes/BasteiScene.tsx';

const THEMES = [
  { id: 'standard', title: 'Thema Standard', theme: 'day', contrast: 'standard' },
  { id: 'kontrast', title: 'Thema hoher Kontrast', theme: 'day', contrast: 'high' },
  { id: 'abend', title: 'Thema Abend', theme: 'evening', contrast: 'standard' },
] as const;

function Components({ id }: { id: string }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [tab, setTab] = useState('a');
  const [height, setHeight] = useState(120);
  const [readAloud, setReadAloud] = useState(true);
  const [snippets, setSnippets] = useState(false);
  const [flight, setFlight] = useState<{ from: DOMRect; to: DOMRect } | null>(null);
  const [inBox, setInBox] = useState(0);
  const itemRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  return (
    <div className="pattern__grid">
      <PaperCard depth={1}>
        <h3>Schaltflächen</h3>
        <div className="pattern__row">
          <Button>Hauptaktion</Button>
          <Button variant="secondary">Nebenaktion</Button>
          <Button variant="quiet">Leise Aktion</Button>
          <Button variant="reward" icon="star">
            Belohnung
          </Button>
          <Button large>Große Aktion</Button>
          <Button disabled>Nicht verfügbar</Button>
        </div>
      </PaperCard>
      <PaperCard depth={1}>
        <h3>Papierkarten in drei Tiefen</h3>
        <div className="pattern__row">
          <PaperCard depth={1} tone="porcelain">
            Tiefe 1
          </PaperCard>
          <PaperCard depth={2} tone="sandstone">
            Tiefe 2
          </PaperCard>
          <PaperCard depth={3} tone="candle" textured>
            Tiefe 3
          </PaperCard>
        </div>
      </PaperCard>
      <PaperCard depth={1}>
        <h3>Dialog und Seitenleiste</h3>
        <div className="pattern__row">
          <Button variant="secondary" onClick={() => setDialogOpen(true)}>
            Dialog öffnen
          </Button>
          <Button variant="secondary" onClick={() => setPanelOpen(true)}>
            Seitenleiste öffnen
          </Button>
        </div>
        <Dialog
          open={dialogOpen}
          title="Ein Dialog aus Papier"
          onClose={() => setDialogOpen(false)}
        >
          <p>Der Fokus bleibt im Dialog. Escape schließt ihn.</p>
        </Dialog>
        <SidePanel open={panelOpen} title="Seitenleiste" onClose={() => setPanelOpen(false)}>
          <p>Die Seitenleiste kommt von rechts.</p>
        </SidePanel>
      </PaperCard>
      <PaperCard depth={1}>
        <h3>Fortschritt und Meldungen</h3>
        <Progress value={2} total={5} label={`Fortschritt Muster ${id}`} text="2 von 5 Spielen" />
        <StatusMessage kind="info" announce={false}>
          Offline. 3 Ereignisse warten auf den Abgleich.
        </StatusMessage>
        <StatusMessage kind="success" announce={false}>
          Alles abgeglichen.
        </StatusMessage>
        <StatusMessage kind="hint" announce={false}>
          Tipp: Die Brücke ist aus Stein.
        </StatusMessage>
      </PaperCard>
      <PaperCard depth={1}>
        <h3>Reiter</h3>
        <Tabs
          label={`Reiter Muster ${id}`}
          active={tab}
          onChange={setTab}
          tabs={[
            { id: 'a', title: 'Übersicht', content: <p>Erster Reiter</p> },
            { id: 'b', title: 'Gruppen', content: <p>Zweiter Reiter</p> },
            { id: 'c', title: 'Raster', content: <p>Dritter Reiter</p> },
          ]}
        />
      </PaperCard>
      <PaperCard depth={1}>
        <h3>Schieberegler und Umschalter</h3>
        <Slider
          label={`Höhe ${id}`}
          value={height}
          min={0}
          max={400}
          unit="Meter"
          withNumberInput
          onChange={setHeight}
        />
        <Switch
          label={`Vorlesen ${id}`}
          description="Satz für Satz"
          checked={readAloud}
          onChange={setReadAloud}
        />
      </PaperCard>
      <PaperCard depth={1}>
        <h3>Sprechblase, Abzeichen, Ladeanzeige</h3>
        <SpeechBubble>Gut geschätzt! Ihr wart nur 14 Meter daneben.</SpeechBubble>
        <div className="pattern__row">
          <Badge icon="map">Kobalt</Badge>
          <Badge tone="pine" icon="check">
            abgeschlossen
          </Badge>
          <Badge tone="candle" icon="star">
            Gewinn
          </Badge>
          <Badge tone="sandstone" icon="handOver">
            Jetzt am Gerät: Protokoll
          </Badge>
          <Badge tone="muted">Entwurf</Badge>
        </div>
        <Loader text="Questpaket wird geladen" />
      </PaperCard>
      <PaperCard depth={1} className="pattern__wide">
        <h3>Papierebenen und Bewegung</h3>
        <div className="pattern__scene">
          <PaperLayers {...BASTEI_SCENE} aspect="xMidYMax slice" />
        </div>
        <div className="pattern__row">
          <FlyIn>
            <Badge tone="candle">Eingeflogen</Badge>
          </FlyIn>
          <Springy>
            <Button variant="secondary">Federt beim Antippen</Button>
          </Springy>
          <div ref={itemRef}>
            <ItemImage id="bastei-sandstein" size={72} />
          </div>
          <Button
            variant="reward"
            onClick={() => {
              if (itemRef.current && boxRef.current)
                setFlight({
                  from: itemRef.current.getBoundingClientRect(),
                  to: boxRef.current.getBoundingClientRect(),
                });
            }}
          >
            In die Kiste
          </Button>
          <div ref={boxRef} className="pattern__box">
            <Icon name="box" size={40} />
            <span>{inBox} in der Kiste</span>
          </div>
          <div className="pattern__snippets">
            <Button
              onClick={() => {
                setSnippets(false);
                requestAnimationFrame(() => setSnippets(true));
              }}
            >
              Papierschnipsel
            </Button>
            <PaperSnippets active={snippets} />
          </div>
        </div>
        {flight && (
          <FlightIntoBox
            from={flight.from}
            to={flight.to}
            onDone={() => {
              setFlight(null);
              setInBox((count) => count + 1);
            }}
          >
            <ItemImage id="bastei-sandstein" size={72} />
          </FlightIntoBox>
        )}
      </PaperCard>
    </div>
  );
}

/** Musterseite mit allen Bausteinen in allen Themen. Nur im Entwicklungsmodus. */
export default function PatternPage() {
  return (
    <main id="inhalt" className="pattern">
      <h1>Musterseite</h1>
      <p>Alle Bausteine in allen Themen. Diese Seite gibt es nur im Entwicklungsmodus.</p>
      {THEMES.map((theme) => (
        <section
          key={theme.id}
          className="pattern__theme"
          data-theme={theme.theme}
          data-contrast={theme.contrast}
          aria-labelledby={`pattern-${theme.id}`}
        >
          <h2 id={`pattern-${theme.id}`}>{theme.title}</h2>
          <Components id={theme.id} />
        </section>
      ))}
    </main>
  );
}
