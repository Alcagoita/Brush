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
const BACKFILL = readFileSync(join(ROOT, 'migrations', '0106_kan475_hair_name_decides.sql'), 'utf8');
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

describe('KAN-475 0106 backfill', () => {
  // The first id the migration settles as hairdresser, and the first as barber.
  const toHairdresser = /poi_type = 'barber' AND overture_id IN \(\s*'([^']+)'/.exec(BACKFILL)![1];
  const toBarber = /poi_type = 'hairdresser' AND overture_id IN \(\s*'([^']+)'/.exec(BACKFILL)![1];
  const untouched = 'not-in-the-migration';

  function seed(): DatabaseSync {
    const db = new DatabaseSync(':memory:');
    db.exec(`CREATE TABLE overture_poi (overture_id TEXT PRIMARY KEY, primary_poi_type TEXT NOT NULL, updated_at TEXT NOT NULL);
             CREATE TABLE overture_poi_type (overture_id TEXT NOT NULL, poi_type TEXT NOT NULL, rank INTEGER NOT NULL,
               PRIMARY KEY (overture_id, poi_type));`);
    const poi = db.prepare('INSERT INTO overture_poi VALUES (?, ?, ?)');
    const type = db.prepare('INSERT INTO overture_poi_type VALUES (?, ?, ?)');
    // The contradicted kind ranks first, a non-hair type ranks last.
    poi.run(toHairdresser, 'barber', 'x');
    for (const [t, r] of [['barber', 0], ['hairdresser', 1], ['salon', 2]] as const) type.run(toHairdresser, t, r);
    poi.run(toBarber, 'tattoo', 'x');
    for (const [t, r] of [['tattoo', 0], ['hairdresser', 1], ['barber', 2]] as const) type.run(toBarber, t, r);
    poi.run(untouched, 'barber', 'x');
    for (const [t, r] of [['barber', 0], ['hairdresser', 1]] as const) type.run(untouched, t, r);
    return db;
  }

  function typesOf(db: DatabaseSync, id: string): string[] {
    return (db.prepare('SELECT poi_type, rank FROM overture_poi_type WHERE overture_id = ? ORDER BY rank').all(id) as
      { poi_type: string; rank: number }[]).map(row => `${row.poi_type}:${row.rank}`);
  }

  it('drops only the contradicted kind, keeps the rest in order, and is safe to run twice', () => {
    const db = seed();
    db.exec(BACKFILL);
    db.exec(BACKFILL);
    expect(typesOf(db, toHairdresser)).toEqual(['hairdresser:0', 'salon:1']);
    expect(typesOf(db, toBarber)).toEqual(['tattoo:0', 'barber:1']);
    expect(typesOf(db, untouched)).toEqual(['barber:0', 'hairdresser:1']);
    const primary = db.prepare('SELECT primary_poi_type AS p FROM overture_poi WHERE overture_id = ?');
    expect((primary.get(toHairdresser) as { p: string }).p).toBe('hairdresser');
    expect((primary.get(toBarber) as { p: string }).p).toBe('tattoo');
    expect((primary.get(untouched) as { p: string }).p).toBe('barber');
  });
});
