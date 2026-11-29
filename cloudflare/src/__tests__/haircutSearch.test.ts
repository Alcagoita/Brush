import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * KAN-475 — a haircut task searches barbershops and hairdressers together,
 * while barber and hairdresser keep their own, separate searches (KAN-401).
 */
const ROOT = join(__dirname, '..', '..');
const SCHEMA = readFileSync(join(ROOT, 'type_relation_schema.sql'), 'utf8');
const MIGRATION = readFileSync(join(ROOT, 'migrations', '0105_kan475_haircut_search.sql'), 'utf8');
const CREATE_TABLE = SCHEMA.split('INSERT OR IGNORE')[0];

function includes(db: DatabaseSync, searchType: string): Set<string> {
  const rows = db.prepare('SELECT include_type FROM type_relation WHERE search_type = ?')
    .all(searchType) as { include_type: string }[];
  return new Set(rows.map(row => row.include_type));
}

describe('KAN-475 haircut search', () => {
  it('the schema lets haircut reach both kinds of place, under both vocabularies', () => {
    const db = new DatabaseSync(':memory:');
    db.exec(SCHEMA);
    expect(includes(db, 'haircut')).toEqual(new Set(['haircut', 'barber', 'barber_shop', 'hairdresser', 'hair_care']));
  });

  it('leaves barber and hairdresser apart', () => {
    const db = new DatabaseSync(':memory:');
    db.exec(SCHEMA);
    expect(includes(db, 'barber')).toEqual(new Set(['barber', 'barber_shop']));
    expect(includes(db, 'hairdresser')).toEqual(new Set(['hairdresser', 'hair_care']));
  });

  it('the migration writes exactly the schema rows and is safe to run twice', () => {
    const db = new DatabaseSync(':memory:');
    db.exec(CREATE_TABLE);
    db.exec(MIGRATION);
    db.exec(MIGRATION);
    expect(includes(db, 'haircut')).toEqual(new Set(['haircut', 'barber', 'barber_shop', 'hairdresser', 'hair_care']));
    const all = db.prepare('SELECT COUNT(*) AS n FROM type_relation').get() as { n: number };
    expect(all.n).toBe(5);
  });
});
