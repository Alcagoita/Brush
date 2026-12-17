import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { d1Binding, schemaDb } from './d1TestDb';
const start = vi.fn(async () => {});
vi.mock('@cloudflare/containers', () => ({ getContainer: () => ({ start }), Container: class {} }));

import { resumeAreaImport, type Env } from '../index';

/** KAN-609. The cron keeps one area import going at a time. */

const NOW = Date.parse('2026-12-15T02:00:00.000Z');

function registry(rows: [scope: string, status: string, updatedAt: string, attempts?: number][]) {
  const db = schemaDb();
  db.exec(readFileSync(join(__dirname, '..', '..', 'migrations', '0136_kan609_town_steps.sql'), 'utf8'));
  db.exec(readFileSync(join(__dirname, '..', '..', 'migrations', '0135_kan610_places_admin.sql'), 'utf8')
    .match(/CREATE TABLE IF NOT EXISTS town_event[\s\S]*?;/)![0]);
  for (const [scope, status, updatedAt, attempts] of rows) {
    db.prepare('INSERT INTO area_import (scope_key, country_code, place_id, status, attempts, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(scope, scope, `town-${scope}`, status, attempts ?? 0, updatedAt);
  }
  return { db, env: { REGISTRY_DB: d1Binding(db), BUILD_TRIGGER_SECRET: 's', AREA_IMPORT: 'on' } as unknown as Env };
}

const statuses = (db: ReturnType<typeof schemaDb>) =>
  db.prepare('SELECT scope_key, status FROM area_import ORDER BY scope_key').all();

describe('area import cron', () => {
  beforeEach(() => start.mockClear());

  it('starts nothing while the switch is off', async () => {
    const { db, env } = registry([['ES', 'queued', '2026-12-14T23:00:00.000Z']]);
    await resumeAreaImport({ ...env, AREA_IMPORT: 'off' }, undefined, NOW);
    expect(start).not.toHaveBeenCalled();
    expect(statuses(db)).toEqual([{ scope_key: 'ES', status: 'queued' }]);
  });

  it('tries an owed stop email again until it goes, and sends it once', async () => {
    const { db, env } = registry([]);
    db.exec(readFileSync(join(__dirname, '..', '..', 'migrations', '0135_kan610_places_admin.sql'), 'utf8')
      .match(/CREATE TABLE IF NOT EXISTS town_event[\s\S]*?;/)![0]);
    db.exec("INSERT INTO town_event (event_id, sent_at) VALUES ('import-owed:ES', 't')");
    const send = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(undefined);
    const mail = { ...env, EMAIL: { send }, OWNER_EMAIL: 'owner@example.test' } as unknown as Env;
    for (let tick = 0; tick < 3; tick++) await resumeAreaImport(mail, undefined, NOW);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('keeps a notice owed when the note cannot be read', async () => {
    const { db, env } = registry([['ES', 'stopped', '2026-12-14T23:00:00.000Z']]);
    db.exec(readFileSync(join(__dirname, '..', '..', 'migrations', '0135_kan610_places_admin.sql'), 'utf8')
      .match(/CREATE TABLE IF NOT EXISTS town_event[\s\S]*?;/)![0]);
    const real = env.REGISTRY_DB;
    const broken = { prepare: (sql: string) => {
      if (sql.includes('SELECT note FROM area_import')) throw new Error('d1 down');
      return real.prepare(sql);
    } } as unknown as typeof real;
    await expect(resumeAreaImport({ ...env, REGISTRY_DB: broken }, undefined, NOW)).rejects.toThrow('d1 down');
    expect(db.prepare('SELECT count(*) AS n FROM town_event').get()).toEqual({ n: 0 });
  });

  it('starts a wanted import at night, and not while a town is in line or by day', async () => {
    const { db, env } = registry([]);
    db.exec("INSERT INTO town_event (event_id, sent_at) VALUES ('import-wanted:town-FR', 't')");
    db.exec("INSERT INTO town_event (event_id, sent_at) VALUES ('build-wait:x:1:2', 't')");
    await resumeAreaImport(env, undefined, NOW);
    db.exec("DELETE FROM town_event WHERE event_id LIKE 'build-wait:%'");
    await resumeAreaImport(env, undefined, Date.parse('2026-12-15T12:00:00.000Z'));
    expect(start).not.toHaveBeenCalled();
    await resumeAreaImport(env, undefined, NOW);
    expect(start).toHaveBeenCalledTimes(1);
    expect(db.prepare('SELECT count(*) AS n FROM town_event').get()).toEqual({ n: 0 });
  });

  it('leaves a live import alone and starts nothing beside it', async () => {
    const { db, env } = registry([['ES', 'running', '2026-12-15T01:50:00.000Z'], ['FR', 'queued', '2026-12-14T23:00:00.000Z']]);
    await resumeAreaImport(env, undefined, NOW);
    expect(start).not.toHaveBeenCalled();
    expect(statuses(db)).toEqual([{ scope_key: 'ES', status: 'running' }, { scope_key: 'FR', status: 'queued' }]);
  });

  it('queues a dead import again and starts it', async () => {
    const { db, env } = registry([['ES', 'running', '2026-12-14T23:00:00.000Z', 1]]);
    await resumeAreaImport(env, undefined, NOW);
    expect(start).toHaveBeenCalledTimes(1);
    expect(statuses(db)).toEqual([{ scope_key: 'ES', status: 'queued' }]);
  });

  it('gives up after too many runs', async () => {
    const { db, env } = registry([['ES', 'running', '2026-12-14T23:00:00.000Z', 6]]);
    await resumeAreaImport(env, undefined, NOW);
    expect(start).not.toHaveBeenCalled();
    expect(statuses(db)).toEqual([{ scope_key: 'ES', status: 'stopped' }]);
  });
});
