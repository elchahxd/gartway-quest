import { describe, expect, it } from 'vitest';
import { createOpenApiDocument } from '../src/openapi.ts';

describe('OpenAPI', () => {
  it('beschreibt den Abgleich der Ereignisse mit strengem Schema', async () => {
    const document = (await createOpenApiDocument()) as {
      openapi: string;
      paths: Record<string, Record<string, { requestBody?: unknown }>>;
    };
    expect(document.openapi).toBe('3.1.0');
    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining([
        '/api/v1/groups/{id}/events',
        '/api/v1/groups/{id}/contributions',
        '/health/live',
        '/health/ready',
        '/metrics',
      ]),
    );
    const body = JSON.stringify(document.paths['/api/v1/groups/{id}/events']!.post!.requestBody);
    expect(body).toContain('"additionalProperties":false');
    for (const type of ['E1', 'E5', 'E8', 'E10']) expect(body).toContain(`"enum":["${type}"]`);
  });

  it('beschreibt Bildbeiträge nur als Items, Reglerwerte und Versionen', async () => {
    const document = (await createOpenApiDocument()) as {
      paths: Record<string, Record<string, { requestBody?: unknown }>>;
    };
    const body = JSON.stringify(
      document.paths['/api/v1/groups/{id}/contributions']!.post!.requestBody,
    );
    for (const field of ['itemIds', 'arrangement', 'mood', 'seed', 'renderer']) {
      expect(body).toContain(`"${field}"`);
    }
    expect(body).toContain('"additionalProperties":false');
    expect(body).not.toMatch(/"format":"binary"|multipart/);
  });
});
