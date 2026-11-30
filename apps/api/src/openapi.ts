import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { buildApp } from './app.ts';
import { createDatabase } from './db/client.ts';

/** Erzeugt das OpenAPI-Dokument aus den Schemata der Routen, ohne Datenbankverbindung. */
export async function createOpenApiDocument() {
  const database = createDatabase('postgres://openapi@127.0.0.1:1/openapi');
  const app = await buildApp({ db: database.db });
  await app.ready();
  const document = app.swagger();
  await app.close();
  await database.close();
  return document;
}

export async function writeOpenApiDocument(target: string) {
  const document = await createOpenApiDocument();
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`);
}
