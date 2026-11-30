import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPackages } from '../plugins/content-packages.ts';
import { findMinigame, loadQuestPackage, PackageError } from '../src/content/packages.ts';

const [built] = buildPackages(join(import.meta.dirname, '../../../content'));
if (!built) throw new Error('Kein Inhaltspaket gefunden.');

function fakeFetch(files: Record<string, string>): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    const body = files[url];
    return body === undefined ? new Response('', { status: 404 }) : new Response(body);
  }) as typeof fetch;
}

const index = (entry = built.entry) => JSON.stringify({ packages: [entry] });

describe('Inhaltspakete in der Oberfläche', () => {
  it('lädt das Paket und findet die Schätzfrage der Bastei mit Item und Position', async () => {
    const { pkg, entry } = await loadQuestPackage(
      'was-ist-saechsisch',
      fakeFetch({ '/pakete/index.json': index(), [`/${built.entry.file}`]: built.body }),
    );
    expect(entry.sha256).toBe(createHash('sha256').update(built.body).digest('hex'));
    const found = findMinigame(pkg, 'bastei', 'bastei-schaetzfrage');
    expect(found?.item.id).toBe('bastei-sandstein');
    expect(found?.position).toBe(1);
    expect(found?.total).toBe(5);
    expect(findMinigame(pkg, 'bastei', 'gibt-es-nicht')).toBeUndefined();
  });

  it('weist ein verändertes Paket über die Prüfsumme ab', async () => {
    const changed = built.body.replace('194', '195');
    await expect(
      loadQuestPackage(
        'was-ist-saechsisch',
        fakeFetch({ '/pakete/index.json': index(), [`/${built.entry.file}`]: changed }),
      ),
    ).rejects.toThrow(PackageError);
  });

  it('weist ein unvollständiges Paket ab', async () => {
    await expect(
      loadQuestPackage(
        'was-ist-saechsisch',
        fakeFetch({
          '/pakete/index.json': index(),
          [`/${built.entry.file}`]: built.body.slice(0, 100),
        }),
      ),
    ).rejects.toThrow('unvollständig');
  });
});
