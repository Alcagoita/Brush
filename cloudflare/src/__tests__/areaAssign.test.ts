import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { d1Binding, schemaDb } from './d1TestDb';

const { mockStart } = vi.hoisted(() => ({ mockStart: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@cloudflare/containers', () => ({
  getContainer: () => ({ start: mockStart }),
  Container: class {},
}));

import worker, { type Env } from '../index';
import { AREA_ASSIGN_JOB_VERSION as V } from '../areaAssign';

type ApiBody = {
  runId: string; started: boolean; status: string; refused: string | null; locked: boolean;
  mode: string | null; sourceRunId: string | null; release: string | null;
  nearestMetres: number | null; tables: string[] | null; excludeIds: string[] | null;
  counts: { total: number; pending: number; running: number; failed: number };
  scopes: Array<{ scopeKey: string; seq: number; reportKey: string | null }>;
  emptiest: unknown[]; failed: Array<{ scope_key: string }>;
};

const envFor = (db: DatabaseSync) =>
  ({ BUILD_TRIGGER_SECRET: 'secret', REGISTRY_DB: d1Binding(db), EXTRACTION_CONTAINER: {} } as unknown as Env);
const CTX = { waitUntil(_p: Promise<unknown>) {}, passThroughOnException() {} } as unknown as ExecutionContext;
const post = (path: string, body: unknown, secret = 'secret') => new Request(`https://poi-api.test${path}`, {
  method: 'POST', headers: { 'X-Build-Secret': secret, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
const call = async (env: Env, request: Request) => {
  const response = await worker.fetch(request, env, CTX);
  return { status: response.status, body: await response.json<ApiBody>() };
};
const start = (env: Env, body: Record<string, unknown>) => call(env, post('/internal/area-assign/start', { countryCode: 'PT', ...body }));
const claim = (env: Env, runId: string, extra: Record<string, unknown> = {}) =>
  call(env, post('/internal/area-assign/claim', { runId, workerId: 'w1', batchSize: 10, jobVersion: V, ...extra }));
const complete = (env: Env, runId: string, scopeKey: string, assigned: number) =>
  call(env, post('/internal/area-assign/scope-result', {
    runId, workerId: 'w1', scopeKey, status: 'completed', places: assigned + 1, assigned, nearest: 0, leftEmpty: 1,
    written: 0, areas: 1, reportR2Key: `reviews/x/${scopeKey}.json.gz`,
  }));
const release = (env: Env, runId: string) => call(env, post('/internal/area-assign/batch-release', { runId, workerId: 'w1' }));

async function finishDryRun(env: Env, assignedFor: (key: string) => number = () => 5) {
  const started = await start(env, { mode: 'dry_run', release: '2026-10-21.0' });
  const runId = started.body.runId as string;
  for (;;) {
    const batch = await claim(env, runId);
    if (batch.body.scopes.length === 0) break;
    for (const scope of batch.body.scopes) await complete(env, runId, scope.scopeKey, assignedFor(scope.scopeKey));
    await release(env, runId);
  }
  return runId;
}

beforeEach(() => mockStart.mockClear());

describe('KAN-568 area assignment job', () => {
  it('seeds one scope per geohash-4 cell and starts the container', async () => {
    const env = envFor(schemaDb());
    const started = await start(env, { mode: 'dry_run', release: '2026-10-21.0' });
    expect(started.status).toBe(200);
    expect(started.body.started).toBe(true);
    expect(started.body.counts.total).toBeGreaterThan(50);
    expect(mockStart).toHaveBeenCalledTimes(1);
  });

  it('rejects bad input and a second run while one is running', async () => {
    const env = envFor(schemaDb());
    expect((await start(env, { mode: 'dry_run', release: 'latest' })).status).toBe(409);
    expect((await start(env, { mode: 'nope', release: '2026-10-21.0' })).status).toBe(400);
    expect((await start(env, { countryCode: 'ES', mode: 'dry_run', release: '2026-10-21.0' })).status).toBe(400);
    expect((await start(env, { mode: 'dry_run', release: '2026-10-21.0' })).status).toBe(200);
    expect((await start(env, { mode: 'dry_run', release: '2026-10-21.0' })).status).toBe(409);
  });

  it('refuses a container job older than the version gate', async () => {
    const env = envFor(schemaDb());
    const runId = (await start(env, { mode: 'dry_run', release: '2026-10-21.0' })).body.runId;
    const refused = await claim(env, runId, { jobVersion: 0 });
    expect(refused.body.refused).toMatch(/older/);
    expect(refused.body.scopes).toEqual([]);
  });

  it('claims at most the batch size and gives a second worker nothing while the lock holds', async () => {
    const env = envFor(schemaDb());
    const runId = (await start(env, { mode: 'dry_run', release: '2026-10-21.0' })).body.runId;
    const first = await claim(env, runId, { batchSize: 99 });
    expect(first.body.locked).toBe(true);
    expect(first.body.scopes).toHaveLength(12);
    expect(first.body.mode).toBe('dry_run');
    const other = await call(env, post('/internal/area-assign/claim', { runId, workerId: 'w2', batchSize: 4, jobVersion: V }));
    expect(other.body.locked).toBe(false);
  });

  it('a dry run finishes once every scope is completed, and reports the emptiest scopes', async () => {
    const env = envFor(schemaDb());
    const runId = await finishDryRun(env);
    const status = await call(env, new Request(`https://poi-api.test/internal/area-assign/status?runId=${runId}`, { headers: { 'X-Build-Secret': 'secret' } }));
    expect(status.body.status).toBe('done');
    expect(status.body.counts.pending).toBe(0);
    expect(status.body.emptiest.length).toBeGreaterThan(0);
  });

  it('a scope that fails three times is parked and the run still finishes', async () => {
    const env = envFor(schemaDb());
    const runId = (await start(env, { mode: 'dry_run', release: '2026-10-21.0' })).body.runId;
    let first: string | null = null;
    for (let guard = 0; guard < 200; guard += 1) {
      const batch = await claim(env, runId);
      if (batch.body.scopes.length === 0) break;
      for (const scope of batch.body.scopes) {
        first ??= scope.scopeKey;
        if (scope.scopeKey === first) {
          await call(env, post('/internal/area-assign/scope-result', { runId, workerId: 'w1', scopeKey: scope.scopeKey, status: 'failed', error: 'boom' }));
        } else await complete(env, runId, scope.scopeKey, 1);
      }
      await release(env, runId);
    }
    const status = await call(env, new Request(`https://poi-api.test/internal/area-assign/status?runId=${runId}`, { headers: { 'X-Build-Secret': 'secret' } }));
    expect(status.body.status).toBe('done');
    expect(status.body.counts.failed).toBe(1);
    expect(status.body.failed[0].scope_key).toBe(first);
  });

  it('an emit run needs a finished dry run and seeds only scopes with something to assign, on the reviewed release', async () => {
    const env = envFor(schemaDb());
    expect((await start(env, { mode: 'emit', sourceRunId: 'nope' })).status).toBe(409);
    let only: string | null = null;
    const dry = await finishDryRun(env, key => { only ??= key; return key === only ? 7 : 0; });
    const emit = await start(env, { mode: 'emit', sourceRunId: dry, release: '2030-01-01.0' });
    expect(emit.status).toBe(200);
    expect(emit.body.counts.total).toBe(1);
    const batch = await claim(env, emit.body.runId);
    expect(batch.body.mode).toBe('emit');
    expect(batch.body.sourceRunId).toBe(dry);
    expect(batch.body.release).toBe('2026-10-21.0'); // the dry run's, not the one sent with the emit
  });

  it('a finished scope renews the batch lock and the leases of the scopes still to do', async () => {
    const db = schemaDb();
    const env = envFor(db);
    const runId = (await start(env, { mode: 'dry_run', release: '2026-10-21.0' })).body.runId;
    const batch = await claim(env, runId, { batchSize: 99 });
    const lockBefore = (db.prepare('SELECT batch_lease_expires_at AS t FROM area_assign_run WHERE run_id = ?').get(runId) as { t: string }).t;
    await new Promise(resolve => setTimeout(resolve, 20));
    await complete(env, runId, batch.body.scopes[0].scopeKey, 1);
    const lockAfter = (db.prepare('SELECT batch_lease_expires_at AS t FROM area_assign_run WHERE run_id = ?').get(runId) as { t: string }).t;
    expect(lockAfter > lockBefore).toBe(true);
    const leases = db.prepare("SELECT DISTINCT lease_expires_at AS t FROM area_assign_scope WHERE run_id = ? AND status = 'running'").all(runId) as Array<{ t: string }>;
    expect(leases).toHaveLength(1);
    expect(leases[0].t).toBe(lockAfter);
  });

  it('a narrow pass: only the named cells, tables and radius, capped at one kilometre', async () => {
    const env = envFor(schemaDb());
    expect((await start(env, { mode: 'dry_run', release: '2026-10-21.0', nearestMetres: 10000 })).status).toBe(409);
    expect((await start(env, { mode: 'dry_run', release: '2026-10-21.0', tables: ['poi'] })).status).toBe(409);
    expect((await start(env, { mode: 'dry_run', release: '2026-10-21.0', scopeKeys: ['not-a-cell'] })).status).toBe(409);
    expect((await start(env, { mode: 'emit', sourceRunId: 'x', nearestMetres: 500 })).status).toBe(409);
    const started = await start(env, { mode: 'dry_run', release: '2026-10-21.0', nearestMetres: 1000, tables: ['overture_poi'], scopeKeys: ['eycs', 'eyck', 'eycs'] });
    expect(started.status).toBe(200);
    expect(started.body.counts.total).toBe(2);
    const batch = await claim(env, started.body.runId);
    expect(batch.body.nearestMetres).toBe(1000);
    expect(batch.body.tables).toEqual(['overture_poi']);
    expect(batch.body.scopes.map(s => s.scopeKey).sort()).toEqual(['eyck', 'eycs']);
  });

  it('an emit can skip named places, and only an emit can', async () => {
    const env = envFor(schemaDb());
    expect((await start(env, { mode: 'dry_run', release: '2026-10-21.0', excludeIds: ['a'] })).status).toBe(409);
    const dry = await finishDryRun(env, key => (key === 'eycs' ? 1 : 0));
    expect((await start(env, { mode: 'emit', sourceRunId: dry, excludeIds: [] })).status).toBe(409);
    expect((await start(env, { mode: 'emit', sourceRunId: dry, excludeIds: ['has space'] })).status).toBe(409);
    const emit = await start(env, { mode: 'emit', sourceRunId: dry, excludeIds: ['id-1', 'id-2'] });
    expect(emit.status).toBe(200);
    const batch = await claim(env, emit.body.runId);
    expect(batch.body.excludeIds).toEqual(['id-1', 'id-2']);
  });

  it('a normal run carries no narrow options', async () => {
    const env = envFor(schemaDb());
    const runId = (await start(env, { mode: 'dry_run', release: '2026-10-21.0' })).body.runId;
    const batch = await claim(env, runId);
    expect(batch.body.nearestMetres).toBeNull();
    expect(batch.body.tables).toBeNull();
  });

  it('the same worker asking again gets its own scopes back, not an empty batch or a second one', async () => {
    const env = envFor(schemaDb());
    const runId = (await start(env, { mode: 'dry_run', release: '2026-10-21.0' })).body.runId;
    const first = await claim(env, runId);
    const again = await claim(env, runId);
    expect(again.body.locked).toBe(true);
    expect(again.body.scopes.map(s => s.scopeKey)).toEqual(first.body.scopes.map(s => s.scopeKey));
  });

  it('releasing a scope that has used all its attempts fails it, so the run can still finish', async () => {
    const db = schemaDb();
    const env = envFor(db);
    const runId = (await start(env, { mode: 'dry_run', release: '2026-10-21.0', scopeKeys: ['eyck'] })).body.runId;
    await claim(env, runId);
    db.prepare("UPDATE area_assign_scope SET attempts = 3 WHERE run_id = ?").run(runId);
    await release(env, runId);
    const row = db.prepare('SELECT status FROM area_assign_scope WHERE run_id = ?').get(runId) as { status: string };
    expect(row.status).toBe('failed');
    const run = db.prepare('SELECT status FROM area_assign_run WHERE run_id = ?').get(runId) as { status: string };
    expect(run.status).toBe('done');
  });

  it('an emit claim carries the report each scope was completed with', async () => {
    const env = envFor(schemaDb());
    const dry = await finishDryRun(env, key => (key === 'eycs' ? 1 : 0));
    const emit = await start(env, { mode: 'emit', sourceRunId: dry });
    const batch = await claim(env, emit.body.runId);
    expect(batch.body.scopes).toEqual([{ scopeKey: 'eycs', seq: expect.any(Number), reportKey: 'reviews/x/eycs.json.gz' }]);
  });

  it('cancel stops further claims', async () => {
    const env = envFor(schemaDb());
    const runId = (await start(env, { mode: 'dry_run', release: '2026-10-21.0' })).body.runId;
    expect((await call(env, post('/internal/area-assign/cancel', { runId }))).status).toBe(200);
    expect((await claim(env, runId)).body.locked).toBe(false);
  });

  it('refuses a caller without the internal secret', async () => {
    const env = envFor(schemaDb());
    const response = await worker.fetch(post('/internal/area-assign/start', { countryCode: 'PT', mode: 'dry_run' }, 'wrong'), env, CTX);
    expect(response.status).toBeGreaterThanOrEqual(401);
  });
});
