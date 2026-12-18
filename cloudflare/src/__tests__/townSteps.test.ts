import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { d1Binding, schemaDb } from './d1TestDb';
const start = vi.fn(async (_options: unknown) => {});
vi.mock('@cloudflare/containers', () => ({ getContainer: () => ({ start }), Container: class {} }));

import { MAX_TOWN_BUILDS, claimBuild, pauseSteps, queueBuild, releaseBuild, releaseSteps } from '../buildQueue';
import { dispatchTownWork, dropReplacedExport, keptCopy, resumeAreaImport, resumeTownSteps, type Env } from '../index';

/** KAN-609. A ready town whose step failed gets it run again, a few times. */

const NOW = Date.parse('2026-12-16T12:00:00.000Z');
const HOUR = 60 * 60 * 1000;

function registry(status: string, owedAt: string | null, failedAt: string | null = null) {
  const db = schemaDb();
  db.exec(readFileSync(join(__dirname, '..', '..', 'migrations', '0135_kan610_places_admin.sql'), 'utf8')
    .match(/CREATE TABLE IF NOT EXISTS town_event[\s\S]*?;/)![0]);
  db.exec("INSERT OR IGNORE INTO country (country_code, name, status) VALUES ('ES', 'Spain', 'none')");
  db.prepare(
    `INSERT INTO place (place_id, country_code, name, place_kind, status, build_id, last_failed_at)
     VALUES ('town', 'ES', 'Town', 'town', ?, 'build-1', ?)`,
  ).run(status, failedAt);
  if (owedAt) db.prepare('INSERT INTO town_event (event_id, sent_at) VALUES (?, ?)').run('steps-owed:town', owedAt);
  return { db, env: { REGISTRY_DB: d1Binding(db), BUILD_TRIGGER_SECRET: 's' } as unknown as Env };
}

const MINUTE = 60 * 1000;
const at = (ms: number) => new Date(ms).toISOString();

describe('town steps retry', () => {
  beforeEach(() => start.mockClear());

  it('runs an owed town again, with its build and country', async () => {
    const { env } = registry('mapped', at(NOW - HOUR));
    await resumeTownSteps(env, undefined, NOW);
    await resumeTownSteps(env, undefined, NOW);
    expect(start).toHaveBeenCalledTimes(1);
    expect(start.mock.calls[0][0]).toMatchObject({
      envVars: { MODE: 'town-steps', TARGET: 'town', PLACE_BUILD_ID: 'build-1', PLACE_COUNTRY: 'ES', D1_INTERNAL: '1' },
    });
  });

  it('starts at once, then waits longer after each try, and never gives up', async () => {
    const { env } = registry('mapped', at(NOW));
    let now = NOW;
    await resumeTownSteps(env, undefined, now);
    expect(start).toHaveBeenCalledTimes(1);
    for (const [index, wait] of [15, 60, 360, 1440, 1440].entries()) {
      // The run ended without its steps in: its mark goes, the town is still owed.
      await releaseSteps(env.REGISTRY_DB, 'town');
      await resumeTownSteps(env, undefined, now + (wait - 1) * MINUTE);
      expect(start).toHaveBeenCalledTimes(index + 1);
      now += wait * MINUTE;
      await resumeTownSteps(env, undefined, now);
      expect(start).toHaveBeenCalledTimes(index + 2);
    }
  });

  it('runs one town at a time', async () => {
    const { env, db } = registry('mapped', at(NOW));
    db.prepare('INSERT INTO town_event (event_id, sent_at) VALUES (?, ?)').run('steps-running:other', at(NOW - MINUTE));
    await resumeTownSteps(env, undefined, NOW);
    expect(start).not.toHaveBeenCalled();
  });

  it('waits while a new town is building or in line', async () => {
    const { env } = registry('mapped', at(NOW));
    await queueBuild(env.REGISTRY_DB, 'new', '38.996', '-3.372', NOW);
    await resumeTownSteps(env, undefined, NOW);
    expect(start).not.toHaveBeenCalled();
  });

  it('a pause for a new town is not counted as a try', async () => {
    const { env } = registry('mapped', at(NOW));
    await resumeTownSteps(env, undefined, NOW);
    await pauseSteps(env.REGISTRY_DB, 'town');
    await resumeTownSteps(env, undefined, NOW + MINUTE);
    expect(start).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['a town that is not ready', 'none', at(NOW - HOUR), null],
    ['a town owed nothing', 'mapped', null, null],
    ['a failure a minute old', 'mapped', at(NOW - HOUR), at(NOW - MINUTE)],
  ])('leaves %s alone', async (_label, status, owedAt, failedAt) => {
    const { env } = registry(status, owedAt, failedAt);
    await resumeTownSteps(env, undefined, NOW);
    expect(start).not.toHaveBeenCalled();
  });
});

describe('the Google places of a ready town', () => {
  const place = (status: string) => ({ place_id: 'town', status }) as unknown as Parameters<typeof keptCopy>[1];
  const holding = (env: Env, holds: boolean) => {
    const copy = { holdsPlaces: async () => holds };
    return { env: { ...env, TOWN_PLACES: { getByName: () => copy } } as unknown as Env, copy };
  };

  it('are kept while the steps are owed', async () => {
    const { env, copy } = holding(registry('mapped', at(NOW)).env, true);
    await expect(keptCopy(env, place('mapped'))).resolves.toBe(copy);
  });

  it.each([
    ['the steps are in', 'mapped', null, true],
    ['the town is still building', 'mapping', at(NOW), true],
    ['there are none', 'mapped', at(NOW), false],
  ])('are not kept when %s', async (_label, status, owedAt, holds) => {
    const { env } = holding(registry(status === 'mapping' ? 'none' : status, owedAt).env, holds);
    await expect(keptCopy(env, place(status))).resolves.toBeUndefined();
  });
});

describe('a town keeps one download', () => {
  it.each([
    ['a newer build replaces it', 'build-1', ['exports/town/build-1.sqlite']],
    ['the same build reports again', 'build-2', []],
    ['there was none', null, []],
  ])('when %s', async (_label, old, gone) => {
    const deleted: string[] = [];
    const env = { POI_EXPORTS: { delete: async (key: string) => { deleted.push(key); } } } as unknown as Env;
    await dropReplacedExport(env, 'town', old, 'build-2');
    expect(deleted).toEqual(gone);
  });
});

describe('the waiting line for new towns', () => {
  beforeEach(() => start.mockClear());

  it('lets only one of two towns take the last container', async () => {
    const { env, db } = registry('none', null);
    for (const id of ['a', 'b']) await claimBuild(env.REGISTRY_DB, id, '1', '2', NOW);
    const both = await Promise.all(['x', 'y'].map(id => claimBuild(env.REGISTRY_DB, id, '1', '2', NOW)));
    expect(both.filter(Boolean)).toHaveLength(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM town_event WHERE event_id LIKE 'building:%'").get()).toEqual({ n: 3 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM town_event WHERE event_id LIKE 'build-wait:%'").get()).toEqual({ n: 1 });
  });

  it('keeps a town in line when its claim cannot be made', async () => {
    const { env, db } = registry('none', null);
    await queueBuild(env.REGISTRY_DB, 'town', '38.996', '-3.372', NOW);
    const real = env.REGISTRY_DB;
    let failed = false;
    const flaky = {
      ...real,
      prepare: (sql: string) => {
        if (!failed && sql.includes("LIKE 'building:%' AND sent_at > ?3")) {
          failed = true;
          return { bind: () => ({ run: async () => { throw new Error('D1 down'); } }) };
        }
        return real.prepare(sql);
      },
    } as unknown as Env['REGISTRY_DB'];
    await expect(dispatchTownWork({ ...env, REGISTRY_DB: flaky }, undefined, NOW)).rejects.toThrow('D1 down');
    expect(db.prepare("SELECT event_id FROM town_event WHERE event_id LIKE 'build-wait:%'").get())
      .toEqual({ event_id: 'build-wait:town:38.996:-3.372' });
    await dispatchTownWork(env, undefined, NOW + MINUTE);
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('keeps a town in line when its country cannot be read', async () => {
    const { env, db } = registry('none', null);
    await queueBuild(env.REGISTRY_DB, 'town', '38.996', '-3.372', NOW);
    const real = env.REGISTRY_DB;
    let failed = false;
    const flaky = {
      ...real,
      prepare: (sql: string) => {
        if (!failed && sql.startsWith('SELECT country_code FROM place')) {
          failed = true;
          return { bind: () => ({ first: async () => { throw new Error('D1 down'); } }) };
        }
        return real.prepare(sql);
      },
    } as unknown as Env['REGISTRY_DB'];
    await expect(dispatchTownWork({ ...env, REGISTRY_DB: flaky }, undefined, NOW)).rejects.toThrow('D1 down');
    expect(db.prepare("SELECT event_id FROM town_event WHERE event_id LIKE 'build-wait:%'").get())
      .toEqual({ event_id: 'build-wait:town:38.996:-3.372' });
    expect(start).not.toHaveBeenCalled();
    await dispatchTownWork(env, undefined, NOW + MINUTE);
    expect(start).toHaveBeenCalledTimes(1);
    expect(start.mock.calls[0][0]).toMatchObject({ envVars: { MODE: 'place', TARGET: 'town', PLACE_COUNTRY: 'ES' } });
  });

  it('starts a waiting town once when two dispatches run together', async () => {
    const { env } = registry('none', null);
    await queueBuild(env.REGISTRY_DB, 'town', '38.996', '-3.372', NOW);
    await Promise.all([dispatchTownWork(env, undefined, NOW), dispatchTownWork(env, undefined, NOW)]);
    expect(start.mock.calls.filter(([o]) => (o as { envVars: { MODE: string } }).envVars.MODE === 'place')).toHaveLength(1);
  });

  it('asks again for an import whose container never started', async () => {
    const { env, db } = registry('mapped', null);
    db.exec(readFileSync(join(__dirname, '..', '..', 'migrations', '0136_kan609_town_steps.sql'), 'utf8')
      .match(/CREATE TABLE IF NOT EXISTS area_import[\s\S]*?\);/)![0]);
    db.prepare('INSERT INTO town_event (event_id, sent_at) VALUES (?, ?)').run('import-wanted:town', at(NOW - HOUR));
    start.mockRejectedValueOnce(new Error('no container'));
    const waiting: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => { waiting.push(p); } } as unknown as ExecutionContext;
    const night = Date.parse('2026-12-16T01:00:00.000Z');
    await resumeAreaImport({ ...env, AREA_IMPORT: 'on' } as Env, ctx, night);
    await Promise.all(waiting);
    expect(start).toHaveBeenCalledTimes(1);
    expect(db.prepare("SELECT event_id FROM town_event WHERE event_id LIKE 'import-wanted:%'").get())
      .toEqual({ event_id: 'import-wanted:town' });
  });

  it('takes three at once, keeps the fourth waiting and starts it when one ends', async () => {
    const { env } = registry('none', null);
    const db = env.REGISTRY_DB;
    expect(MAX_TOWN_BUILDS).toBe(3);
    for (const id of ['a', 'b', 'c']) await expect(claimBuild(db, id, '1', '2', NOW)).resolves.toBe(true);
    await expect(claimBuild(db, 'town', '38.996', '-3.372', NOW)).resolves.toBe(false);
    await dispatchTownWork(env, undefined, NOW);
    expect(start).not.toHaveBeenCalled();
    await releaseBuild(db, 'a');
    await dispatchTownWork(env, undefined, NOW + MINUTE);
    expect(start).toHaveBeenCalledTimes(1);
    expect(start.mock.calls[0][0]).toMatchObject({
      envVars: { MODE: 'place', TARGET: 'town', PLACE_LAT: '38.996', PLACE_LNG: '-3.372', PLACE_COUNTRY: 'ES' },
    });
  });
});
