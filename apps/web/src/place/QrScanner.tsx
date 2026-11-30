import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Button } from '../design/components/index.ts';

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>>;
}
interface BarcodeDetectorClass {
  new (options: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats(): Promise<string[]>;
}

/** Nativer Leser nur, wenn er QR-Codes kann, sonst jsqr auf dem Gerät */
async function nativeDetector(): Promise<BarcodeDetectorLike | null> {
  const Detector = (globalThis as { BarcodeDetector?: BarcodeDetectorClass }).BarcodeDetector;
  if (!Detector) return null;
  try {
    const formats = await Detector.getSupportedFormats();
    return formats.includes('qr_code') ? new Detector({ formats: ['qr_code'] }) : null;
  } catch {
    return null;
  }
}

/**
 * Liest einen QR-Code über die Kamera. Die Kamera startet erst, wenn diese
 * Komponente erscheint, also nach ausdrücklichem Antippen. Bilder bleiben im
 * Speicher der Seite und werden nach jedem Durchgang verworfen. Beim Verlassen
 * oder nach dem Fund werden alle Kameraspuren gestoppt.
 */
export function QrScanner({
  onFound,
  onDenied,
  onCancel,
}: {
  onFound: (text: string) => void;
  onDenied: () => void;
  onCancel: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState('Die Kamera startet …');
  const callbacks = useRef({ onFound, onDenied });
  callbacks.current = { onFound, onDenied };

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const stop = () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      if (video.current) video.current.srcObject = null;
    };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
      } catch (error) {
        if (!stopped) callbacks.current.onDenied();
        void error;
        return;
      }
      if (stopped || !video.current) {
        stop();
        return;
      }
      video.current.srcObject = stream;
      await video.current.play().catch(() => undefined);
      setStatus('Haltet den QR-Code am Ort vor die Kamera.');
      const detector = await nativeDetector();
      const scan = async () => {
        if (stopped || !video.current) return;
        const element = video.current;
        let found: string | null = null;
        if (element.videoWidth > 0) {
          if (detector) {
            const codes = await detector.detect(element).catch(() => []);
            found = codes[0]?.rawValue ?? null;
          } else {
            canvas.width = element.videoWidth;
            canvas.height = element.videoHeight;
            const context = canvas.getContext('2d', { willReadFrequently: true });
            if (context) {
              context.drawImage(element, 0, 0);
              const frame = context.getImageData(0, 0, canvas.width, canvas.height);
              found = jsQR(frame.data, frame.width, frame.height)?.data ?? null;
              context.clearRect(0, 0, canvas.width, canvas.height);
            }
          }
        }
        if (found) {
          stop();
          callbacks.current.onFound(found);
          return;
        }
        timer = window.setTimeout(() => void scan(), 250);
      };
      void scan();
    })();
    return stop;
  }, []);

  return (
    <div className="qr-scanner">
      <video ref={video} className="qr-scanner__video" muted playsInline aria-hidden="true" />
      <p className="qr-scanner__status" role="status">
        {status}
      </p>
      <Button variant="secondary" icon="close" onClick={onCancel}>
        Kamera ausschalten
      </Button>
    </div>
  );
}
