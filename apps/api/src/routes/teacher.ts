import { z } from 'zod';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import {
  WORKSHOP_DECISIONS,
  changeReport,
  reportCsv,
  reportMarkdown,
  workshopDecision,
  workshopOverview,
} from '@gartway-quest/shared/workshop';
import {
  classSettings,
  decisionRequest,
  decisionResult,
  groupNameRequest,
  workspaceOverview,
  type TeacherSessionView,
} from '@gartway-quest/shared/teacher';
import { COMPETENCE_LEVELS } from '@gartway-quest/shared/content';
import {
  assessmentRequest,
  classOverview,
  groupObservations,
} from '@gartway-quest/shared/dashboard';
import type { ContentCatalog } from '../content/catalog.ts';
import {
  classInWorkspace,
  classOverview as buildOverview,
  groupInWorkspace,
  groupObservations as buildObservations,
  setAssessment,
} from '../services/dashboard.ts';
import type { LiveChanges } from '../services/live.ts';
import type { Database } from '../db/client.ts';
import {
  IdentityRejectedError,
  IdentityUnavailableError,
  type IdentityProvider,
} from '../identity/provider.ts';
import {
  activeVisitorCopies,
  addGroup,
  classesOf,
  createClass,
  createVisitorCopy,
  decideContributions,
  deleteWorkspace,
  releaseGroupDevice,
  completeClass,
  removeGroup,
  renameGroup,
  sampleWorkspace,
  updateClass,
  type GroupOutcome,
} from '../services/teacher-area.ts';
import {
  CSRF_HEADER,
  SESSION_COOKIE,
  createTeacherSession,
  csrfMatches,
  csrfTokenOf,
  endTeacherSession,
  findTeacherSession,
  type ActiveSession,
} from '../services/teacher-session.ts';
import { saveDecision, workshopOverviewOf } from '../services/workshop.ts';
import { errorResponse } from './errors.ts';

export interface TeacherRouteOptions {
  live: LiveChanges;
  identity: IdentityProvider;
  catalog: ContentCatalog;
  demoLogin: boolean;
  visitorCopiesPerHour: number;
  visitorCopiesMax: number;
  schoolYearEnd: string;
}

const ERRORS = {
  signedOut: {
    error: 'signed_out',
    message:
      'Dafür braucht es eine Anmeldung. Mit „Selbst ausprobieren“ entsteht eine eigene Kopie.',
  },
  csrf: {
    error: 'csrf',
    message: 'Die Anfrage kam ohne gültiges Sicherheitsmerkmal. Bitte die Seite neu laden.',
  },
  readOnly: {
    error: 'read_only',
    message:
      'Die Beispielklasse ist schreibgeschützt. Änderungen gehen nur in einer eigenen Kopie.',
  },
  notFound: { error: 'not_found', message: 'Das gibt es in eurem Bereich nicht.' },
  demoLoginOff: {
    error: 'demo_login_off',
    message:
      'Die Demo-Anmeldung ist auf diesem Server ausgeschaltet. Lehrkräfte melden sich dort über einen Identitätsanbieter an, angeschlossen über OIDC oder SAML.',
  },
  sampleMissing: {
    error: 'sample_missing',
    message: 'Die Beispielklasse ist auf diesem Server nicht eingerichtet.',
  },
  identity: {
    error: 'identity_unavailable',
    message:
      'Die Anmeldung ist gerade nicht erreichbar. Gruppen spielen weiter, ihre Beobachtungen gleichen später ab.',
  },
  rejected: {
    error: 'identity_rejected',
    message: 'Diese Anmeldung hat keine Rolle im Lehrkräftebereich.',
  },
  copiesExhausted: {
    error: 'copies_exhausted',
    message: 'Gerade sind sehr viele Kopien in Gebrauch. Bitte später noch einmal versuchen.',
  },
  freeName: {
    error: 'free_name_unconfirmed',
    message:
      'Dieser Name steht nicht in der Vorschlagsliste. Bitte bestätigt, dass er keinen Namen eines Kindes enthält.',
  },
  duplicate: { error: 'duplicate_name', message: 'Diesen Namen hat schon eine Gruppe der Klasse.' },
  completed: {
    error: 'quest_completed',
    message:
      'Die Quest dieser Lerngruppe ist abgeschlossen. Ändern lässt sich nichts mehr, löschen und widerrufen schon.',
  },
  unknownPlaces: {
    error: 'unknown_places',
    message: 'Mindestens ein Ort gehört nicht zu dieser Quest.',
  },
};

const idParam = z.object({ id: z.uuid() });
const mutationLimit = { rateLimit: { max: 60, timeWindow: '1 minute' } };

/** Lehrkräftebereich: öffentliche Beispielklasse, Besucherkopien, F1, F2 und Freigabe. */
export function teacherRoutes(db: Database, options: TeacherRouteOptions): FastifyPluginAsyncZod {
  // Secure, sobald die Anfrage über HTTPS kam. Hinter Caddy steht das in
  // X-Forwarded-Proto, dem die API nur von Caddy glaubt (trustProxy in app.ts).
  // Über reines HTTP auf localhost bleibt das Cookie ohne Secure, sonst speichert
  // Safari es dort nicht.
  const cookieOptions = (request: FastifyRequest) => ({
    httpOnly: true,
    secure: request.protocol === 'https',
    sameSite: 'lax' as const,
    path: '/api',
  });

  async function currentSession(request: FastifyRequest) {
    return findTeacherSession(db, request.cookies[SESSION_COOKIE]);
  }

  /** Prüft Anmeldung, CSRF-Merkmal und Schreibrecht. Antwortet selbst, wenn etwas fehlt. */
  async function writableSession(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<ActiveSession | null> {
    const session = await currentSession(request);
    if (!session) {
      await reply.code(401).send(ERRORS.signedOut);
      return null;
    }
    if (!csrfMatches(session, request.headers[CSRF_HEADER])) {
      await reply.code(403).send(ERRORS.csrf);
      return null;
    }
    if (session.workspace.readOnly) {
      await reply.code(403).send(ERRORS.readOnly);
      return null;
    }
    return session;
  }

  /** Bereich zum Lesen: der eigene oder ohne Anmeldung die Beispielklasse */
  async function readableSpace(request: FastifyRequest) {
    const session = await currentSession(request);
    return session?.workspace ?? (await sampleWorkspace(db)) ?? null;
  }

  async function overview(session: ActiveSession | null, token?: string) {
    const space = session?.workspace ?? (await sampleWorkspace(db));
    if (!space) return null;
    const view: TeacherSessionView = {
      signedIn: Boolean(session),
      role: session ? 'teacher' : 'viewer',
      workspace: {
        id: space.id,
        kind: space.kind,
        readOnly: session ? space.readOnly : true,
        expiresAt: space.expiresAt?.toISOString() ?? null,
        galleryKey: space.galleryKey,
      },
      provider: options.identity.info,
      csrfToken: session && token ? csrfTokenOf(token) : null,
    };
    return { session: view, classes: await classesOf(db, space, options.schoolYearEnd) };
  }

  function groupReply(reply: FastifyReply, outcome: GroupOutcome, created: boolean) {
    switch (outcome.status) {
      case 'ok':
        return reply.code(created ? 201 : 200).send({ id: outcome.id });
      case 'not_found':
        return reply.code(404).send(ERRORS.notFound);
      case 'free_name_unconfirmed':
        return reply.code(422).send(ERRORS.freeName);
      case 'duplicate':
        return reply.code(409).send(ERRORS.duplicate);
      case 'completed':
        return reply.code(409).send(ERRORS.completed);
    }
  }

  const groupResponses = {
    200: z.strictObject({ id: z.uuid() }),
    201: z.strictObject({ id: z.uuid() }),
    400: errorResponse,
    401: errorResponse,
    403: errorResponse,
    404: errorResponse,
    409: errorResponse,
    422: errorResponse,
  };

  return async (app) => {
    app.get(
      '/teacher/workspace',
      {
        schema: {
          summary: 'Lerngruppen des eigenen Bereichs',
          description:
            'Ohne Anmeldung die schreibgeschützte Beispielklasse mit erfundenen Daten, mit Anmeldung der eigene Bereich. Enthält Gruppen, Freigaben und Bildbeiträge.',
          tags: ['Lehrkräfte'],
          response: { 200: workspaceOverview, 404: errorResponse },
        },
        config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
      },
      async (request, reply) => {
        const session = await currentSession(request);
        const result = await overview(session, request.cookies[SESSION_COOKIE]);
        if (!result) return reply.code(404).send(ERRORS.sampleMissing);
        reply.header('cache-control', 'no-store');
        return result;
      },
    );

    app.get(
      '/teacher/classes/:id/overview',
      {
        schema: {
          summary: 'Laufende Übersicht einer Lerngruppe (F3)',
          description:
            'Station und Stand je Gruppe aus den Ereignissen, ohne Niveaustufen und ohne Standort.',
          tags: ['Lehrkräfte'],
          params: idParam,
          response: { 200: classOverview, 404: errorResponse },
        },
        config: { rateLimit: { max: 240, timeWindow: '1 minute' } },
      },
      async (request, reply) => {
        const space = await readableSpace(request);
        const entry = space ? await classInWorkspace(db, space.id, request.params.id) : undefined;
        if (!entry) return reply.code(404).send(ERRORS.notFound);
        reply.header('cache-control', 'no-store');
        return buildOverview(db, options.catalog, entry);
      },
    );

    app.get(
      '/teacher/classes/:id/stream',
      {
        schema: {
          summary: 'Änderungen einer Lerngruppe als Server-Sent Events',
          description:
            'Meldet mit dem Ereignis `changed`, dass sich etwas geändert hat, ohne Inhalt. Die Übersicht lädt danach den Gesamtstand neu.',
          tags: ['Lehrkräfte'],
          params: idParam,
          produces: ['text/event-stream'],
        },
        config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
      },
      async (request, reply) => {
        const space = await readableSpace(request);
        const entry = space ? await classInWorkspace(db, space.id, request.params.id) : undefined;
        if (!entry) return reply.code(404).send(ERRORS.notFound);
        reply.hijack();
        const stream = reply.raw;
        stream.writeHead(200, {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-store',
          connection: 'keep-alive',
          'x-accel-buffering': 'no',
        });
        stream.write('retry: 3000\n\nevent: ready\ndata: {}\n\n');
        const unsubscribe = options.live.subscribe(entry.id, () => {
          stream.write('event: changed\ndata: {}\n\n');
        });
        const heartbeat = setInterval(() => stream.write(': ping\n\n'), 20_000);
        request.raw.on('close', () => {
          clearInterval(heartbeat);
          unsubscribe();
        });
      },
    );

    app.get(
      '/teacher/groups/:id/observations',
      {
        schema: {
          summary: 'Gruppenansicht (F4) und Kompetenzraster (F5)',
          description:
            'Beobachtbare Sätze je Indikator mit den Ereignisarten, aus denen sie stammen, dazu Lernziel, Beobachtung und Einordnung der Lehrkraft je Aufgabe. Keine Noten, keine Punkte, keine Rangfolge.',
          tags: ['Lehrkräfte'],
          params: idParam,
          response: { 200: groupObservations, 404: errorResponse },
        },
        config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
      },
      async (request, reply) => {
        const space = await readableSpace(request);
        const found = space ? await groupInWorkspace(db, space.id, request.params.id) : undefined;
        if (!found) return reply.code(404).send(ERRORS.notFound);
        reply.header('cache-control', 'no-store');
        return buildObservations(db, options.catalog, found);
      },
    );

    app.put(
      '/teacher/groups/:id/assessments',
      {
        schema: {
          summary: 'Einordnung der Lehrkraft im Kompetenzraster',
          description: `Setzt die Stufe für eine Aufgabe (${COMPETENCE_LEVELS.join(', ')}) oder entfernt sie mit \`null\`. Die Stufe wählt allein die Lehrkraft.`,
          tags: ['Lehrkräfte'],
          params: idParam,
          body: assessmentRequest,
          response: { 204: z.null(), 401: errorResponse, 403: errorResponse, 404: errorResponse },
        },
        config: mutationLimit,
      },
      async (request, reply) => {
        const session = await writableSession(request, reply);
        if (!session) return reply;
        const found = await groupInWorkspace(db, session.workspace.id, request.params.id);
        if (!found) return reply.code(404).send(ERRORS.notFound);
        await setAssessment(
          db,
          found.group.id,
          session.teacherId,
          request.body.taskId,
          request.body.level,
        );
        return reply.code(204).send(null);
      },
    );

    app.get(
      '/teacher/workshop',
      {
        schema: {
          summary: 'Werkstatt-Auswertung je Aufgabe und Format',
          description:
            'Zählt die Rückmeldungen aus dem Werkstatt-Modus je Aufgabe und Inhaltsstand und nennt die gemeinsamen Entscheidungen. Ohne Anmeldung die Beispielklasse.',
          tags: ['Lehrkräfte'],
          response: { 200: workshopOverview, 404: errorResponse },
        },
      },
      async (request, reply) => {
        const space = await readableSpace(request);
        if (!space) return reply.code(404).send(ERRORS.sampleMissing);
        return workshopOverviewOf(db, options.catalog, space.id);
      },
    );

    app.put(
      '/teacher/workshop/decisions',
      {
        schema: {
          summary: 'Entscheidung zu einer Aufgabe im Workshop',
          description: `Hält fest, was mit einer Aufgabe geschieht (${WORKSHOP_DECISIONS.join(', ')}), was geändert wird und in welchem Inhaltsstand die Änderung steckt.`,
          tags: ['Lehrkräfte'],
          body: workshopDecision,
          response: { 204: z.null(), 401: errorResponse, 403: errorResponse, 422: errorResponse },
        },
        config: mutationLimit,
      },
      async (request, reply) => {
        const session = await writableSession(request, reply);
        if (!session) return reply;
        const saved = await saveDecision(db, options.catalog, session.workspace.id, request.body);
        if (!saved) {
          return reply
            .code(422)
            .send({ error: 'unknown_task', message: 'Diese Aufgabe gehört nicht zur Quest.' });
        }
        return reply.code(204).send(null);
      },
    );

    app.get(
      '/teacher/workshop/report.:extension',
      {
        schema: {
          summary: 'Änderungsbericht der Werkstatt als Markdown oder CSV',
          description:
            'Je Aufgabe Spielversion, Befund, Entscheidung, Änderung, geänderter Stand und Ergebnis des Nachtests. CSV nach RFC 4180 mit Komma und UTF-8.',
          tags: ['Lehrkräfte'],
          params: z.object({ extension: z.enum(['md', 'csv']) }),
          produces: ['text/markdown', 'text/csv'],
        },
      },
      async (request, reply) => {
        const space = await readableSpace(request);
        if (!space) return reply.code(404).send(ERRORS.sampleMissing);
        const view = await workshopOverviewOf(db, options.catalog, space.id);
        const rows = changeReport(view.tasks, view.decisions);
        const createdOn = new Date().toLocaleDateString('de-DE', {
          timeZone: 'Europe/Berlin',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });
        const markdown = request.params.extension === 'md';
        const body = markdown
          ? reportMarkdown(rows, {
              questTitle: options.catalog.all()[0]?.title.standard ?? '',
              createdOn,
            })
          : reportCsv(rows);
        return reply
          .header(
            'content-type',
            markdown ? 'text/markdown; charset=utf-8' : 'text/csv; charset=utf-8',
          )
          .header(
            'content-disposition',
            `attachment; filename="aenderungsbericht.${request.params.extension}"`,
          )
          .header('cache-control', 'no-store')
          .send(body);
      },
    );

    app.post(
      '/teacher/sign-in',
      {
        schema: {
          summary: 'Anmelden und eigene Kopie anlegen',
          description:
            'Meldet über den eingerichteten Identitätsanbieter an. In der Demo entsteht eine isolierte Kopie der Beispielklasse, die nach 24 Stunden abläuft. Gespeichert wird nur ein Pseudonym.',
          tags: ['Lehrkräfte'],
          response: {
            200: workspaceOverview,
            403: errorResponse,
            429: errorResponse,
            503: errorResponse,
          },
        },
        config: {
          rateLimit: { max: options.visitorCopiesPerHour, timeWindow: '1 hour' },
        },
      },
      async (request, reply) => {
        // Die Demo-Anmeldung prüft niemanden. Sie gilt nur, wo die Demo eingeschaltet ist,
        // auch wenn die Beispielklasse in der Datenbank steht.
        if (options.identity.info.verification === 'demo' && !options.demoLogin) {
          return reply.code(403).send(ERRORS.demoLoginOff);
        }
        if ((await activeVisitorCopies(db)) >= options.visitorCopiesMax) {
          return reply.code(503).send(ERRORS.copiesExhausted);
        }
        let identity;
        try {
          identity = await options.identity.signIn({});
        } catch (error) {
          if (error instanceof IdentityRejectedError) return reply.code(403).send(ERRORS.rejected);
          if (error instanceof IdentityUnavailableError) {
            return reply.code(503).send(ERRORS.identity);
          }
          throw error;
        }
        if (!identity.roles.includes('teacher')) return reply.code(403).send(ERRORS.rejected);
        const previous = await currentSession(request);
        if (previous?.workspace.kind === 'visitor') {
          await deleteWorkspace(db, previous.workspace.id, 'teacher_request');
        }
        const copy = await createVisitorCopy(db, identity);
        if ('error' in copy) return reply.code(503).send(ERRORS.sampleMissing);
        const { token } = await createTeacherSession(
          db,
          copy.teacherId,
          copy.workspace.id,
          copy.workspace.expiresAt!,
        );
        reply.setCookie(SESSION_COOKIE, token, {
          ...cookieOptions(request),
          expires: copy.workspace.expiresAt!,
        });
        const session = await findTeacherSession(db, token);
        const result = await overview(session, token);
        if (!result) return reply.code(503).send(ERRORS.sampleMissing);
        reply.header('cache-control', 'no-store');
        return result;
      },
    );

    app.post(
      '/teacher/sign-out',
      {
        schema: {
          summary: 'Abmelden',
          description:
            'Beendet die Sitzung. Eine Besucherkopie wird dabei sofort mit allen Daten gelöscht.',
          tags: ['Lehrkräfte'],
          response: { 204: z.null(), 401: errorResponse, 403: errorResponse },
        },
        config: mutationLimit,
      },
      async (request, reply) => {
        const session = await currentSession(request);
        if (!session) return reply.code(401).send(ERRORS.signedOut);
        if (!csrfMatches(session, request.headers[CSRF_HEADER])) {
          return reply.code(403).send(ERRORS.csrf);
        }
        if (session.workspace.kind === 'visitor') {
          await deleteWorkspace(db, session.workspace.id, 'teacher_request');
        } else {
          await endTeacherSession(db, session.id);
        }
        reply.clearCookie(SESSION_COOKIE, cookieOptions(request));
        return reply.code(204).send(null);
      },
    );

    app.post(
      '/teacher/classes',
      {
        schema: {
          summary: 'Lerngruppe anlegen und Quest freigeben (F2)',
          description:
            'Legt eine Lerngruppe mit Zeitbudget, Klassenzimmer-Variante, Werkstatt-Modus, Kernzielgruppe und Bestätigung der Einwilligungen an und gibt die gewählten Orte frei. Daraus entsteht der Klassencode.',
          tags: ['Lehrkräfte'],
          body: classSettings,
          response: {
            201: z.strictObject({ id: z.uuid() }),
            400: errorResponse,
            401: errorResponse,
            403: errorResponse,
            422: errorResponse,
          },
        },
        config: mutationLimit,
      },
      async (request, reply) => {
        const session = await writableSession(request, reply);
        if (!session) return reply;
        if (!options.catalog.knowsPlaces(request.body.questId, request.body.placeIds)) {
          return reply.code(422).send(ERRORS.unknownPlaces);
        }
        const id = await createClass(db, session.workspace, session.teacherId, request.body);
        return reply.code(201).send({ id });
      },
    );

    app.put(
      '/teacher/classes/:id',
      {
        schema: {
          summary: 'Questfreigabe ändern (F2)',
          description: 'Ändert die Angaben der Freigabe. Abgewählte Orte werden widerrufen.',
          tags: ['Lehrkräfte'],
          params: idParam,
          body: classSettings,
          response: {
            204: z.null(),
            400: errorResponse,
            401: errorResponse,
            403: errorResponse,
            404: errorResponse,
            409: errorResponse,
            422: errorResponse,
          },
        },
        config: mutationLimit,
      },
      async (request, reply) => {
        const session = await writableSession(request, reply);
        if (!session) return reply;
        if (!options.catalog.knowsPlaces(request.body.questId, request.body.placeIds)) {
          return reply.code(422).send(ERRORS.unknownPlaces);
        }
        const updated = await updateClass(db, session.workspace, request.params.id, request.body);
        if (updated === 'not_found') return reply.code(404).send(ERRORS.notFound);
        if (updated === 'completed') return reply.code(409).send(ERRORS.completed);
        return reply.code(204).send(null);
      },
    );

    app.post(
      '/teacher/classes/:id/groups',
      {
        schema: {
          summary: 'Gruppe vorab anlegen (F1)',
          description:
            'Legt eine Gruppe mit einem Namen aus der Vorschlagsliste oder einem frei gewählten Namen an. Ein frei gewählter Name braucht `freeNameConfirmed: true`, sonst 422.',
          tags: ['Lehrkräfte'],
          params: idParam,
          body: groupNameRequest,
          response: groupResponses,
        },
        config: mutationLimit,
      },
      async (request, reply) => {
        const session = await writableSession(request, reply);
        if (!session) return reply;
        const outcome = await addGroup(db, session.workspace, request.params.id, request.body);
        return groupReply(reply, outcome, true);
      },
    );

    app.patch(
      '/teacher/groups/:id',
      {
        schema: {
          summary: 'Gruppe umbenennen (F1)',
          description: 'Wie beim Anlegen braucht ein frei gewählter Name die Bestätigung.',
          tags: ['Lehrkräfte'],
          params: idParam,
          body: groupNameRequest,
          response: groupResponses,
        },
        config: mutationLimit,
      },
      async (request, reply) => {
        const session = await writableSession(request, reply);
        if (!session) return reply;
        const outcome = await renameGroup(db, session.workspace, request.params.id, request.body);
        return groupReply(reply, outcome, false);
      },
    );

    app.delete(
      '/teacher/groups/:id',
      {
        schema: {
          summary: 'Gruppe löschen (F1, F8)',
          description:
            'Löscht die Gruppe mit allen Beobachtungen, Einordnungen und Bildbeiträgen sofort, vermerkt die Löschung und meldet die Änderung im Kanal der Lerngruppe.',
          tags: ['Lehrkräfte'],
          params: idParam,
          response: { 204: z.null(), 401: errorResponse, 403: errorResponse, 404: errorResponse },
        },
        config: mutationLimit,
      },
      async (request, reply) => {
        const session = await writableSession(request, reply);
        if (!session) return reply;
        const classSessionId = await removeGroup(db, session.workspace, request.params.id);
        if (!classSessionId) return reply.code(404).send(ERRORS.notFound);
        options.live.publish(classSessionId);
        return reply.code(204).send(null);
      },
    );

    app.post(
      '/teacher/groups/:id/device-release',
      {
        schema: {
          summary: 'Gruppe für ein neues Gerät freigeben',
          description: 'Das bisherige Gerät verliert den Zugang, die Gruppe kann neu beitreten.',
          tags: ['Lehrkräfte'],
          params: idParam,
          response: {
            204: z.null(),
            401: errorResponse,
            403: errorResponse,
            404: errorResponse,
            409: errorResponse,
          },
        },
        config: mutationLimit,
      },
      async (request, reply) => {
        const session = await writableSession(request, reply);
        if (!session) return reply;
        const outcome = await releaseGroupDevice(db, session.workspace, request.params.id);
        if (outcome === 'not_found') return reply.code(404).send(ERRORS.notFound);
        if (outcome === 'completed') return reply.code(409).send(ERRORS.completed);
        return reply.code(204).send(null);
      },
    );

    app.post(
      '/teacher/classes/:id/complete',
      {
        schema: {
          summary: 'Quest abschließen',
          description:
            'Beendet die Lerngruppe sofort. Gruppengeräte können nichts mehr senden und entfernen ihre Daten beim nächsten Kontakt. Beobachtungen, Gruppenbericht und Bildbeiträge bleiben bis zur Löschregel: zwölf Wochen nach dem Abschluss oder zum früheren Ende des Schuljahres. Wiederholte Aufrufe ändern nichts.',
          tags: ['Lehrkräfte'],
          params: idParam,
          response: { 204: z.null(), 401: errorResponse, 403: errorResponse, 404: errorResponse },
        },
        config: mutationLimit,
      },
      async (request, reply) => {
        const session = await writableSession(request, reply);
        if (!session) return reply;
        const classSessionId = await completeClass(db, session.workspace, request.params.id);
        if (!classSessionId) return reply.code(404).send(ERRORS.notFound);
        options.live.publish(classSessionId);
        return reply.code(204).send(null);
      },
    );

    app.post(
      '/teacher/contributions/decisions',
      {
        schema: {
          summary: 'Bildbeiträge freigeben, ablehnen oder widerrufen',
          description:
            'Wirkt einzeln oder gesammelt und nur auf Beiträge des eigenen Bereichs. Freigegebene Beiträge erscheinen auf der Galeriewand und über die Schnittstelle, widerrufene verschwinden dort.',
          tags: ['Lehrkräfte'],
          body: decisionRequest,
          response: {
            200: decisionResult,
            400: errorResponse,
            401: errorResponse,
            403: errorResponse,
          },
        },
        config: mutationLimit,
      },
      async (request, reply) => {
        const session = await writableSession(request, reply);
        if (!session) return reply;
        return decideContributions(
          db,
          session.workspace,
          session.teacherId,
          request.body.ids,
          request.body.decision,
        );
      },
    );
  };
}
