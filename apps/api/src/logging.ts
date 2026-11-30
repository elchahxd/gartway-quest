import pino, { type DestinationStream, type LoggerOptions } from 'pino';

/**
 * Protokolle ohne personenbezogene Daten. Es erscheinen nur Methode,
 * Routenmuster, Status und Dauer, nie Adresse mit Kennungen, Kopfzeilen,
 * Nutzdaten, Token, Gruppennamen oder Lehrkraftpseudonyme.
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
      err(error: { name?: string; code?: string; statusCode?: number; message?: string }) {
        return {
          type: error.name,
          code: error.code,
          statusCode: error.statusCode,
          message: error.statusCode && error.statusCode < 500 ? undefined : error.message,
        };
      },
    },
  };
}

export function createLogger(level: string, destination?: DestinationStream) {
  return destination ? pino(loggerOptions(level), destination) : pino(loggerOptions(level));
}
