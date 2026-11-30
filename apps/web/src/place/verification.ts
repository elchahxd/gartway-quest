import type { Place } from '@gartway-quest/shared/content';

/**
 * Ortsbestätigung auf dem Gerät. Kamerabilder und Standort bleiben flüchtig
 * und verlassen das Gerät nie. Festgehalten wird nur, dass die Station
 * erreicht ist und auf welchem Weg, ohne Koordinaten.
 */
export type ReachedVia = 'qr' | 'standort' | 'klassenzimmer' | 'simuliert';

export const REACHED_NAMES: Record<ReachedVia, string> = {
  qr: 'mit dem QR-Code am Ort',
  standort: 'mit dem Standort des Geräts',
  klassenzimmer: 'in der Klassenzimmer-Variante',
  simuliert: 'mit „Ort simulieren“ (Demo-Funktion)',
};

/** Adresse im QR-Code am Ort. Ein Handy ohne App öffnet damit direkt den Ort. */
export function qrUrl(origin: string, place: Pick<Place, 'id' | 'qrId'>): string {
  return `${origin}/ort/${place.id}?ort=${place.qrId}`;
}

/** Ob ein gelesener QR-Code zu diesem Ort gehört, als Adresse oder als reine Kennung */
export function qrMatches(text: string, place: Pick<Place, 'qrId'>): boolean {
  const value = text.trim();
  if (value === place.qrId) return true;
  try {
    return new URL(value).searchParams.get('ort') === place.qrId;
  } catch {
    return false;
  }
}

/** Entfernung zweier Punkte in Metern (Haversine) */
export function distanceMeters(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/**
 * Fragt den Standort einmal ab und vergleicht ihn mit dem Umkreis des Ortes.
 * Die Position verlässt diese Funktion nicht, zurück kommt nur ja oder nein.
 */
export function checkLocation(
  place: Pick<Place, 'coordinates' | 'radiusMeters'>,
): Promise<'inside' | 'outside' | 'denied' | 'unavailable'> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) {
      resolve('unavailable');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const inside =
          distanceMeters(
            { lat: position.coords.latitude, lon: position.coords.longitude },
            place.coordinates,
          ) <= place.radiusMeters;
        resolve(inside ? 'inside' : 'outside');
      },
      (error) => resolve(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable'),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  });
}
