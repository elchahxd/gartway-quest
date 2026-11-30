/**
 * Anfragebegrenzung für Routen eines Gruppengeräts. Sie zählt je Gruppe, nicht je
 * Adresse: In einer Schule teilen sich alle Geräte einer Klasse meist eine öffentliche
 * Adresse. Ohne gültiges Zugangs-Token beantworten diese Routen nichts, eine fremde
 * Kennung bringt also nur 401.
 */
export function perGroup(max: number) {
  return {
    rateLimit: {
      max,
      timeWindow: '1 minute',
      keyGenerator: (request: { params: unknown }) =>
        `gruppe:${(request.params as { id: string }).id}`,
    },
  };
}
