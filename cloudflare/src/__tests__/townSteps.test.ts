import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { d1Binding, schemaDb } from './d1TestDb';
const start = vi.fn(async (_options: unknown) => {});
vi.mock('@cloudflare/containers', () => ({ getContainer: () => ({ start }), Container: class {} }));

import { dropReplacedExport, keptCopy, resumeTownSteps, type Env } from '../index';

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

  it('waits longer each time, then once a day, and never gives up', async () => {
    const { env } = registry('mapped', at(NOW));
    let now = NOW;
    for (const [tries, wait] of [15, 60, 360, 1440, 1440, 1440].entries()) {
      await resumeTownSteps(env, undefined, now + (wait - 1) * MINUTE);
      expect(start).toHaveBeenCalledTimes(tries);
      now += wait * MINUTE;
      await resumeTownSteps(env, undefined, now);
      expect(start).toHaveBeenCalledTimes(tries + 1);
    }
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
