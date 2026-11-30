import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { v7 as uuidv7 } from 'uuid';
import { unzlibSync } from 'fflate';
import {
  MAX_CONTRIBUTIONS_PER_GROUP,
  RENDERER_VERSION,
  type CollageInput,
} from '@gartway-quest/shared/collage';
import { GRAPHICS_VERSION, ITEM_GRAPHICS } from '@gartway-quest/shared/graphics';
import { buildApp } from '../src/app.ts';
import { imageContribution, questRelease, releaseDecision } from '../src/db/schema.ts';
import {
  CollageImages,
  renderPixels,
  renderPng,
  renderWebp,
} from '../src/services/collage-image.ts';
import { QUEST, connect, resetDatabase, seedGroup } from './support/fixtures.ts';

const database = connect();
const app = await buildApp({ db: database.db });

afterAll(async () => {
  await app.close();
  await database.close();
});
beforeEach(() => resetDatabase(database.db));

const items = Object.keys(ITEM_GRAPHICS).sort().slice(0, 6);

function collage(overrides: Partial<CollageInput['params']> = {}): CollageInput {
  return {
    questId: QUEST,
    itemIds: items,
    params: { arrangement: 'circle', size: 3, mood: 'kobalt', seed: 2026, ...overrides },
    versions: { content: '1.0.0', graphics: GRAPHICS_VERSION, renderer: RENDERER_VERSION },
  };
}

function submit(groupId: string, token: string, payload: unknown) {
  return app.inject({
    method: 'POST',
    url: `/api/v1/groups/${groupId}/contributions`,
    headers: { authorization: `Bearer ${token}` },
    payload: payload as object,
  });
}

/** Breite und Höhe aus dem IHDR-Block eines PNG */
function pngSize(png: Buffer) {
  expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

/** Breite und Höhe einer verlustbehafteten WebP-Datei (VP8) */
function webpSize(webp: Buffer) {
  expect(webp.toString('ascii', 0, 4)).toBe('RIFF');
  expect(webp.toString('ascii', 8, 12)).toBe('WEBP');
  expect(webp.toString('ascii', 12, 16)).toBe('VP8 ');
  return { width: webp.readUInt16LE(26) & 0x3fff, height: webp.readUInt16LE(28) & 0x3fff };
}

/** Hängt alle IDAT-Blöcke aneinander und entpackt sie. */
function inflatedImageData(png: Buffer): Uint8Array {
  const parts: Buffer[] = [];
  let offset = 8;
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') parts.push(png.subarray(offset + 8, offset + 8 + length));
    offset += 12 + length;
  }
  return unzlibSync(Buffer.concat(parts));
}

const sha = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');

describe('Bilder aus dem kanonischen SVG', () => {
  it('erzeugt reproduzierbar dieselben Pixel im PNG mit 2.048 × 2.048', () => {
    const first = renderPng(collage());
    const second = renderPng(structuredClone(collage()));
    expect(pngSize(first)).toEqual({ width: 2048, height: 2048 });
    expect(sha(first)).toBe(sha(second));
    // Entpackte Bilddaten: 2.048 Zeilen mit Filterbyte und RGBA je Pixel
    expect(inflatedImageData(first).length).toBe(2048 * (1 + 2048 * 4));
    expect(sha(inflatedImageData(first))).toBe(sha(inflatedImageData(second)));
  });

  it('malt die Farben der Stimmung in die Pixel', () => {
    const pixels = renderPixels(collage(), 64);
    // Oben links liegt der Himmel der Stimmung Kobalt (#f8fafd).
    expect([...pixels.subarray(0, 4)]).toEqual([0xf8, 0xfa, 0xfd, 0xff]);
    const night = renderPixels(collage({ mood: 'erzgebirgsnacht', arrangement: 'mosaic' }), 64);
    expect([...night.subarray(0, 3)]).toEqual([0x14, 0x21, 0x3f]);
  });

  it('erzeugt die WebP-Vorschau mit 512 × 512, gleich bei jedem Aufruf', async () => {
    const first = await renderWebp(collage());
    const second = await renderWebp(collage());
    expect(webpSize(first)).toEqual({ width: 512, height: 512 });
    expect(sha(first)).toBe(sha(second));
    expect(first.length).toBeLessThan(200_000);
  });

  it('hält Bilder je Eingabe im Zwischenspeicher', async () => {
    const images = new CollageImages(2);
    const a = images.get(collage(), 'png');
    expect(images.get(collage(), 'png')).toBe(a);
    images.get(collage({ seed: 1 }), 'png');
    images.get(collage({ seed: 2 }), 'png');
    expect(images.get(collage(), 'png')).not.toBe(a);
    expect(sha(await a)).toBe(sha(await images.get(collage(), 'png')));
  });
});

describe('Bildbeitrag einreichen', () => {
  it('speichert nur Parameter und Versionen und legt keinen Beitrag doppelt an', async () => {
    const seeded = await seedGroup(database.db);
    const id = uuidv7();
    const first = await submit(seeded.group.id, seeded.token, { id, input: collage() });
    expect(first.statusCode).toBe(200);
    expect(first.json()).toEqual({ id, outcome: 'created' });
    const again = await submit(seeded.group.id, seeded.token, { id, input: collage() });
    expect(again.json()).toEqual({ id, outcome: 'known' });

    const stored = await database.db.select().from(imageContribution);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      id,
      groupId: seeded.group.id,
      questId: QUEST,
      itemIds: items,
      params: collage().params,
      contentVersion: '1.0.0',
      graphicsVersion: GRAPHICS_VERSION,
      rendererVersion: RENDERER_VERSION,
    });

    const listed = await app.inject({
      method: 'GET',
      url: `/api/v1/groups/${seeded.group.id}/contributions`,
      headers: { authorization: `Bearer ${seeded.token}` },
    });
    expect(listed.json()).toMatchObject({
      contributions: [{ id, state: 'pending', input: collage() }],
    });
  });

  it('nennt den Stand nach der jüngsten Entscheidung der Lehrkraft', async () => {
    const seeded = await seedGroup(database.db);
    const id = uuidv7();
    await submit(seeded.group.id, seeded.token, { id, input: collage() });
    await database.db.insert(releaseDecision).values([
      { contributionId: id, decision: 'released', decidedAt: new Date(Date.now() - 2000) },
      { contributionId: id, decision: 'revoked', decidedAt: new Date(Date.now() - 1000) },
    ]);
    const listed = await app.inject({
      method: 'GET',
      url: `/api/v1/groups/${seeded.group.id}/contributions`,
      headers: { authorization: `Bearer ${seeded.token}` },
    });
    expect(listed.json().contributions[0].state).toBe('revoked');
  });

  it('lehnt Freitext, unsortierte Items und unbekannte Felder ab', async () => {
    const seeded = await seedGroup(database.db);
    const unsorted = { ...collage(), itemIds: [...items].reverse() };
    const withName = { ...collage(), title: 'Unser Bild' };
    const withLabel = { ...collage(), params: { ...collage().params, label: 'Luchs' } };
    for (const input of [unsorted, withName, withLabel]) {
      const response = await submit(seeded.group.id, seeded.token, { id: uuidv7(), input });
      expect(response.statusCode).toBe(400);
    }
    expect(await database.db.select().from(imageContribution)).toHaveLength(0);
  });

  it('lehnt unbekannte Items und Versionen mit 422 ab', async () => {
    const seeded = await seedGroup(database.db);
    const unknownItem = { ...collage(), itemIds: ['zz-unbekannt'] };
    const unknownGraphics = {
      ...collage(),
      versions: { ...collage().versions, graphics: GRAPHICS_VERSION + 1 },
    };
    for (const input of [unknownItem, unknownGraphics]) {
      const response = await submit(seeded.group.id, seeded.token, { id: uuidv7(), input });
      expect(response.statusCode).toBe(422);
    }
  });

  it('braucht ein gültiges Token und eine Freigabe der Quest', async () => {
    const seeded = await seedGroup(database.db);
    const wrong = await submit(seeded.group.id, 'x'.repeat(43), { id: uuidv7(), input: collage() });
    expect(wrong.statusCode).toBe(401);
    await database.db
      .update(questRelease)
      .set({ revokedAt: new Date() })
      .where(eq(questRelease.classSessionId, seeded.classSession.id));
    const unreleased = await submit(seeded.group.id, seeded.token, {
      id: uuidv7(),
      input: collage(),
    });
    expect(unreleased.statusCode).toBe(403);

    const expired = await seedGroup(database.db, { accessExpiresAt: new Date(Date.now() - 1000) });
    const gone = await submit(expired.group.id, expired.token, { id: uuidv7(), input: collage() });
    expect(gone.statusCode).toBe(410);
  });

  it(`nimmt je Gruppe höchstens ${MAX_CONTRIBUTIONS_PER_GROUP} Beiträge an, auch gleichzeitig`, async () => {
    const seeded = await seedGroup(database.db);
    const responses = await Promise.all(
      Array.from({ length: MAX_CONTRIBUTIONS_PER_GROUP + 2 }, (_, seed) =>
        submit(seeded.group.id, seeded.token, { id: uuidv7(), input: collage({ seed }) }),
      ),
    );
    const codes = responses.map((response) => response.statusCode).sort();
    expect(codes.filter((code) => code === 200)).toHaveLength(MAX_CONTRIBUTIONS_PER_GROUP);
    expect(codes.filter((code) => code === 409)).toHaveLength(2);
    expect(await database.db.select().from(imageContribution)).toHaveLength(
      MAX_CONTRIBUTIONS_PER_GROUP,
    );
  });

  it('lässt eine fremde Gruppe keine bestehende Kennung übernehmen', async () => {
    const a = await seedGroup(database.db);
    const b = await seedGroup(database.db);
    const id = uuidv7();
    await submit(a.group.id, a.token, { id, input: collage() });
    const taken = await submit(b.group.id, b.token, { id, input: collage({ seed: 3 }) });
    expect(taken.statusCode).toBe(409);
    const [stored] = await database.db.select().from(imageContribution);
    expect(stored!.groupId).toBe(a.group.id);
  });
});
