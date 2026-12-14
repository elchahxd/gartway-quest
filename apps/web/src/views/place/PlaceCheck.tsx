import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { Place } from '@gartway-quest/shared/content';
import { announce } from '../../design/announce.tsx';
import { Badge, Button, StatusMessage } from '../../design/components/index.ts';
import { Icon } from '../../design/Icon.tsx';
import { useRichText } from '../../content/text.ts';
import { useGroup } from '../../offline/GroupProvider.tsx';
import { QrScanner } from '../../place/QrScanner.tsx';
import {
  REACHED_NAMES,
  checkLocation,
  qrMatches,
  type ReachedVia,
} from '../../place/verification.ts';

type Mode = 'choose' | 'camera' | 'denied' | 'locating';

/**
 * „Seid ihr am Ort?“ Die Gruppe bestätigt den Ort über den QR-Code, den
 * Standort oder spielt in der Klassenzimmer-Variante. Die Bestätigung sperrt
 * keine Spiele, damit niemand an Kamera oder Standort hängen bleibt.
 */
export function PlaceCheck({ place, classroom }: { place: Place; classroom: boolean }) {
  const rich = useRichText();
  const { access, recall, remember } = useGroup();
  const [reached, setReached] = useState<ReachedVia | null>(null);
  const [mode, setMode] = useState<Mode>('choose');
  const [message, setMessage] = useState<string>();
  const [params, setParams] = useSearchParams();
  const classroomButton = useRef<HTMLButtonElement>(null);
  const cameraButton = useRef<HTMLButtonElement>(null);
  const reachedTitle = useRef<HTMLHeadingElement>(null);
  // Nur nach einer Aktion auf dieser Ansicht wandert der Fokus, nicht beim Laden
  const moveFocus = useRef<'reached' | 'camera' | null>(null);
  const key = `ort/${place.id}`;

  useEffect(() => {
    if (!access) return;
    void recall(key).then((value) => {
      if (value && value in REACHED_NAMES) setReached(value as ReachedVia);
    });
  }, [access, recall, key]);

  const confirm = (via: ReachedVia, byAction = true) => {
    if (byAction) moveFocus.current = 'reached';
    setReached(via);
    setMode('choose');
    setMessage(undefined);
    void remember(key, via);
    announce(`Station erreicht. Bestätigt ${REACHED_NAMES[via]}.`);
  };

  // Ein Handy hat den QR-Code mit der eigenen Kamera gelesen und die Adresse geöffnet.
  useEffect(() => {
    const code = params.get('ort');
    if (!code) return;
    if (qrMatches(code, place)) confirm('qr', false);
    params.delete('ort');
    setParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  useEffect(() => {
    if (mode === 'denied') classroomButton.current?.focus();
  }, [mode]);

  // Die bediente Taste verschwindet: an die Überschrift „Station erreicht“ oder zurück an die Kamera
  useEffect(() => {
    const target = moveFocus.current;
    if (target === 'reached' && reached) reachedTitle.current?.focus();
    else if (target === 'camera' && mode === 'choose') cameraButton.current?.focus();
    else return;
    moveFocus.current = null;
  }, [reached, mode]);

  if (classroom) {
    return (
      <section className="place-check place-check--done" aria-labelledby="ortcheck-titel">
        <h2 id="ortcheck-titel" className="place-check__title">
          <Icon name="check" size={20} /> Klassenzimmer-Variante
        </h2>
        <p>
          Eure Lehrkraft hat diesen Ort für das Klassenzimmer freigegeben.{' '}
          {rich(place.classroomVariant)}
        </p>
      </section>
    );
  }

  if (reached) {
    return (
      <section className="place-check place-check--done" aria-labelledby="ortcheck-titel">
        <h2 ref={reachedTitle} id="ortcheck-titel" className="place-check__title" tabIndex={-1}>
          <Icon name="check" size={20} /> Station erreicht
        </h2>
        <p>Bestätigt {REACHED_NAMES[reached]}. Festgehalten ist nur, dass ihr hier seid.</p>
      </section>
    );
  }

  return (
    <section className="place-check" aria-labelledby="ortcheck-titel">
      <h2 id="ortcheck-titel" className="place-check__title">
        Seid ihr am Ort?
      </h2>
      <p>
        Bestätigt den Ort mit dem QR-Code oder dem Standort. Bilder der Kamera und euer Standort
        bleiben auf diesem Gerät und werden nirgends gespeichert.
      </p>
      {message && <StatusMessage kind="problem">{message}</StatusMessage>}
      {mode === 'camera' ? (
        <QrScanner
          onFound={(text) => {
            if (qrMatches(text, place)) confirm('qr');
            else {
              moveFocus.current = 'camera';
              setMode('choose');
              setMessage(
                'Dieser QR-Code gehört zu einem anderen Ort. Sucht den Code an diesem Ort.',
              );
            }
          }}
          onDenied={() => setMode('denied')}
          onCancel={() => {
            moveFocus.current = 'camera';
            setMode('choose');
          }}
        />
      ) : (
        <div className="place-check__options">
          <Button ref={cameraButton} icon="qr" onClick={() => setMode('camera')}>
            Kamera einschalten und QR-Code lesen
          </Button>
          <Button
            variant="secondary"
            icon="map"
            aria-disabled={mode === 'locating' || undefined}
            onClick={async () => {
              setMode('locating');
              const result = await checkLocation(place);
              if (result === 'inside') return confirm('standort');
              setMode(result === 'denied' ? 'denied' : 'choose');
              setMessage(
                result === 'outside'
                  ? 'Das Gerät ist noch nicht im Umkreis des Ortes. Versucht es am Ort noch einmal oder nutzt den QR-Code.'
                  : result === 'denied'
                    ? 'Der Standort ist nicht freigegeben.'
                    : 'Der Standort ließ sich gerade nicht bestimmen.',
              );
            }}
          >
            {mode === 'locating' ? 'Standort wird geprüft …' : 'Standort prüfen'}
          </Button>
        </div>
      )}
      {mode === 'denied' && (
        <StatusMessage kind="info">
          Ohne Kamera oder Standort geht es mit der Klassenzimmer-Variante weiter.
        </StatusMessage>
      )}
      <div className="place-check__fallback">
        <p>{rich(place.classroomVariant)}</p>
        <Button ref={classroomButton} variant="secondary" onClick={() => confirm('klassenzimmer')}>
          Klassenzimmer-Variante nutzen
        </Button>
      </div>
      <div className="place-check__demo">
        <Badge tone="sandstone" icon="info">
          Demo-Funktion
        </Badge>
        <Button variant="quiet" onClick={() => confirm('simuliert')}>
          Ort simulieren
        </Button>
      </div>
    </section>
  );
}
