import pino, { type DestinationStream, type LoggerOptions } from 'pino';

/** Nur Codes und Namen aus diesen Zeichen gelangen ins Protokoll */
const SAFE = /^[A-Za-z0-9_.-]{1,64}$/;

/**
 * Fehlercode für das Protokoll: der SQLSTATE eines Datenbankfehlers
 * (`cause.code`), sonst der Code des Fehlers selbst, etwa `ECONNREFUSED`.
 * Meldung, SQL und Parameter gelangen nie ins Protokoll. drizzle hängt die
 * Parameter einer gescheiterten Anfrage an die Meldung, darunter Gruppennamen,
 * Klassencodes und Kennungen.
 */
export function errorCode(error: unknown): string {
  const candidates = [
    (error as { cause?: { code?: unknown } } | undefined)?.cause?.code,
    (error as { code?: unknown } | undefined)?.code,
  ];
  for (const code of candidates) {
    if (typeof code === 'string' && SAFE.test(code)) return code;
  }
  return 'unbekannt';
}

/**
 * Protokolle ohne personenbezogene Daten. Es erscheinen nur Methode,
 * Routenmuster, Status und Dauer, bei Fehlern Art, Fehlercode und Status, nie
 * Adresse mit Kennungen, Kopfzeilen, Nutzdaten, Token, Gruppennamen,
 * Lehrkraftpseudonyme oder die Meldung und Ursache eines Fehlers.
 */
export function loggerOptions(level: string): LoggerOptions {
  return {
    level,
    base: undefined,
    timestamp: pino.stdTimeFunctions.isoTime,
    serializers: {
      req(request: { method?: string; routeOptions?: { url?: string } }) {
        return { method: request.method, route: request.routeOptions?.url ?? 'ohne Route' };
      },
      res(reply: { statusCode?: number }) {
        return { statusCode: reply.statusCode };
      },
      err(error: { name?: unknown; statusCode?: number }) {
        return {
          type: typeof error.name === 'string' && SAFE.test(error.name) ? error.name : 'Error',
          code: errorCode(error),
          statusCode: error.statusCode,
        };
      },
    },
  };
}

export function createLogger(level: string, destination?: DestinationStream) {
  return destination ? pino(loggerOptions(level), destination) : pino(loggerOptions(level));
}
