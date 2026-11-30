import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { connect } from './support/fixtures.ts';

const database = connect();
afterAll(() => database.close());

describe('Migrationen', () => {
  it('legen auf leerer Datenbank alle Tabellen an', async () => {
    const result = await database.db.execute<{ table_name: string }>(sql`
      select table_name from information_schema.tables
      where table_schema = 'public' order by table_name
    `);
    expect(result.rows.map((row) => row.table_name)).toEqual([
      'class_session',
      'deletion_log',
      'group',
      'group_assessment',
      'group_event',
      'image_contribution',
      'quest_release',
      'release_decision',
      'teacher',
      'teacher_session',
      'workshop_decision',
      'workshop_feedback',
      'workspace',
    ]);
  });

  it('kennen keine Spalte für Namen von Kindern, E-Mail-Adressen oder Koordinaten', async () => {
    const result = await database.db.execute<{ table_name: string; column_name: string }>(sql`
      select table_name, column_name from information_schema.columns where table_schema = 'public'
    `);
    const columns = result.rows.map((row) => `${row.table_name}.${row.column_name}`);
    for (const forbidden of [
      /email/,
      /mail/,
      /lat/,
      /lon/,
      /coord/,
      /child/,
      /pupil/,
      /student/,
      /vote/,
      /ip_/,
    ]) {
      expect(columns.filter((column) => forbidden.test(column))).toEqual([]);
    }
    expect(columns.filter((column) => column.endsWith('.name'))).toEqual(['group.name']);
  });

  it('speichert Werkstatt-Rückmeldungen ohne Gruppen-, Rollen- oder Sitzungskennung', async () => {
    const result = await database.db.execute<{ column_name: string }>(sql`
      select column_name from information_schema.columns
      where table_schema = 'public' and table_name = 'workshop_feedback'
    `);
    const columns = result.rows.map((row) => row.column_name);
    expect(columns).not.toContain('group_id');
    expect(columns).not.toContain('class_session_id');
    expect(columns.some((column) => /role|session|time/.test(column))).toBe(false);
  });
});
