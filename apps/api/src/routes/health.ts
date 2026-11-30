import { sql } from 'drizzle-orm';
import { z } from 'zod';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { Database } from '../db/client.ts';
import type { Metrics } from '../metrics.ts';

const status = z.object({ status: z.enum(['ok', 'unavailable']) });

export function healthRoutes(db: Database, metrics: Metrics): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/health/live',
      {
        // Gesundheitsabfragen kommen alle paar Sekunden, sie stehen nur bei Fehlern im Protokoll.
        logLevel: 'warn',
        schema: {
          summary: 'Prozess läuft',
          tags: ['Betrieb'],
          response: { 200: status },
        },
      },
      async () => ({ status: 'ok' as const }),
    );

    app.get(
      '/health/ready',
      {
        logLevel: 'warn',
        schema: {
          summary: 'Bereit für Anfragen, Datenbank erreichbar',
          tags: ['Betrieb'],
          response: { 200: status, 503: status },
        },
      },
      async (_request, reply) => {
        try {
          await db.execute(sql`select 1`);
          return { status: 'ok' as const };
        } catch {
          return reply.code(503).send({ status: 'unavailable' as const });
        }
      },
    );

    app.get(
      '/metrics',
      {
        schema: {
          summary: 'Zähler im Prometheus-Textformat',
          tags: ['Betrieb'],
          response: { 200: z.string() },
        },
      },
      async (_request, reply) => {
        reply.type('text/plain; version=0.0.4; charset=utf-8');
        return metrics.render();
      },
    );
  };
}
