import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq, sql } from 'drizzle-orm';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { v7 as uuidv7 } from 'uuid';
import { RENDERER_VERSION, type CollageInput } from '@gartway-quest/shared/collage';
import { GRAPHICS_VERSION, ITEM_GRAPHICS } from '@gartway-quest/shared/graphics';
import { buildApp, DEFAULT_CONTENT_DIR } from '../src/app.ts';
import { createDatabase } from '../src/db/client.ts';
import { runMigrations } from '../src/db/migrate.ts';
import {
  classSession,
  deletionLog,
  group,
  groupEvent,
  imageContribution,
  releaseDecision,
  teacherSession,
  workspace,
} from '../src/db/schema.ts';
import { ContentCatalog } from '../src/content/catalog.ts';
import { seedSample } from '../src/demo/sample.ts';
import { renderPng } from '../src/services/collage-image.ts';
import {
  exportHandover,
  HandoverError,
  handoverGraphics,
  handoverLicenses,
  importHandover,
  readHandover,
  type HandoverSources,
} from '../src/services/handover.ts';
import { applyRetention } from '../src/services/retention.ts';
import { joinGroup } from '../src/services/groups.ts';
import { createVisitorCopy } from '../src/services/teacher-area.ts';
import { QUEST, connect, resetDatabase, sampleEvents, seedGroup } from './support/fixtures.ts';

/**
 * Übergabepaket: Export aus einer Instanz mit Schul-, Beispiel- und
 * Besucherdaten, Import in eine leere Datenbank, Prüfung des ausgelieferten
 * Beitrags Byte für Byte und der Löschfrist in der neuen Instanz.
 */

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const migrations = fileURLToPath(new URL('../drizzle', import.meta.url));
const NOW = new Date('2026-11-28T10:00:00Z');
const BAIT_GROUP = 'Köder qxzvwkjyqx';
const BAIT_TEACHER = 'pseudonym-kqzxwvjyyq';

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const settings = {
  SCHOOL_YEAR_END: '07-31',
  VISITOR_COPIES_PER_HOUR: 5,
  VISITOR_COPIES_MAX: 500,
  LOG_LEVEL: 'info',
};
const sources: HandoverSources = {
  contentDir: DEFAULT_CONTENT_DIR,
  graphics: handoverGraphics(ROOT),
  licenses: handoverLicenses(ROOT),
  settings,
  appVersion: '0.1.0',
  databaseState: '0004_retention',
  schoolYearEnd: '07-31',
};

function collage(seed: number): CollageInput {
  return {
    questId: QUEST,
    itemIds: Object.keys(ITEM_GRAPHICS).sort().slice(0, 5),
    params: { arrangement: 'mosaic', size: 2, mood: 'elbmorgen', seed },
    versions: { content: '1.0.0', graphics: GRAPHICS_VERSION, renderer: RENDERER_VERSION },
  };
}

const source = connect();
let target: Awaited<ReturnType<typeof emptyInstance>>;
let released: string;
let packageZip: Uint8Array;

/** Eine zweite, leere Datenbank auf demselben Server, mit allen Migrationen */
async function emptyInstance() {
  const name = `gq_leer_${process.pid}_${Date.now().toString(36)}`;
  await source.db.execute(sql.raw(`create database "${name}"`));
  const url = new URL(inject('databaseUrl'));
  url.pathname = `/${name}`;
  const database = createDatabase(url.toString());
  await runMigrations(database.db, migrations);
  return {
    ...database,
    drop: async () => {
      await database.close();
      // pool.end() kehrt zurück, bevor alle Verbindungen geschlossen sind. Würde die
      // Datenbank sofort gelöscht, trennte der Server eine noch offene Verbindung hart.
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const open = await source.db.execute(
          sql.raw(`select count(*)::int as open from pg_stat_activity where datname = '${name}'`),
        );
        if ((open.rows[0] as { open: number }).open === 0) break;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      await source.db.execute(sql.raw(`drop database if exists "${name}" with (force)`));
    },
  };
}

async function addContribution(
  seeded: Awaited<ReturnType<typeof seedGroup>>,
  seed: number,
  decisions: Array<'released' | 'rejected' | 'revoked'>,
) {
  const input = collage(seed);
  const id = uuidv7();
  await source.db.insert(imageContribution).values({
    id,
    groupId: seeded.group.id,
    classSessionId: seeded.classSession.id,
    questId: input.questId,
    itemIds: input.itemIds,
    params: input.params,
    contentVersion: input.versions.content,
    graphicsVersion: input.versions.graphics,
    rendererVersion: input.versions.renderer,
    createdAt: new Date(NOW.getTime() - 60 * 60 * 1000),
  });
  for (const [index, decision] of decisions.entries()) {
    await source.db.insert(releaseDecision).values({
      contributionId: id,
      decision,
      teacherId: seeded.teacher.id,
      decidedAt: new Date(NOW.getTime() - 30 * 60 * 1000 + index * 60 * 1000),
    });
  }
  return id;
}

beforeAll(async () => {
  await resetDatabase(source.db);
  // Beispielklasse und eine Besucherkopie: beide gehören nicht ins Paket
  const catalog = ContentCatalog.fromDirectory(DEFAULT_CONTENT_DIR);
  await seedSample(source.db, catalog, NOW);
  const copy = await createVisitorCopy(
    source.db,
    { provider: 'demo', subject: 'besucher-qqqq', roles: ['teacher'] },
    NOW,
  );
  expect(copy).toHaveProperty('workspace');

  const school = await seedGroup(source.db);
  await source.db.update(group).set({ name: BAIT_GROUP }).where(eq(group.id, school.group.id));
  await source.db.execute(
    sql`update teacher set subject = ${BAIT_TEACHER} where id = ${school.teacher.id}`,
  );
  for (const event of sampleEvents()) {
    const { id, type, occurredAt, questId, placeId, stationId, taskId, ...payload } = event as {
      id: string;
      type: 'E1';
      occurredAt: string;
      questId: string;
      placeId: string;
      stationId: string;
      taskId?: string;
    } & Record<string, unknown>;
    await source.db.insert(groupEvent).values({
      id,
      groupId: school.group.id,
      classSessionId: school.classSession.id,
      type,
      questId,
      placeId,
      stationId,
      taskId,
      payload,
      occurredAt: new Date(occurredAt),
    });
  }
  await source.db.insert(teacherSession).values({
    id: 'sitzung-kqzxwvjyyq',
    teacherId: school.teacher.id,
    workspaceId: school.workspace.id,
    csrfTokenHash: 'csrf-kqzxwvjyyq',
    expiresAt: new Date(NOW.getTime() + 60 * 60 * 1000),
  });
  // Die Quest ist seit einer Woche abgeschlossen, gelöscht wird also in elf Wochen
  await source.db
    .update(classSession)
    .set({ expiresAt: new Date(NOW.getTime() - 7 * 24 * 60 * 60 * 1000) })
    .where(eq(classSession.id, school.classSession.id));
  released = await addContribution(school, 7, ['released']);
  await addContribution(school, 8, ['rejected']);
  await addContribution(school, 9, ['released', 'revoked']);
  await addContribution(school, 10, []);

  packageZip = (await exportHandover(source.db, sources, NOW)).zip;
  target = await emptyInstance();
});

afterAll(async () => {
  await target?.drop();
  await source.close();
});

describe('Export', () => {
  it('enthält Inhalte, eigene SVG, Konfiguration, Lizenzen und nur den freigegebenen Schulbeitrag', async () => {
    const { manifest, files } = readHandover(packageZip);
    expect(manifest.inhalte).toEqual([
      { quest: QUEST, version: expect.any(String), verzeichnis: `inhalte/${QUEST}` },
    ]);
    expect(manifest.beitraege.map((entry) => entry.id)).toEqual([released]);
    expect([...files.keys()].filter((path) => path.startsWith('beitraege/')).sort()).toEqual(
      [`beitraege/${released}.json`, `beitraege/${released}.png`, 'beitraege/beitraege.csv'].sort(),
    );

    // Inhalte unverändert im Quellformat
    for (const file of ['quest.json', 'items.json', 'facts.json', 'places/bastei.json']) {
      expect(files.get(`inhalte/${QUEST}/${file}`)).toEqual(
        new Uint8Array(readFileSync(join(DEFAULT_CONTENT_DIR, QUEST, file))),
      );
    }
    expect(files.has('inhalte/quellen.md')).toBe(true);

    // Eigene SVG aus dem Quellstand und die Item-Grafiken je Grafikstand
    for (const path of [
      'grafik/illustrationen/items/item-bastei-sandstein.svg',
      'grafik/illustrationen/szenen/scene-bastei.svg',
      'grafik/icon.svg',
      'grafik/karte/sachsen.svg',
      'grafik/items/stand-1/bastei-sandstein.svg',
      `grafik/items/stand-${GRAPHICS_VERSION}/bastei-sandstein.svg`,
    ]) {
      expect(strFromU8(files.get(path)!)).toContain('<svg');
    }

    // Das PNG ist dasselbe, das die Schnittstelle ausliefert
    const app = await buildApp({ db: source.db });
    const served = await app.inject({ url: `/api/v1/contributions/${released}.png` });
    await app.close();
    expect(served.statusCode).toBe(200);
    expect(files.get(`beitraege/${released}.png`)).toEqual(new Uint8Array(served.rawPayload));
    expect(files.get(`beitraege/${released}.png`)).toEqual(new Uint8Array(renderPng(collage(7))));

    const config = JSON.parse(strFromU8(files.get('konfiguration.json')!)) as {
      einstellungen: Record<string, unknown>;
    };
    expect(Object.keys(config.einstellungen).sort()).toEqual(Object.keys(settings).sort());
    expect(strFromU8(files.get('LIZENZEN.md')!)).toContain('CC BY-SA 4.0');
    // Der Lizenztext liegt im Paket, wie die Lizenz es für jede Weitergabe verlangt
    expect(strFromU8(files.get('lizenzen/CC-BY-SA-4.0.txt')!)).toContain(
      'Attribution-ShareAlike 4.0 International',
    );
    const csvLines = strFromU8(files.get('beitraege/beitraege.csv')!).split('\r\n');
    expect(csvLines[0]).toBe(
      'id,quest,inhaltsversion,grafikstand,rendererstand,entstanden,freigegeben,loeschen_am,items,png_sha256',
    );
    expect(csvLines[1]).toContain(sha256(files.get(`beitraege/${released}.png`)!));
  });

  it('Prüfsummen in SHA256SUMS und manifest.json stimmen für jede Datei', () => {
    const files = unzipSync(packageZip);
    const sums = strFromU8(files.SHA256SUMS!).trim().split('\n');
    expect(sums).toHaveLength(Object.keys(files).length - 1);
    for (const line of sums) {
      const [hash, path] = line.split('  ');
      expect(sha256(files[path!]!), path).toBe(hash);
    }
    const { manifest } = readHandover(packageZip);
    for (const entry of manifest.dateien) {
      expect(sha256(files[entry.pfad]!)).toBe(entry.sha256);
      expect(files[entry.pfad]!.byteLength).toBe(entry.bytes);
    }
  });

  it('enthält weder Gruppen noch Ereignisse, Sitzungen, Klassencodes, Pseudonyme oder Geheimnisse', async () => {
    const [school] = await source.db
      .select({ code: classSession.classCode, token: group.accessTokenHash })
      .from(group)
      .innerJoin(classSession, eq(classSession.id, group.classSessionId))
      .where(eq(group.name, BAIT_GROUP));
    const needles = [
      BAIT_GROUP,
      'qxzvwkjyqx',
      BAIT_TEACHER,
      'kqzxwvjyyq',
      school!.code,
      school!.token!,
      'MUSTER',
      'postgres://',
      'DATABASE_URL',
      'POSTGRES_PASSWORD',
    ];
    const files = unzipSync(packageZip);
    const found: string[] = [];
    for (const [path, bytes] of Object.entries(files)) {
      const text = Buffer.from(bytes).toString('latin1');
      const utf8 = strFromU8(bytes, true);
      for (const needle of needles) {
        if (text.includes(needle) || utf8.includes(needle)) found.push(`${path}: ${needle}`);
      }
    }
    expect(found).toEqual([]);
    const events = await source.db.select({ id: groupEvent.id }).from(groupEvent);
    expect(events.length).toBeGreaterThan(3);
    const all = Object.values(files).map((bytes) => Buffer.from(bytes).toString('latin1'));
    for (const event of events) expect(all.some((text) => text.includes(event.id))).toBe(false);
  });
});

describe('Import in eine leere Instanz', () => {
  it('liefert den Beitrag bytegleich aus und meldet gleiche Inhalte', async () => {
    const report = await importHandover(
      target.db,
      packageZip,
      { contentDir: DEFAULT_CONTENT_DIR, settings },
      NOW,
    );
    expect(report).toMatchObject({ imported: 1, existing: 0, expired: 0, identical: 1 });
    expect(report.content).toEqual([
      { quest: QUEST, version: expect.any(String), state: 'gleich' },
    ]);
    expect(report.settings).toEqual([]);

    const { files } = readHandover(packageZip);
    const app = await buildApp({ db: target.db });
    const png = await app.inject({ url: `/api/v1/contributions/${released}.png` });
    const json = await app.inject({ url: `/api/v1/contributions/${released}.json` });
    const list = await app.inject({ url: '/api/v1/contributions' });
    await app.close();
    expect(png.statusCode).toBe(200);
    expect(new Uint8Array(png.rawPayload)).toEqual(files.get(`beitraege/${released}.png`));
    expect(json.json()).toEqual(JSON.parse(strFromU8(files.get(`beitraege/${released}.json`)!)));
    expect(
      (list.json() as { contributions: Array<{ id: string }> }).contributions.map(
        (item) => item.id,
      ),
    ).toEqual([released]);

    // Niemand kann der übernommenen Lerngruppe beitreten
    const [session] = await target.db.select().from(classSession);
    const [holder] = await target.db.select().from(group);
    expect(holder!.accessTokenHash).toBeNull();
    expect(await joinGroup(target.db, session!.classCode, holder!.id, 'biber', new Date())).toEqual(
      { status: 'not_found' },
    );
  });

  it('ein zweiter Import legt nichts doppelt an', async () => {
    const report = await importHandover(
      target.db,
      packageZip,
      { contentDir: DEFAULT_CONTENT_DIR, settings },
      NOW,
    );
    expect(report).toMatchObject({ imported: 0, existing: 1 });
    expect(await target.db.select({ id: workspace.id }).from(workspace)).toHaveLength(1);
  });

  it('löscht den Beitrag in der neuen Instanz zu seinem Löschdatum', async () => {
    const { manifest } = readHandover(packageZip);
    const deletesAt = new Date(manifest.beitraege[0]!.loeschenAm);
    expect(deletesAt.getTime() - NOW.getTime()).toBe(11 * 7 * 24 * 60 * 60 * 1000);
    expect(await applyRetention(target.db, new Date(deletesAt.getTime() - 60_000))).toBe(0);
    expect(await applyRetention(target.db, new Date(deletesAt.getTime() + 1))).toBe(1);
    expect(await target.db.select().from(imageContribution)).toEqual([]);
    expect(await target.db.select().from(deletionLog)).toHaveLength(1);
  });

  it('lässt Beiträge mit abgelaufener Löschfrist aus', async () => {
    const { manifest } = readHandover(packageZip);
    const later = new Date(Date.parse(manifest.beitraege[0]!.loeschenAm) + 1);
    const report = await importHandover(
      target.db,
      packageZip,
      { contentDir: DEFAULT_CONTENT_DIR, settings },
      later,
    );
    expect(report).toMatchObject({ imported: 0, expired: 1 });
    expect(await target.db.select().from(imageContribution)).toEqual([]);
  });

  it('schreibt die Inhalte auf Wunsch in ein Verzeichnis und meldet Abweichungen', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gq-inhalte-'));
    try {
      const report = await importHandover(
        target.db,
        packageZip,
        {
          contentDir: join(dir, 'leer'),
          settings: { ...settings, SCHOOL_YEAR_END: '06-30' },
          writeContentTo: dir,
        },
        NOW,
      );
      expect(report.content[0]).toMatchObject({ state: 'fehlt', written: dir });
      expect(readFileSync(join(dir, QUEST, 'quest.json'))).toEqual(
        readFileSync(join(DEFAULT_CONTENT_DIR, QUEST, 'quest.json')),
      );
      expect(report.settings).toEqual([
        { name: 'SCHOOL_YEAR_END', package: '07-31', instance: '06-30' },
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('Löschdatum einer noch laufenden Lerngruppe', () => {
  it('bleibt nach dem Import dasselbe, auch wenn es Monate entfernt ist', async () => {
    // Die Quest der Schule läuft noch 20 Wochen, gelöscht wird erst danach
    const [owner] = await source.db
      .select({ id: imageContribution.classSessionId })
      .from(imageContribution)
      .where(eq(imageContribution.id, released));
    await source.db
      .update(classSession)
      .set({ expiresAt: new Date(NOW.getTime() + 20 * 7 * 24 * 60 * 60 * 1000) })
      .where(eq(classSession.id, owner!.id));
    const { zip, manifest } = await exportHandover(source.db, sources, NOW);
    const deletesAt = new Date(manifest.beitraege[0]!.loeschenAm);
    expect(deletesAt.getTime() - NOW.getTime()).toBeGreaterThan(20 * 7 * 24 * 60 * 60 * 1000);

    const fresh = await emptyInstance();
    try {
      await importHandover(fresh.db, zip, { contentDir: DEFAULT_CONTENT_DIR, settings }, NOW);
      expect(await applyRetention(fresh.db, new Date(deletesAt.getTime() - 60_000))).toBe(0);
      expect(await fresh.db.select().from(imageContribution)).toHaveLength(1);
      expect(await applyRetention(fresh.db, new Date(deletesAt.getTime() + 1))).toBe(1);
      expect(await fresh.db.select().from(imageContribution)).toEqual([]);
    } finally {
      await fresh.drop();
    }
  });
});

describe('Prüfung vor dem Import', () => {
  function repack(change: (files: Record<string, Uint8Array>) => void) {
    const files = unzipSync(packageZip);
    change(files);
    return zipSync(files);
  }

  it('weist ein verändertes PNG ab und schreibt nichts', async () => {
    const tampered = repack((files) => {
      const png = files[`beitraege/${released}.png`]!;
      png[png.length - 20] = png[png.length - 20]! ^ 0xff;
    });
    await expect(
      importHandover(target.db, tampered, { contentDir: DEFAULT_CONTENT_DIR, settings }, NOW),
    ).rejects.toThrow(new HandoverError(`Prüfsumme stimmt nicht: beitraege/${released}.png`));
  });

  it('weist ein Bild ab, das hier anders entstünde, auch mit passenden Prüfsummen', async () => {
    const forged = repack((files) => {
      const other = new Uint8Array(renderPng(collage(99)));
      const path = `beitraege/${released}.png`;
      const original = sha256(files[path]!);
      files[path] = other;
      const parsed = JSON.parse(strFromU8(files['manifest.json']!)) as {
        dateien: Array<{ pfad: string; bytes: number; sha256: string }>;
      };
      for (const entry of parsed.dateien) {
        if (entry.pfad !== path) continue;
        expect(entry.sha256).toBe(original);
        entry.sha256 = sha256(other);
        entry.bytes = other.byteLength;
      }
      files['manifest.json'] = strToU8(`${JSON.stringify(parsed, null, 2)}\n`);
      files.SHA256SUMS = strToU8(
        strFromU8(files.SHA256SUMS!)
          .split('\n')
          .map((line) => {
            const [, name] = line.split('  ');
            return name ? `${sha256(files[name]!)}  ${name}` : line;
          })
          .join('\n'),
      );
    });
    const before = await target.db.select().from(imageContribution);
    await expect(
      importHandover(target.db, forged, { contentDir: DEFAULT_CONTENT_DIR, settings }, NOW),
    ).rejects.toThrow(/ergäbe hier ein anderes Bild/);
    expect(await target.db.select().from(imageContribution)).toEqual(before);
  });

  it('weist zusätzliche oder fehlende Dateien ab', async () => {
    expect(() => readHandover(repack((files) => (files['geheim.txt'] = strToU8('x'))))).toThrow(
      'Unbekannte Datei im Paket: geheim.txt',
    );
    expect(() => readHandover(repack((files) => delete files['LIZENZEN.md']))).toThrow(
      'Datei fehlt im Paket: LIZENZEN.md',
    );
    expect(() => readHandover(strToU8('kein zip'))).toThrow(HandoverError);
  });
});

describe('Pfade und Reihenfolge beim Import', () => {
  /** Paket ändern und Prüfsummen und Manifest neu berechnen, wie es ein Angreifer täte */
  function forge(change: (files: Record<string, Uint8Array>) => void) {
    const files = unzipSync(packageZip);
    change(files);
    const manifest = JSON.parse(strFromU8(files['manifest.json']!)) as {
      dateien: Array<{ pfad: string; bytes: number; sha256: string }>;
    };
    manifest.dateien = Object.keys(files)
      .filter((path) => !['manifest.json', 'SHA256SUMS', 'LIESMICH.md'].includes(path))
      .sort()
      .map((path) => ({
        pfad: path,
        bytes: files[path]!.byteLength,
        sha256: sha256(files[path]!),
      }));
    files['manifest.json'] = strToU8(`${JSON.stringify(manifest, null, 2)}\n`);
    files.SHA256SUMS = strToU8(
      `${Object.keys(files)
        .filter((path) => path !== 'SHA256SUMS')
        .sort()
        .map((path) => `${sha256(files[path]!)}  ${path}`)
        .join('\n')}\n`,
    );
    return { zip: zipSync(files), sums: sha256(files.SHA256SUMS) };
  }

  /** Alle Dateien unterhalb eines Verzeichnisses, relativ und mit / */
  function listed(dir: string): string[] {
    if (!existsSync(dir)) return [];
    return readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) =>
        join(entry.parentPath, entry.name)
          .slice(dir.length + 1)
          .replaceAll('\\', '/'),
      )
      .sort();
  }

  /** Ziel drei Ebenen tief in einem leeren Arbeitsverzeichnis */
  function workspaceDir() {
    const base = mkdtempSync(join(tmpdir(), 'gq-uebergabe-'));
    const ziel = join(base, 'a', 'b', 'content');
    mkdirSync(dirname(ziel), { recursive: true });
    return { base, ziel };
  }

  /** Ein Paket mit einer zusätzlichen Datei unter `path` wird abgewiesen, nichts wird geschrieben */
  async function rejectsPath(path: string) {
    const { base, ziel } = workspaceDir();
    try {
      const forged = forge((files) => (files[path] = strToU8('geschrieben')));
      await expect(
        importHandover(
          target.db,
          forged.zip,
          { contentDir: DEFAULT_CONTENT_DIR, settings, writeContentTo: ziel },
          NOW,
        ),
      ).rejects.toThrow(HandoverError);
      expect(listed(base)).toEqual([]);
      expect(existsSync(join(dirname(base), 'zipslip.txt'))).toBe(false);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  }

  it('bricht bei ../ im Pfad ab und schreibt nichts', async () => {
    await rejectsPath(`inhalte/${QUEST}/../../../../zipslip.txt`);
    await rejectsPath(`inhalte/${QUEST}/../../../../../zipslip.txt`);
  });

  it('bricht bei einem absoluten Pfad ab und schreibt nichts', async () => {
    await rejectsPath('/zipslip-absolut.txt');
    await rejectsPath('C:/zipslip-laufwerk.txt');
  });

  it('bricht bei einem Backslash im Pfad ab und schreibt nichts', async () => {
    await rejectsPath(`inhalte/${QUEST}/..\\..\\..\\..\\zipslip-backslash.txt`);
  });

  it('bricht bei einer Datei außerhalb der Inhaltspakete ab und schreibt nichts', async () => {
    await rejectsPath('inhalte/fremd/zipslip.json');
  });

  it('bricht bei einem Inhaltsverzeichnis außerhalb von inhalte/ ab', async () => {
    const { base, ziel } = workspaceDir();
    try {
      const forged = forge((files) => {
        const manifest = JSON.parse(strFromU8(files['manifest.json']!)) as {
          inhalte: Array<{ verzeichnis: string }>;
        };
        manifest.inhalte[0]!.verzeichnis = 'inhalte/../..';
        files['manifest.json'] = strToU8(`${JSON.stringify(manifest, null, 2)}\n`);
      });
      await expect(
        importHandover(
          target.db,
          forged.zip,
          { contentDir: DEFAULT_CONTENT_DIR, settings, writeContentTo: ziel },
          NOW,
        ),
      ).rejects.toThrow(HandoverError);
      expect(listed(base)).toEqual([]);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  it('schreibt bei einem abweichenden PNG auch keine Inhalte', async () => {
    const { base, ziel } = workspaceDir();
    try {
      const forged = forge((files) => {
        files[`beitraege/${released}.png`] = new Uint8Array(renderPng(collage(99)));
      });
      await expect(
        importHandover(
          target.db,
          forged.zip,
          { contentDir: DEFAULT_CONTENT_DIR, settings, writeContentTo: ziel },
          NOW,
        ),
      ).rejects.toThrow(/ergäbe hier ein anderes Bild/);
      expect(listed(base)).toEqual([]);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  it('vergleicht die Prüfsumme von SHA256SUMS mit der getrennt übermittelten', async () => {
    const { base, ziel } = workspaceDir();
    try {
      const original = sha256(unzipSync(packageZip).SHA256SUMS!);
      const forged = forge((files) => {
        files[`inhalte/${QUEST}/quest.json`] = strToU8('{"verändert": true}\n');
      });
      expect(forged.sums).not.toBe(original);
      await expect(
        importHandover(
          target.db,
          forged.zip,
          {
            contentDir: DEFAULT_CONTENT_DIR,
            settings,
            writeContentTo: ziel,
            expectedSumsDigest: original,
          },
          NOW,
        ),
      ).rejects.toThrow(/getrennt übermittelten/);
      expect(listed(base)).toEqual([]);

      const report = await importHandover(
        target.db,
        packageZip,
        {
          contentDir: DEFAULT_CONTENT_DIR,
          settings,
          writeContentTo: ziel,
          expectedSumsDigest: original,
        },
        NOW,
      );
      expect(report.sumsDigest).toBe(original);
      expect(listed(ziel)).toEqual(
        // Das Inhaltspaket und die Quellenliste, wie der Export sie mitgibt
        listed(DEFAULT_CONTENT_DIR).filter(
          (path) => path === 'quellen.md' || path.startsWith(`${QUEST}/`),
        ),
      );
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });
});
