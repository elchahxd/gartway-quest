import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { Place } from '@gartway-quest/shared/content';
import { Button, Loader } from '../../design/components/index.ts';
import { DEFAULT_QUEST_ID, useQuestPackage } from '../../content/packages.ts';
import { qrUrl } from '../../place/verification.ts';

/** Schriften wie in der App, mit Ersatz für das heruntergeladene SVG */
const DISPLAY_FONT = "'Fraunces Variable', Fraunces, Georgia, serif";
const TEXT_FONT =
  "'Atkinson Hyperlegible Next Variable', 'Atkinson Hyperlegible Next', Arial, sans-serif";

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Hinweis unter jedem Code, auf dem Bogen und als Text auf der Seite */
const SHEET_NOTE = ['Gut sichtbar am Ort aufhängen.', 'Gruppen lesen ihn in der App.'] as const;

/** Druckbogen A4 mit dem QR-Code jedes Ortes als SVG */
export async function qrSheet(places: Place[], origin: string): Promise<string> {
  const cells = await Promise.all(
    places.map(async (place, index) => {
      const code = await QRCode.toString(qrUrl(origin, place), {
        type: 'svg',
        margin: 0,
        errorCorrectionLevel: 'M',
        color: { dark: '#14213f', light: '#ffffff' },
      });
      // Jeder Code trägt seinen Namen, auch in der heruntergeladenen Datei
      const name = escape(`QR-Code für ${place.name}`);
      const inner = code.replace(
        /^<svg[^>]*viewBox="([^"]+)"[^>]*>/,
        (_, viewBox: string) =>
          `<svg viewBox="${viewBox}" x="17" y="20" width="56" height="56" role="img" aria-label="${name}"><title>${name}</title>`,
      );
      const x = 15 + (index % 2) * 95;
      const y = 22 + Math.floor(index / 2) * 132;
      return (
        `<g transform="translate(${x} ${y})">` +
        '<rect width="90" height="125" rx="4" fill="#ffffff" stroke="#7a879f" stroke-width="0.6"/>' +
        `<text x="45" y="12" text-anchor="middle" font-family="${DISPLAY_FONT}" font-size="${place.name.length > 16 ? 6.6 : 7.5}" font-weight="700" fill="#14213f">${escape(place.name)}</text>` +
        inner +
        `<text x="45" y="88" text-anchor="middle" font-family="${TEXT_FONT}" font-size="4.4" fill="#3c4b6b">${escape(place.region)}</text>` +
        `<text x="45" y="96" text-anchor="middle" font-family="${TEXT_FONT}" font-size="4" fill="#3c4b6b">${escape(place.qrId)}</text>` +
        `<text x="45" y="106" text-anchor="middle" font-family="${TEXT_FONT}" font-size="4.2" fill="#14213f">${SHEET_NOTE[0]}</text>` +
        `<text x="45" y="113" text-anchor="middle" font-family="${TEXT_FONT}" font-size="4.2" fill="#14213f">${SHEET_NOTE[1]}</text>` +
        '</g>'
      );
    }),
  );
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="210mm" height="297mm">' +
    '<rect width="210" height="297" fill="#ffffff"/>' +
    `<text x="15" y="14" font-family="${DISPLAY_FONT}" font-size="7" font-weight="700" fill="#14213f">Gartway Quest · QR-Codes der Orte</text>` +
    cells.join('') +
    '</svg>'
  );
}

/**
 * Druckbogen der QR-Codes im Lehrkräftebereich. Der Bogen ist ein Bild, seine
 * Orte stehen daneben als Liste, damit Screenreader sie lesen.
 */
export function QrSheetPage() {
  const pkg = useQuestPackage(DEFAULT_QUEST_ID).data?.pkg;
  const [svg, setSvg] = useState<string>();
  useEffect(() => {
    if (pkg) void qrSheet(pkg.places, window.location.origin).then(setSvg);
  }, [pkg]);
  const download = () => {
    if (!svg) return;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'qr-codes-orte.svg';
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="teacher-page">
      <div className="teacher-page__head">
        <h1>QR-Codes der Orte</h1>
        <div className="teacher-form__actions teacher-print__hide">
          <Button icon="print" onClick={() => window.print()} disabled={!svg}>
            Drucken
          </Button>
          <Button variant="secondary" onClick={download} disabled={!svg}>
            Als SVG herunterladen
          </Button>
        </div>
      </div>
      <p className="teacher-note teacher-print__hide">
        Je Ort ein QR-Code für die Ortsbestätigung. Gruppen lesen ihn in der App mit der Kamera, ein
        Handy ohne App öffnet damit den Ort. Der Code enthält nur die Adresse des Ortes.
      </p>
      {pkg && (
        <section
          className="teacher-card teacher-card--narrow teacher-print__hide"
          aria-labelledby="bogen-orte"
        >
          <h2 id="bogen-orte" className="teacher-qr-places__title">
            Orte auf dem Bogen
          </h2>
          <ul className="teacher-qr-places" aria-labelledby="bogen-orte">
            {pkg.places.map((place) => (
              <li key={place.id}>
                {place.name}, {place.region}, Kennung {place.qrId}
              </li>
            ))}
          </ul>
          {/* Was der Bogen als Text trägt, steht auch hier (WCAG 1.4.5) */}
          <p className="teacher-note">Unter jedem Code steht: {SHEET_NOTE.join(' ')}</p>
        </section>
      )}
      {svg ? (
        <div
          className="teacher-card teacher-print__sheet"
          role="img"
          aria-label={`Druckbogen mit ${pkg?.places.length ?? 0} QR-Codes, je einer für jeden Ort`}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <Loader text="Der Druckbogen entsteht" />
      )}
    </div>
  );
}
