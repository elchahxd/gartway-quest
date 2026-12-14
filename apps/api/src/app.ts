import Fastify, { type FastifyBaseLogger } from 'fastify';
import swagger from '@fastify/swagger';
import rateLimit from '@fastify/rate-limit';
import cookie from '@fastify/cookie';
import { fileURLToPath } from 'node:url';
import type { DestinationStream } from 'pino';
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { API_PREFIX, APP_NAME } from '@gartway-quest/shared';
import type { Database } from './db/client.ts';
import { createLogger } from './logging.ts';
import { Metrics } from './metrics.ts';
import { contributionRoutes } from './routes/contributions.ts';
import { eventRoutes } from './routes/events.ts';
import { groupRoutes } from './routes/groups.ts';
import { healthRoutes } from './routes/health.ts';
import { publicContributionRoutes } from './routes/public-contributions.ts';
import { teacherRoutes } from './routes/teacher.ts';
import { ContentCatalog } from './content/catalog.ts';
import { DemoIdentityProvider } from './identity/demo.ts';
import type { IdentityProvider } from './identity/provider.ts';
import { LiveChanges } from './services/live.ts';
import { workshopRoutes } from './routes/workshop.ts';
import type { ErrorResponse } from './routes/errors.ts';
import { DEFAULT_SCHOOL_YEAR_END } from './services/retention.ts';

export const API_VERSION = '0.1.1';

/** Inhaltspakete liegen neben `apps`, von `src` und `dist` aus gleich weit entfernt. */
export const DEFAULT_CONTENT_DIR = fileURLToPath(new URL('../../../content', import.meta.url));

export interface AppOptions {
  db: Database;
  logLevel?: string;
  logDestination?: DestinationStream;
  identity?: IdentityProvider;
  catalog?: ContentCatalog;
  /** Demo-Anmeldung ohne Prüfung einer Person, nur auf einer Demo-Instanz (DEMO_LOGIN) */
  demoLogin?: boolean;
  visitorCopiesPerHour?: number;
  visitorCopiesMax?: number;
  /** Letzter Tag des Schuljahres als MM-TT, für das Löschdatum je Lerngruppe */
  schoolYearEnd?: string;
  /**
   * Zahl der Proxys, deren Angabe in X-Forwarded-For gilt. Nur diesen Proxys wird
   * geglaubt, eine vom Gerät selbst gesetzte Angabe ändert die Adresse nicht.
   */
  proxyHops?: number;
}

export async function buildApp({
  db,
  logLevel = 'silent',
  logDestination,
  identity = new DemoIdentityProvider(),
  catalog = ContentCatalog.fromDirectory(DEFAULT_CONTENT_DIR),
  demoLogin = false,
  visitorCopiesPerHour = 5,
  visitorCopiesMax = 500,
  schoolYearEnd = DEFAULT_SCHOOL_YEAR_END,
  proxyHops = 1,
}: AppOptions) {
  const app = Fastify({
    loggerInstance: createLogger(logLevel, logDestination) as FastifyBaseLogger,
    // Fastify lässt eine reine Zahl hier wirkungslos, weil sie den direkten Gegenüber
    // nicht prüfen kann. Die API ist nur im internen Netz der Container erreichbar, ihr
    // einziger Gegenüber ist Caddy (compose.yaml veröffentlicht den Port nicht). Geglaubt
    // wird deshalb genau den letzten `proxyHops` Einträgen, nie einer Angabe des Geräts.
    trustProxy: proxyHops > 0 ? (_address: string, hop: number) => hop < proxyHops : false,
    bodyLimit: 1024 * 1024,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  const metrics = new Metrics();
  app.addHook('onResponse', async (request, reply) => {
    metrics.httpRequests.inc({
      method: request.method,
      route: request.routeOptions.url ?? 'ohne Route',
      status: String(reply.statusCode),
    });
  });

  app.setErrorHandler((error, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      const body: ErrorResponse = {
        error: 'invalid_request',
        message: 'Die Anfrage entspricht nicht dem Schema. Es wurde nichts gespeichert.',
        issues: error.validation.map((issue) => ({
          path: issue.instancePath || '/',
          message: issue.message ?? 'ungültig',
        })),
      };
      return reply.code(400).send(body);
    }
    const statusCode = (error as { statusCode?: number }).statusCode ?? 500;
    if (statusCode >= 500) {
      request.log.error(
        { err: error, route: request.routeOptions.url ?? 'ohne Route' },
        'Anfrage gescheitert',
      );
    }
    const body: ErrorResponse =
      statusCode === 429
        ? { error: 'rate_limited', message: 'Zu viele Anfragen. Bitte kurz warten.' }
        : statusCode < 500
          ? { error: 'bad_request', message: 'Die Anfrage konnte nicht verarbeitet werden.' }
          : { error: 'internal', message: 'Auf dem Server ist ein Fehler aufgetreten.' };
    return reply.code(statusCode).send(body);
  });

  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: `${APP_NAME} API`,
        version: API_VERSION,
        description:
          'Schnittstelle von Gartway Quest. Sie kennt nur Gruppen, nie einzelne Kinder. Lizenz EUPL-1.2.',
        license: {
          name: 'EUPL-1.2',
          url: 'https://interoperable-europe.ec.europa.eu/collection/eupl',
        },
      },
      components: {
        securitySchemes: {
          groupToken: {
            type: 'http',
            scheme: 'bearer',
            description: 'Zugangs-Token eines Gruppengeräts aus dem Beitritt',
          },
          teacherSession: {
            type: 'apiKey',
            in: 'cookie',
            name: 'gq_lehrkraft',
            description:
              'Sitzung einer Lehrkraft (HttpOnly, SameSite=Lax, über HTTPS mit Secure). Ändernde Anfragen brauchen zusätzlich den Kopf X-CSRF-Token.',
          },
        },
      },
      tags: [
        { name: 'Gruppen', description: 'Abgleich der Gruppengeräte' },
        { name: 'Lehrkräfte', description: 'Lehrkräftebereich mit Sitzung' },
        { name: 'Bildbeiträge', description: 'Offene Schnittstelle für freigegebene Bildbeiträge' },
        { name: 'Betrieb', description: 'Gesundheit und Zähler' },
      ],
    },
    transform: jsonSchemaTransform,
  });
  await app.register(rateLimit, { global: false });
  await app.register(cookie);

  await app.register(healthRoutes(db, metrics));
  const live = new LiveChanges();
  await app.register(eventRoutes(db, metrics, live), { prefix: API_PREFIX });
  await app.register(groupRoutes(db, live), { prefix: API_PREFIX });
  await app.register(contributionRoutes(db, live), { prefix: API_PREFIX });
  await app.register(workshopRoutes(db, catalog), { prefix: API_PREFIX });
  await app.register(publicContributionRoutes(db), { prefix: API_PREFIX });
  await app.register(
    teacherRoutes(db, {
      live,
      identity,
      catalog,
      demoLogin,
      visitorCopiesPerHour,
      visitorCopiesMax,
      schoolYearEnd,
    }),
    { prefix: API_PREFIX },
  );

  return app;
}
