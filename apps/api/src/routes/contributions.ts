import { z } from 'zod';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  MAX_CONTRIBUTIONS_PER_GROUP,
  contributionSubmission,
  groupContribution,
  submissionResult,
} from '@gartway-quest/shared/collage';
import type { Database } from '../db/client.ts';
import { bearerToken } from '../services/group-access.ts';
import { contributionsOfGroup, submitContribution } from '../services/contributions.ts';
import type { LiveChanges } from '../services/live.ts';
import { errorResponse } from './errors.ts';
import { perGroup } from './limits.ts';

const UNAUTHORIZED = {
  error: 'unauthorized',
  message: 'Das Zugangs-Token passt nicht zu dieser Gruppe.',
};
const GONE = {
  error: 'group_access_gone',
  message: 'Dieser Gruppenzugang ist abgelaufen oder gelöscht.',
};

/**
 * Bildbeiträge der Gruppengeräte. Gespeichert werden nur Parameter, kein Bild.
 * Ein neuer Beitrag wird geöffneten Lehrkraftansichten über den Live-Kanal gemeldet.
 */
export function contributionRoutes(db: Database, live: LiveChanges): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(
      '/groups/:id/contributions',
      {
        schema: {
          summary: 'Bildbeitrag einreichen',
          description: `Speichert die Item-Collage einer Gruppe als sortierte Items, Reglerwerte und Versionen. Es gibt keinen Upload. Die Kennung erzeugt das Gerät, ein zweites Senden ändert nichts. Je Gruppe höchstens ${MAX_CONTRIBUTIONS_PER_GROUP} Beiträge. Sichtbar wird ein Beitrag erst nach der Freigabe durch die Lehrkraft.`,
          tags: ['Gruppen'],
          security: [{ groupToken: [] }],
          params: z.object({ id: z.uuid().describe('Kennung der Gruppe') }),
          body: contributionSubmission,
          response: {
            200: submissionResult,
            400: errorResponse,
            401: errorResponse,
            403: errorResponse,
            409: errorResponse,
            410: errorResponse,
            422: errorResponse,
          },
        },
        config: perGroup(20),
      },
      async (request, reply) => {
        const token = bearerToken(request.headers.authorization);
        if (!token) return reply.code(401).send(UNAUTHORIZED);
        const { id, input } = request.body;
        const outcome = await submitContribution(db, request.params.id, token, id, input);
        switch (outcome.status) {
          case 'created':
            live.publish(outcome.classSessionId);
            return { id: outcome.id, outcome: outcome.status };
          case 'known':
            return { id: outcome.id, outcome: outcome.status };
          case 'unauthorized':
            return reply.code(401).send(UNAUTHORIZED);
          case 'gone':
            return reply.code(410).send(GONE);
          case 'not_released':
            return reply.code(403).send({
              error: 'quest_not_released',
              message: 'Diese Quest ist für eure Lerngruppe nicht freigegeben.',
            });
          case 'unknown_items':
            return reply.code(422).send({
              error: 'unknown_items',
              message:
                'Der Beitrag nennt Items oder Versionen, die der Server nicht kennt. Ladet die App neu und versucht es noch einmal.',
            });
          case 'limit':
            return reply.code(409).send({
              error: 'contribution_limit',
              message: `Eure Gruppe hat schon ${MAX_CONTRIBUTIONS_PER_GROUP} Bilder eingereicht. Mehr gehen nicht.`,
            });
          case 'conflict':
            return reply.code(409).send({
              error: 'contribution_conflict',
              message: 'Diese Kennung ist schon vergeben.',
            });
        }
      },
    );

    app.get(
      '/groups/:id/contributions',
      {
        schema: {
          summary: 'Eigene Bildbeiträge einer Gruppe',
          description:
            'Nennt die eingereichten Beiträge der Gruppe mit ihrem Stand: wartet, freigegeben, nicht freigegeben oder widerrufen.',
          tags: ['Gruppen'],
          security: [{ groupToken: [] }],
          params: z.object({ id: z.uuid().describe('Kennung der Gruppe') }),
          response: {
            200: z.strictObject({ contributions: z.array(groupContribution) }),
            401: errorResponse,
            410: errorResponse,
          },
        },
        config: perGroup(60),
      },
      async (request, reply) => {
        const token = bearerToken(request.headers.authorization);
        if (!token) return reply.code(401).send(UNAUTHORIZED);
        const outcome = await contributionsOfGroup(db, request.params.id, token);
        if (outcome.status === 'unauthorized') return reply.code(401).send(UNAUTHORIZED);
        if (outcome.status === 'gone') return reply.code(410).send(GONE);
        return { contributions: outcome.contributions };
      },
    );
  };
}
