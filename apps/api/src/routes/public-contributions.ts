import { z } from 'zod';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { collageMetadata } from '@gartway-quest/shared/collage';
import { publicContributionList } from '@gartway-quest/shared/teacher';
import type { Database } from '../db/client.ts';
import { CollageImages, inputFingerprint } from '../services/collage-image.ts';
import { inputOf } from '../services/contributions.ts';
import {
  exportArchive,
  metadataOf,
  releasedContribution,
  releasedContributions,
} from '../services/public-contributions.ts';
import { errorResponse } from './errors.ts';

const NOT_FOUND = {
  error: 'not_found',
  message: 'Diesen Bildbeitrag gibt es nicht oder er ist nicht freigegeben.',
};

/**
 * Zwischenspeicher dürfen Bilder behalten, müssen aber vor jeder Nutzung
 * nachfragen. So verschwindet ein widerrufener Beitrag sofort überall.
 */
const REVALIDATE = 'no-cache';

const wallQuery = z.object({
  wand: z
    .string()
    .regex(/^[a-z0-9-]{3,64}$/)
    .optional()
    .describe('Schlüssel einer Galeriewand. Ohne ihn erscheinen Beispielklasse und Schulen.'),
});

const fileParam = z.object({
  file: z
    .string()
    .regex(/^[0-9a-f-]{36}\.(png|webp|json)$/)
    .describe('Kennung des Beitrags mit Endung .png, .webp oder .json'),
});

/** Offene Schnittstelle für freigegebene Bildbeiträge. */
export function publicContributionRoutes(db: Database): FastifyPluginAsyncZod {
  const images = new CollageImages();
  return async (app) => {
    app.get(
      '/contributions',
      {
        schema: {
          summary: 'Freigegebene Bildbeiträge',
          description:
            'Nennt alle freigegebenen Bildbeiträge mit Verweisen auf PNG, WebP und JSON. Widerrufene Beiträge erscheinen nicht. Keine Gruppenbezeichnungen.',
          tags: ['Bildbeiträge'],
          querystring: wallQuery,
          response: { 200: publicContributionList, 400: errorResponse },
        },
        config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
      },
      async (request, reply) => {
        const entries = await releasedContributions(db, request.query.wand);
        reply.header('cache-control', REVALIDATE);
        return {
          contributions: entries.map(({ row, releasedAt }) => ({
            id: row.id,
            questId: row.questId,
            createdAt: row.createdAt.toISOString(),
            releasedAt: releasedAt.toISOString(),
            items: row.itemIds,
            links: {
              png: `/api/v1/contributions/${row.id}.png`,
              webp: `/api/v1/contributions/${row.id}.webp`,
              json: `/api/v1/contributions/${row.id}.json`,
            },
          })),
        };
      },
    );

    app.get(
      '/contributions/export.zip',
      {
        schema: {
          summary: 'Alle freigegebenen Bildbeiträge als ZIP',
          description:
            'Bei jedem Abruf neu erzeugt: je Beitrag ein PNG mit 2.048 × 2.048 Pixeln und die JSON-Metadaten, dazu ein Lizenzhinweis. Widerrufene Beiträge fehlen.',
          tags: ['Bildbeiträge'],
          querystring: wallQuery,
          produces: ['application/zip'],
        },
        config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      },
      async (request, reply) => {
        const entries = await releasedContributions(db, request.query.wand);
        const archive = await exportArchive(entries, images);
        return reply
          .header('content-type', 'application/zip')
          .header('content-disposition', 'attachment; filename="bildbeitraege.zip"')
          .header('cache-control', 'no-store')
          .send(Buffer.from(archive));
      },
    );

    app.get(
      '/contributions/:file',
      {
        schema: {
          summary: 'Einzelner Bildbeitrag als PNG, WebP oder JSON',
          description:
            'PNG mit 2.048 × 2.048 Pixeln, WebP-Vorschau mit 512 × 512 Pixeln oder Metadaten. Ohne Freigabe oder nach Widerruf 404.',
          tags: ['Bildbeiträge'],
          params: fileParam,
          produces: ['image/png', 'image/webp', 'application/json'],
          response: { 200: z.any(), 304: z.null(), 400: errorResponse, 404: errorResponse },
        },
        config: { rateLimit: { max: 240, timeWindow: '1 minute' } },
      },
      async (request, reply) => {
        const [id, extension] = request.params.file.split('.') as [string, 'png' | 'webp' | 'json'];
        const entry = await releasedContribution(db, id);
        if (!entry) return reply.code(404).header('cache-control', 'no-store').send(NOT_FOUND);
        const input = inputOf(entry.row);
        const etag = `"${extension}-${inputFingerprint(input)}"`;
        reply.header('cache-control', REVALIDATE).header('etag', etag);
        if (request.headers['if-none-match'] === etag) return reply.code(304).send(null);
        if (extension === 'json') {
          return reply
            .type('application/json; charset=utf-8')
            .send(collageMetadata.parse(metadataOf(entry)));
        }
        const body = await images.get(input, extension);
        return reply.type(`image/${extension}`).send(body);
      },
    );
  };
}
