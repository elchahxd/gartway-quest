import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { expect, test } from '@playwright/test';
import { teacherWithCopy } from '../helpers/teacher.ts';

/**
 * Sicherung und Rückspielung mit deploy/backup.sh und deploy/restore.sh
 * gegen den laufenden Container. Eine Gruppe, die erst nach der Sicherung
 * gelöscht wird, bleibt nach der Rückspielung gelöscht.
 */

function sql(query: string): string {
  return execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'db',
      'psql',
      '-U',
      'gartway_quest',
      '-d',
      'gartway_quest',
      '-At',
      '-c',
      query,
    ],
    { encoding: 'utf8' },
  ).trim();
}

/**
 * Aufruf eines Skripts aus deploy/. Unter Windows startet es die bash von Git for
 * Windows, denn `bash` kann dort auch die von WSL sein, die nicht auf diesem Rechner
 * arbeitet. Pfade bekommen die Skripte mit `/`, so zerlegt `basename` sie richtig.
 */
function deploy(name: string, args: string[]): [string, string[]] {
  const file = `deploy/${name}`;
  if (process.platform !== 'win32') return [file, args];
  const core = execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim();
  return [join(core, '..', '..', '..', 'bin', 'bash.exe'), [file, ...args]];
}

const slashes = (path: string) => path.split(sep).join('/');

/** Führt ein Skript aus deploy/ aus und gibt seine Meldungen zurück */
function script(name: string, args: string[], env: Record<string, string>) {
  const result = spawnSync(...deploy(name, args), {
    encoding: 'utf8',
    env: { ...process.env, ...env },
    maxBuffer: 64 * 1024 * 1024,
  });
  expect(result.status, `${name}\n${result.stderr}`).toBe(0);
  return result.stderr;
}

test('Sicherung, Löschung danach, Rückspielung: die Löschung bleibt bestehen', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(240_000);
  const work = slashes(mkdtempSync(join(tmpdir(), 'gq-sicherung-')));
  try {
    const key = `${work}/sicherung.key`;
    const recipients = `${work}/sicherung.pub`;
    execFileSync('age-keygen', ['-o', key], { stdio: 'ignore' });
    writeFileSync(recipients, execFileSync('age-keygen', ['-y', key], { encoding: 'utf8' }));

    const teacher = await (await browser.newContext({ baseURL, locale: 'de-DE' })).newPage();
    const code = await teacherWithCopy(teacher);
    const classId = sql(`select id from class_session where class_code = '${code}'`);
    const groupId = (name: string) =>
      sql(`select id from "group" where class_session_id = '${classId}' and name = '${name}'`);
    const kingfisher = groupId('Eisvogel');
    const otter = groupId('Fischotter');
    expect(kingfisher).toMatch(/^[0-9a-f-]{36}$/);

    // Sicherung
    const storage = `${work}/ablage`;
    const backupLog = script('backup.sh', [storage], { SICHERUNG_EMPFAENGER: recipients });
    const [folder] = readdirSync(storage);
    expect(folder).toMatch(
      new RegExp(
        `^${process.env.COMPOSE_PROJECT_NAME ?? 'gartway-quest'}-\\d{4}-\\d{2}-\\d{2}T\\d{6}Z$`,
      ),
    );
    const backup = `${storage}/${folder!}`;
    expect(readdirSync(backup).sort()).toEqual([
      'SHA256SUMS',
      'datenbank.dump.age',
      'loeschprotokoll.jsonl.age',
    ]);
    for (const file of ['datenbank.dump.age', 'loeschprotokoll.jsonl.age']) {
      expect(readFileSync(join(backup, file)).subarray(0, 21).toString()).toBe(
        'age-encryption.org/v1',
      );
    }

    // Nach der Sicherung löscht die Lehrkraft eine Gruppe (F8)
    await teacher.getByRole('link', { name: 'Eisvogel' }).click();
    await teacher.getByRole('button', { name: 'Gruppe löschen' }).click();
    await teacher.getByRole('button', { name: 'Endgültig löschen' }).click();
    await expect(teacher.getByRole('main').getByText('Gruppe Eisvogel ist gelöscht')).toBeVisible();
    expect(sql(`select count(*) from "group" where id = '${kingfisher}'`)).toBe('0');

    // Ohne Bestätigung ändert die Rückspielung nichts
    const refused = spawnSync(...deploy('restore.sh', [backup]), {
      encoding: 'utf8',
      env: { ...process.env, SICHERUNG_SCHLUESSEL: key },
      input: '',
    });
    expect(refused.status).toBe(1);
    // Die Frage erscheint auch ohne Terminal, mit dem Namen der Instanz
    expect(refused.stderr).toContain(
      `Die Datenbank der Instanz ${process.env.COMPOSE_PROJECT_NAME ?? 'gartway-quest'} wird durch`,
    );
    expect(refused.stderr).toContain('Weiter? (ja/nein)');
    expect(refused.stderr).toContain('Abgebrochen, nichts wurde verändert.');
    expect(sql(`select count(*) from "group" where id = '${otter}'`)).toBe('1');

    // Rückspielung der älteren Sicherung
    const restoreLog = script('restore.sh', [backup], {
      SICHERUNG_SCHLUESSEL: key,
      SICHERUNG_OHNE_RUECKFRAGE: 'ja',
    });
    expect(restoreLog).toContain('Löschprotokoll der laufenden Instanz übernommen, Einträge: 1.');
    console.log(
      [backupLog, restoreLog]
        .flatMap((log) => log.split('\n'))
        .filter((line) => line.includes('Dauer'))
        .join('\n'),
    );

    expect(sql(`select count(*) from "group" where id = '${kingfisher}'`)).toBe('0');
    expect(sql(`select count(*) from deletion_log where entity_id = '${kingfisher}'`)).toBe('1');
    expect(sql(`select count(*) from "group" where id = '${otter}'`)).toBe('1');
    expect((await teacher.request.get('/health/ready')).status()).toBe(200);
    await teacher.reload();
    await teacher.getByRole('link', { name: 'Gruppen', exact: true }).click();
    await expect(teacher.getByRole('rowheader', { name: /Fischotter/ })).toBeVisible();
    await expect(teacher.getByRole('rowheader', { name: /Eisvogel/ })).toHaveCount(0);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
