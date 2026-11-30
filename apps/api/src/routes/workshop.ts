import { z } from 'zod';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  WORKSHOP_TAGS,
  workshopFeedbackResult,
  workshopFeedbackSubmission,
} from '@gartway-quest/shared/workshop';
import type { ContentCatalog } from '../content/catalog.ts';
import type { Database } from '../db/client.ts';
import { bearerToken } from '../services/group-access.ts';
import { submitFeedback } from '../services/workshop.ts';
import { errorResponse } from './errors.ts';
import { perGroup } from './limits.ts';

const UNAUTHORIZED = {
  error: 'unauthorized',
  message: 'Das Zugangs-Token passt nicht zu dieser Gruppe.',
};

/** Rückmeldungen der Gruppengeräte im Werkstatt-Modus */
export function workshopRoutes(db: Database, catalog: ContentCatalog): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(
      '/groups/:id/workshop-feedback',
      {
        schema: {
          summary: 'Rückmeldung im Werkstatt-Modus',
          description: `Nimmt die freiwillige, gemeinsame Rückmeldung einer Gruppe zu einem Minigame an: Spaß, Schwierigkeit und Verständlichkeit von 1 bis 3, dazu Stichworte aus einer festen Liste (${WORKSHOP_TAGS.join(', ')}). Kein Freitext. Das Token belegt nur, dass ein angemeldetes Gerät sendet. Gespeichert wird die Rückmeldung ohne Gruppe, Rolle, Sitzung und Uhrzeit. Nur bei eingeschaltetem Werkstatt-Modus.`,
          tags: ['Gruppen'],
          security: [{ groupToken: [] }],
          params: z.object({ id: z.uuid().describe('Kennung der Gruppe, wird nicht gespeichert') }),
          body: workshopFeedbackSubmission,
          response: {
            200: workshopFeedbackResult,
            201: workshopFeedbackResult,
            400: errorResponse,
            401: errorResponse,
            403: errorResponse,
            410: errorResponse,
            422: errorResponse,
          },
        },
        config: perGroup(60),
      },
      async (request, reply) => {
        const token = bearerToken(request.headers.authorization);
        if (!token) return reply.code(401).send(UNAUTHORIZED);
        const outcome = await submitFeedback(db, catalog, request.params.id, token, request.body);
        switch (outcome.status) {
          case 'created':
            return reply.code(201).send({ outcome: 'created' });
          case 'known':
            return reply.code(200).send({ outcome: 'known' });
          case 'unauthorized':
            return reply.code(401).send(UNAUTHORIZED);
          case 'gone':
            return reply.code(410).send({
              error: 'group_access_gone',
              message: 'Dieser Gruppenzugang ist abgelaufen oder gelöscht.',
            });
          case 'workshop_off':
            return reply.code(403).send({
              error: 'workshop_off',
              message: 'Für diese Lerngruppe ist der Werkstatt-Modus aus.',
            });
          case 'not_released':
            return reply.code(403).send({
              error: 'quest_not_released',
              message: 'Dieser Ort ist für eure Lerngruppe nicht freigegeben.',
            });
          case 'unknown_task':
            return reply.code(422).send({
              error: 'unknown_task',
              message: 'Diese Aufgabe kennt der Server nicht.',
            });
        }
      },
    );
  };
}
