import { z } from 'zod';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  classCode,
  classLookup,
  groupSession,
  joinRequest,
  joinResponse,
  normalizeClassCode,
} from '@gartway-quest/shared/groups';
import type { Database } from '../db/client.ts';
import { bearerToken } from '../services/group-access.ts';
import { groupSessionFor, joinGroup, lookupClass } from '../services/groups.ts';
import type { LiveChanges } from '../services/live.ts';
import { errorResponse } from './errors.ts';
import { perGroup } from './limits.ts';

const codeParam = z
  .string()
  .transform(normalizeClassCode)
  .pipe(classCode)
  .describe('Klassencode, Groß- und Kleinschreibung egal');

const NOT_FOUND = {
  error: 'class_not_found',
  message:
    'Zu diesem Klassencode gibt es keine offene Lerngruppe. Prüft den Code mit eurer Lehrkraft.',
};

/** Klassenweg der Gruppengeräte: Code prüfen, Gruppe wählen, beitreten. */
export function groupRoutes(db: Database, live: LiveChanges): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/classes/:code',
      {
        schema: {
          summary: 'Lerngruppe zum Klassencode',
          description:
            'Nennt die Bezeichnung der Lerngruppe und die vorab angelegten Gruppen mit der Angabe, ob sie schon auf einem Gerät angemeldet sind.',
          tags: ['Gruppen'],
          params: z.object({ code: codeParam }),
          response: { 200: classLookup, 400: errorResponse, 404: errorResponse },
        },
        config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      },
      async (request, reply) => {
        const found = await lookupClass(db, request.params.code);
        if (!found) return reply.code(404).send(NOT_FOUND);
        return found;
      },
    );

    app.post(
      '/classes/:code/groups/:groupId/join',
      {
        schema: {
          summary: 'Mit einem Gerät einer Gruppe beitreten',
          description:
            'Meldet ein Gerät für eine vorab angelegte Gruppe an und gibt einmalig ein Zugangs-Token aus. Je Gruppe gelingt das nur einmal. Gespeichert wird nur der Hash des Tokens.',
          tags: ['Gruppen'],
          params: z.object({ code: codeParam, groupId: z.uuid() }),
          body: joinRequest,
          response: {
            200: joinResponse,
            400: errorResponse,
            404: errorResponse,
            409: errorResponse,
          },
        },
        config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      },
      async (request, reply) => {
        const outcome = await joinGroup(
          db,
          request.params.code,
          request.params.groupId,
          request.body.figure,
        );
        if (outcome.status === 'not_found') return reply.code(404).send(NOT_FOUND);
        if (outcome.status === 'taken') {
          return reply.code(409).send({
            error: 'group_taken',
            message:
              'Diese Gruppe ist schon auf einem anderen Gerät angemeldet. Eure Lehrkraft kann sie für ein neues Gerät freigeben.',
          });
        }
        live.publish(outcome.classSessionId);
        return { token: outcome.token, session: outcome.session };
      },
    );

    app.get(
      '/groups/:id/session',
      {
        schema: {
          summary: 'Stand der Lerngruppe für ein Gruppengerät',
          description:
            'Liefert Freigaben, Kernzielgruppe und Einwilligung, damit das Gerät vor jedem Ereignis prüfen kann, ob es entstehen darf.',
          tags: ['Gruppen'],
          security: [{ groupToken: [] }],
          params: z.object({ id: z.uuid() }),
          response: { 200: groupSession, 401: errorResponse, 410: errorResponse },
        },
        config: perGroup(60),
      },
      async (request, reply) => {
        const token = bearerToken(request.headers.authorization);
        const outcome = token ? await groupSessionFor(db, request.params.id, token) : null;
        if (!outcome || outcome.status === 'unauthorized') {
          return reply.code(401).send({
            error: 'unauthorized',
            message: 'Das Zugangs-Token passt nicht zu dieser Gruppe.',
          });
        }
        if (outcome.status === 'gone') {
          return reply.code(410).send({
            error: 'group_access_gone',
            message: 'Dieser Gruppenzugang ist abgelaufen oder gelöscht.',
          });
        }
        return outcome.session;
      },
    );
  };
}
