import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { d1Binding, schemaDb } from './d1TestDb';
const start = vi.fn(async (_options: unknown) => {});
vi.mock('@cloudflare/containers', () => ({ getContainer: () => ({ start }), Container: class {} }));

import { resumeTownSteps, type Env } from '../index';

/** KAN-609. A ready town whose step failed gets it run again, a few times. */

const NOW = Date.parse('2026-12-16T12:00:00.000Z');
const HOUR = 60 * 60 * 1000;

function registry(status: string, stage: string | null, failedAt: string | null) {
  const db = schemaDb();
  db.exec(readFileSync(join(__dirname, '..', '..', 'migrations', '0135_kan610_places_admin.sql'), 'utf8')
    .match(/CREATE TABLE IF NOT EXISTS town_event[\s\S]*?;/)![0]);
  db.exec("INSERT OR IGNORE INTO country (country_code, name, status) VALUES ('ES', 'Spain', 'none')");
  db.prepare(
    `INSERT INTO place (place_id, country_code, name, place_kind, status, build_id, last_failure_stage, last_failed_at)
     VALUES ('town', 'ES', 'Town', 'town', ?, 'build-1', ?, ?)`,
  ).run(status, stage, failedAt);
  return { db, env: { REGISTRY_DB: d1Binding(db), BUILD_TRIGGER_SECRET: 's' } as unknown as Env };
}

const LONG_AGO = '2026-12-16T01:00:00.000Z';

describe('town steps retry', () => {
  beforeEach(() => start.mockClear());

  it('runs a ready town again, with its build and country', async () => {
    const { env } = registry('mapped', 'step_cafes_bakeries', LONG_AGO);
    await resumeTownSteps(env, undefined, NOW);
    await resumeTownSteps(env, undefined, NOW);
    expect(start).toHaveBeenCalledTimes(1);
    expect(start.mock.calls[0][0]).toMatchObject({
      envVars: { MODE: 'town-steps', TARGET: 'town', PLACE_BUILD_ID: 'build-1', PLACE_COUNTRY: 'ES', D1_INTERNAL: '1' },
    });
  });

  it('gives up after three tries', async () => {
    const { env } = registry('mapped', 'step_landmarks', LONG_AGO);
    for (let tick = 0; tick < 6; tick++) await resumeTownSteps(env, undefined, NOW + tick * 6 * HOUR);
    expect(start).toHaveBeenCalledTimes(3);
  });

  it.each([
    ['a town that is not ready', 'none', 'step_landmarks', LONG_AGO],
    ['a build that stopped before the steps', 'mapped', 'overture_extract_place', LONG_AGO],
    ['a failure an hour old', 'mapped', 'step_landmarks', '2026-12-16T11:00:00.000Z'],
    ['a town with no failure', 'mapped', null, null],
  ])('leaves %s alone', async (_label, status, stage, failedAt) => {
    const { env } = registry(status, stage, failedAt);
    await resumeTownSteps(env, undefined, NOW);
    expect(start).not.toHaveBeenCalled();
  });
});
