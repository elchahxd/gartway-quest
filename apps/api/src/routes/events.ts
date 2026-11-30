import { z } from 'zod';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { eventBatch, eventBatchResult } from '@gartway-quest/shared/events';
import type { Database } from '../db/client.ts';
import type { Metrics } from '../metrics.ts';
import { ingestEvents } from '../services/events.ts';
import { bearerToken } from '../services/group-access.ts';
import type { LiveChanges } from '../services/live.ts';
import { errorResponse } from './errors.ts';
import { perGroup } from './limits.ts';

export function eventRoutes(
  db: Database,
  metrics: Metrics,
  live: LiveChanges,
): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(
      '/groups/:id/events',
      {
        schema: {
          summary: 'Ereignisse einer Gruppe abgleichen',
          description:
            'Nimmt einen Stapel der Ereignisse E1 bis E10 an. Jedes Ereignis entsteht genau einmal, gleich wie oft der Stapel gesendet wird. Ereignisse außerhalb der Kernzielgruppe, ohne bestätigte Einwilligung oder ohne Freigabe des Ortes werden verworfen. Ein unbekanntes Feld macht den ganzen Stapel ungültig.',
          tags: ['Gruppen'],
          security: [{ groupToken: [] }],
          params: z.object({ id: z.uuid().describe('Kennung der Gruppe') }),
          body: eventBatch,
          response: {
            200: eventBatchResult.describe(
              'Angenommene, bereits bekannte und verworfene Kennungen',
            ),
            400: errorResponse,
            401: errorResponse,
            410: errorResponse,
          },
        },
        config: perGroup(120),
      },
      async (request, reply) => {
        const token = bearerToken(request.headers.authorization);
        if (!token) {
          return reply.code(401).send({
            error: 'unauthorized',
            message: 'Für den Abgleich fehlt das Zugangs-Token der Gruppe.',
          });
        }
        const outcome = await ingestEvents(db, request.params.id, token, request.body.events);
        if (outcome.status === 'unauthorized') {
          return reply.code(401).send({
            error: 'unauthorized',
            message: 'Das Zugangs-Token passt nicht zu dieser Gruppe.',
          });
        }
        if (outcome.status === 'gone') {
          return reply.code(410).send({
            error: 'group_access_gone',
            message:
              'Dieser Gruppenzugang ist abgelaufen oder gelöscht. Es wird nichts mehr angelegt.',
          });
        }
        const { accepted, duplicates, discarded } = outcome.result;
        metrics.groupEvents.inc({ result: 'accepted' }, accepted.length);
        metrics.groupEvents.inc({ result: 'duplicate' }, duplicates.length);
        metrics.groupEvents.inc({ result: 'discarded' }, discarded.length);
        if (accepted.length > 0) live.publish(outcome.classSessionId);
        return outcome.result;
      },
    );
  };
}
