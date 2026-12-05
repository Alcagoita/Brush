import type { Env } from './index';
import { encodeGeohash } from './geohash';

/**
 * KAN-568 — the area assignment as a durable container job.
 *
 * Same shape as the landmark cleanup (KAN-461): a run holds a batch lock, its
 * scopes hold a lease each, the Container claims a few, checkpoints each in D1,
 * and exits; cron starts the next batch until none is claimable.
 *
 * A scope is one geohash-4 cell (~39 x 20 km). The Container reads the served
 * places in it by the indexed `geohash` range, never a countrywide scan.
 *
 * Two modes. A dry run decides and reports (R2) and writes no `area_id`. An
 * emit run replays one finished dry run's decisions, so what was reviewed is
 * exactly what is written.
 */
export const AREA_ASSIGN_BATCH_SIZE = 12;
export const AREA_ASSIGN_LEASE_MS = 25 * 60 * 1_000;
export const AREA_ASSIGN_LOCK_MS = 25 * 60 * 1_000;
export const AREA_ASSIGN_MAX_ATTEMPTS = 3;
export const AREA_ASSIGN_COUNTRIES = ['PT'] as const;
/**
 * The job code a container must run to be handed scopes; an older image gets
 * none. Bump with area_assign_job.JOB_VERSION whenever behaviour changes.
 */
export const AREA_ASSIGN_JOB_VERSION = 1;
/** Overture release ids look like `2026-10-21.0`. */
export const OVERTURE_RELEASE = /^\d{4}-\d{2}-\d{2}\.\d+$/;

export type AreaAssignMode = 'dry_run' | 'emit';

/** Where Portugal's served places can be: the mainland and the two islands. */
const PT_BOXES: ReadonlyArray<readonly [number, number, number, number]> = [
  [36.9, 42.2, -9.6, -6.1],     // mainland
  [32.5, 33.2, -17.4, -16.2],   // Madeira
  [36.8, 39.8, -31.4, -24.9],   // the Azores
];
/** Lisbon first, so the first batch is the one the owner can judge. */
const LISBON_FIRST = encodeGeohash(38.72, -9.14, 4);

/**
 * Every geohash-4 cell that touches a box. A cell is ~0.176 deg tall and
 * ~0.352 deg wide, so stepping under both finds each cell; the box's own far
 * edges are added so none is missed. An ocean cell is a scope that reads no
 * rows, which costs a few index reads.
 */
export function scopeKeysForBoxes(boxes: ReadonlyArray<readonly [number, number, number, number]>): string[] {
  const keys = new Set<string>();
  for (const [minLat, maxLat, minLng, maxLng] of boxes) {
    for (let lat = minLat; lat <= maxLat + 0.17; lat += 0.17) {
      for (let lng = minLng; lng <= maxLng + 0.34; lng += 0.34) {
        keys.add(encodeGeohash(Math.min(lat, maxLat), Math.min(lng, maxLng), 4));
      }
    }
  }
  return [...keys].sort((a, b) => (a === LISBON_FIRST ? -1 : b === LISBON_FIRST ? 1 : a.localeCompare(b)));
}

export type AreaAssignScope = { scopeKey: string; seq: number; reportKey: string | null };

function iso(at: number): string { return new Date(at).toISOString(); }

const CLAIMABLE = `
  run_id = ? AND attempts < ${AREA_ASSIGN_MAX_ATTEMPTS}
  AND (status = 'pending' OR (status = 'running' AND (lease_expires_at IS NULL OR lease_expires_at <= ?)))`;

export async function areaAssignCounts(env: Env, runId: string, now: number) {
  const row = await env.REGISTRY_DB.prepare(
    `SELECT COUNT(*) AS total,
       COALESCE(SUM(status = 'completed'), 0) AS completed,
       COALESCE(SUM(status = 'failed'), 0) AS failed,
       COALESCE(SUM(status = 'running'), 0) AS running,
       COALESCE(SUM(status = 'pending'), 0) AS pending,
       COALESCE(SUM(places), 0) AS places,
       COALESCE(SUM(assigned), 0) AS assigned,
       COALESCE(SUM(nearest), 0) AS nearest,
       COALESCE(SUM(left_empty), 0) AS left_empty,
       COALESCE(SUM(written), 0) AS written
     FROM area_assign_scope WHERE run_id = ?`,
  ).bind(runId).first<Record<string, number>>();
  const claimable = await env.REGISTRY_DB.prepare(
    `SELECT COUNT(*) AS claimable FROM area_assign_scope WHERE ${CLAIMABLE}`,
  ).bind(runId, iso(now)).first<{ claimable: number }>();
  return {
    total: row?.total ?? 0, completed: row?.completed ?? 0, failed: row?.failed ?? 0,
    running: row?.running ?? 0, pending: row?.pending ?? 0,
    places: row?.places ?? 0, assigned: row?.assigned ?? 0, nearest: row?.nearest ?? 0,
    leftEmpty: row?.left_empty ?? 0, written: row?.written ?? 0,
    claimable: claimable?.claimable ?? 0,
  };
}

/**
 * Start a run. A dry run seeds every cell of the country; an emit run seeds
 * only the completed cells of `sourceRunId` that have something to assign.
 * One run at a time per country.
 */
export const AREA_ASSIGN_TABLES = ['overture_poi', 'curated_poi', 'multibanco_poi'] as const;
export const AREA_ASSIGN_MAX_NEAREST_M = 1_000;
const GEOHASH_4 = /^[0-9b-hjkmnp-z]{4}$/;

export async function startAreaAssign(
  env: Env, options: {
    countryCode: string; mode: AreaAssignMode; sourceRunId?: string; release?: string; now: number;
    // A narrow follow-up pass (dry run only): a wider nearest-area radius, some tables, some cells.
    nearestMetres?: number; tables?: string[]; scopeKeys?: string[];
    // An emit run only: places the owner decided to leave without an area.
    excludeIds?: string[];
  },
) {
  const { countryCode, mode, now } = options;
  const narrow = options.nearestMetres !== undefined || options.tables !== undefined || options.scopeKeys !== undefined;
  if (narrow) {
    if (mode !== 'dry_run') return { error: 'a narrow pass is a dry run; an emit copies its source run' as string };
    if (options.nearestMetres !== undefined &&
        !(Number.isInteger(options.nearestMetres) && options.nearestMetres >= 1 && options.nearestMetres <= AREA_ASSIGN_MAX_NEAREST_M)) {
      return { error: `nearestMetres must be a whole number from 1 to ${AREA_ASSIGN_MAX_NEAREST_M}` as string };
    }
    if (options.tables !== undefined &&
        !(options.tables.length > 0 && options.tables.every(t => (AREA_ASSIGN_TABLES as readonly string[]).includes(t)))) {
      return { error: `tables must be some of ${AREA_ASSIGN_TABLES.join(', ')}` as string };
    }
    if (options.scopeKeys !== undefined &&
        !(options.scopeKeys.length > 0 && options.scopeKeys.length <= 200 && options.scopeKeys.every(k => GEOHASH_4.test(k)))) {
      return { error: 'scopeKeys must be 1 to 200 geohash-4 cells' as string };
    }
  }
  const busy = await env.REGISTRY_DB.prepare(
    "SELECT run_id FROM area_assign_run WHERE country_code = ? AND status = 'running'",
  ).bind(countryCode).first<{ run_id: string }>();
  if (busy) return { error: `run ${busy.run_id} is still running` as string };

  if (options.excludeIds !== undefined &&
      (mode !== 'emit' || !(options.excludeIds.length > 0 && options.excludeIds.length <= 100 &&
        options.excludeIds.every(id => id.length > 0 && id.length <= 100 && !/[\s,]/.test(id))))) {
    return { error: 'excludeIds is for an emit run: 1 to 100 ids' as string };
  }
  let release = options.release ?? '';
  if (mode === 'emit') {
    const source = await env.REGISTRY_DB.prepare(
      'SELECT status, mode, country_code, release FROM area_assign_run WHERE run_id = ?',
    ).bind(options.sourceRunId ?? '').first<{ status: string; mode: string; country_code: string; release: string }>();
    if (!source || source.mode !== 'dry_run' || source.status !== 'done' || source.country_code !== countryCode) {
      return { error: 'sourceRunId must be a finished dry run of this country' as string };
    }
    release = source.release; // an emit never picks its own release: it applies what was reviewed
  } else if (!OVERTURE_RELEASE.test(release)) {
    return { error: 'release must look like 2026-10-21.0' as string };
  }

  const runId = crypto.randomUUID();
  // The run and its scopes in one D1 batch (one transaction): cron can never see a
  // running run with no scopes and finalize it.
  const statements = [env.REGISTRY_DB.prepare(
    `INSERT INTO area_assign_run (run_id, country_code, mode, source_run_id, release, status, started_at, nearest_m, tables, exclude_ids)
     VALUES (?, ?, ?, ?, ?, 'running', ?, ?, ?, ?)`,
  ).bind(runId, countryCode, mode, mode === 'emit' ? options.sourceRunId : null, release, iso(now),
    options.nearestMetres ?? null, options.tables ? options.tables.join(',') : null,
    options.excludeIds ? options.excludeIds.join(',') : null)];
  if (mode === 'dry_run') {
    (options.scopeKeys ? [...new Set(options.scopeKeys)] : scopeKeysForBoxes(PT_BOXES)).forEach((key, index) => statements.push(env.REGISTRY_DB.prepare(
      `INSERT INTO area_assign_scope (run_id, scope_key, seq, status) VALUES (?, ?, ?, 'pending')`,
    ).bind(runId, key, index)));
  } else {
    statements.push(env.REGISTRY_DB.prepare(
      `INSERT INTO area_assign_scope (run_id, scope_key, seq, status, report_r2_key)
       SELECT ?, scope_key, seq, 'pending', report_r2_key FROM area_assign_scope
       WHERE run_id = ? AND status = 'completed' AND assigned > 0
         AND scope_key NOT IN (
           SELECT s.scope_key FROM area_assign_scope s JOIN area_assign_run r ON r.run_id = s.run_id
           WHERE r.mode = 'emit' AND r.source_run_id = ? AND s.status = 'completed')
       ORDER BY seq`,
    ).bind(runId, options.sourceRunId, options.sourceRunId));
  }
  try {
    await env.REGISTRY_DB.batch(statements);
  } catch (error) {
    if (String(error).includes('UNIQUE')) return { error: 'another area run is already running for this country' as string };
    throw error;
  }
  const counts = await areaAssignCounts(env, runId, now);
  if (counts.total === 0) {
    await env.REGISTRY_DB.prepare(
      "UPDATE area_assign_run SET status = 'done', completed_at = ?, last_error = 'nothing to do' WHERE run_id = ?",
    ).bind(iso(now), runId).run();
    return { runId, started: false, counts };
  }
  return { runId, started: true, counts };
}

export async function claimAreaAssignBatch(
  env: Env, options: { runId: string; workerId: string; now: number; batchSize: number; jobVersion: number },
): Promise<{ locked: boolean; mode: AreaAssignMode | null; sourceRunId: string | null; release: string | null; nearestMetres: number | null; tables: string[] | null; excludeIds: string[] | null; scopes: AreaAssignScope[]; refused?: string }> {
  const { runId, workerId, now } = options;
  const none = { locked: false, mode: null, sourceRunId: null, release: null, nearestMetres: null, tables: null, excludeIds: null, scopes: [] as AreaAssignScope[] };
  if (!(options.jobVersion >= AREA_ASSIGN_JOB_VERSION)) {
    const refused = `container job version ${options.jobVersion || 'none'} is older than ${AREA_ASSIGN_JOB_VERSION}`;
    await env.REGISTRY_DB.prepare('UPDATE area_assign_run SET last_error = ? WHERE run_id = ?').bind(refused, runId).run();
    return { ...none, refused };
  }
  const lockUntil = iso(now + AREA_ASSIGN_LOCK_MS);
  const leaseUntil = iso(now + AREA_ASSIGN_LEASE_MS);
  const batchSize = Math.min(Math.max(options.batchSize, 1), AREA_ASSIGN_BATCH_SIZE);
  const lock = await env.REGISTRY_DB.prepare(
    `UPDATE area_assign_run SET batch_worker_id = ?, batch_lease_expires_at = ?
     WHERE run_id = ? AND status = 'running' AND cancel_requested = 0
       AND (batch_lease_expires_at IS NULL OR batch_lease_expires_at <= ? OR batch_worker_id = ?)`,
  ).bind(workerId, lockUntil, runId, iso(now), workerId).run();
  if (lock.meta.changes !== 1) return none;
  const run = await env.REGISTRY_DB.prepare('SELECT mode, source_run_id, release, nearest_m, tables, exclude_ids FROM area_assign_run WHERE run_id = ?')
    .bind(runId).first<{ mode: AreaAssignMode; source_run_id: string | null; release: string; nearest_m: number | null; tables: string | null; exclude_ids: string | null }>();

  // The same worker asking again (its first answer was lost) gets the scopes it already holds
  // back, not a second batch and not an empty one that would leave them leased for 25 minutes.
  const held = await env.REGISTRY_DB.prepare(
    "SELECT COUNT(*) AS n FROM area_assign_scope WHERE run_id = ? AND worker_id = ? AND status = 'running'",
  ).bind(runId, workerId).first<{ n: number }>();
  if (!held?.n) {
    await env.REGISTRY_DB.prepare(
      `UPDATE area_assign_scope SET status = 'running', worker_id = ?, lease_expires_at = ?,
         attempts = attempts + CASE WHEN status = 'running' THEN 1 ELSE 0 END
       WHERE run_id = ? AND scope_key IN (
         SELECT scope_key FROM area_assign_scope WHERE ${CLAIMABLE} ORDER BY seq LIMIT ?
       )`,
    ).bind(workerId, leaseUntil, runId, runId, iso(now), batchSize).run();
  }
  // An emit run replays the report the dry run's accepted completion recorded.
  const claimed = await env.REGISTRY_DB.prepare(
    `SELECT s.scope_key, s.seq,
            (SELECT r.report_r2_key FROM area_assign_scope r
              WHERE r.run_id = ? AND r.scope_key = s.scope_key AND r.status = 'completed') AS report_key
     FROM area_assign_scope s
     WHERE s.run_id = ? AND s.worker_id = ? AND s.status = 'running' ORDER BY s.seq`,
  ).bind(run?.source_run_id ?? '', runId, workerId).all<{ scope_key: string; seq: number; report_key: string | null }>();
  return {
    locked: true, mode: run?.mode ?? null, sourceRunId: run?.source_run_id ?? null, release: run?.release ?? null,
    nearestMetres: run?.nearest_m ?? null, tables: run?.tables ? run.tables.split(',') : null,
    excludeIds: run?.exclude_ids ? run.exclude_ids.split(',') : null,
    scopes: (claimed.results ?? []).map(s => ({ scopeKey: s.scope_key, seq: s.seq, reportKey: s.report_key })),
  };
}

export async function completeAreaAssignScope(env: Env, options: {
  runId: string; scopeKey: string; workerId: string; now: number;
  places: number; assigned: number; nearest: number; leftEmpty: number; written: number; areas: number;
  reportR2Key: string | null;
}): Promise<boolean> {
  const result = await env.REGISTRY_DB.prepare(
    `UPDATE area_assign_scope SET status = 'completed', completed_at = ?, worker_id = NULL,
       lease_expires_at = NULL, places = ?, assigned = ?, nearest = ?, left_empty = ?, written = ?, areas = ?,
       report_r2_key = COALESCE(?, report_r2_key), last_error = NULL
     WHERE run_id = ? AND scope_key = ? AND worker_id = ? AND status = 'running'`,
  ).bind(iso(options.now), options.places, options.assigned, options.nearest, options.leftEmpty, options.written,
    options.areas, options.reportR2Key, options.runId, options.scopeKey, options.workerId).run();
  if (result.meta.changes === 1) {
    // Progress renews the batch: a container that goes silent loses its lock and its
    // scopes 25 minutes after its LAST scope, not after the first one it claimed.
    const until = iso(options.now + AREA_ASSIGN_LEASE_MS);
    await env.REGISTRY_DB.batch([
      env.REGISTRY_DB.prepare('UPDATE area_assign_run SET batch_lease_expires_at = ? WHERE run_id = ? AND batch_worker_id = ?')
        .bind(until, options.runId, options.workerId),
      env.REGISTRY_DB.prepare(
        "UPDATE area_assign_scope SET lease_expires_at = ? WHERE run_id = ? AND worker_id = ? AND status = 'running'",
      ).bind(until, options.runId, options.workerId),
    ]);
    return true;
  }
  // The same completion, retried because its response was lost: already recorded.
  const done = await env.REGISTRY_DB.prepare(
    `SELECT 1 AS ok FROM area_assign_scope WHERE run_id = ? AND scope_key = ? AND status = 'completed'
       AND places = ? AND assigned = ? AND written = ?`,
  ).bind(options.runId, options.scopeKey, options.places, options.assigned, options.written).first<{ ok: number }>();
  return done?.ok === 1;
}

export async function failAreaAssignScope(env: Env, options: {
  runId: string; scopeKey: string; workerId: string; error: string;
}): Promise<boolean> {
  const result = await env.REGISTRY_DB.prepare(
    `UPDATE area_assign_scope SET attempts = attempts + 1,
       status = CASE WHEN attempts + 1 >= ${AREA_ASSIGN_MAX_ATTEMPTS} THEN 'failed' ELSE 'pending' END,
       worker_id = NULL, lease_expires_at = NULL, last_error = ?
     WHERE run_id = ? AND scope_key = ? AND worker_id = ? AND status = 'running'`,
  ).bind(options.error.slice(0, 1_000), options.runId, options.scopeKey, options.workerId).run();
  return result.meta.changes === 1;
}

/** A scope at its attempt limit with an expired lease is claimable by nobody: park it so the run can end. */
export async function parkExhaustedAreaAssignScopes(env: Env, runId: string, now: number): Promise<void> {
  await env.REGISTRY_DB.prepare(
    `UPDATE area_assign_scope SET status = 'failed', worker_id = NULL, lease_expires_at = NULL,
       last_error = COALESCE(last_error, 'lease expired ${AREA_ASSIGN_MAX_ATTEMPTS} times')
     WHERE run_id = ? AND status = 'running' AND attempts >= ${AREA_ASSIGN_MAX_ATTEMPTS}
       AND (lease_expires_at IS NULL OR lease_expires_at <= ?)`,
  ).bind(runId, iso(now)).run();
}

export async function releaseAreaAssignBatch(env: Env, options: { runId: string; workerId: string; now: number }) {
  await env.REGISTRY_DB.prepare(
    // A scope already at its attempt limit is failed, not pending: nothing would ever claim it again.
    `UPDATE area_assign_scope SET worker_id = NULL, lease_expires_at = NULL,
       status = CASE WHEN attempts >= ${AREA_ASSIGN_MAX_ATTEMPTS} THEN 'failed' ELSE 'pending' END,
       last_error = CASE WHEN attempts >= ${AREA_ASSIGN_MAX_ATTEMPTS}
         THEN COALESCE(last_error, 'lease expired ${AREA_ASSIGN_MAX_ATTEMPTS} times') ELSE last_error END
     WHERE run_id = ? AND worker_id = ? AND status = 'running'`,
  ).bind(options.runId, options.workerId).run();
  await env.REGISTRY_DB.prepare(
    `UPDATE area_assign_run SET batch_worker_id = NULL, batch_lease_expires_at = NULL
     WHERE run_id = ? AND batch_worker_id = ?`,
  ).bind(options.runId, options.workerId).run();
  await parkExhaustedAreaAssignScopes(env, options.runId, options.now);
  const counts = await areaAssignCounts(env, options.runId, options.now);
  if (counts.claimable > 0 || counts.running > 0) return { finalized: false, counts };
  // The final update re-checks inside the statement, and does not take a lock another worker holds.
  const done = await env.REGISTRY_DB.prepare(
    `UPDATE area_assign_run SET status = 'done', completed_at = ?, batch_worker_id = NULL,
       batch_lease_expires_at = NULL, last_error = CASE WHEN ? > 0 THEN ? ELSE NULL END
     WHERE run_id = ? AND status = 'running'
       AND (batch_worker_id IS NULL OR batch_worker_id = ? OR batch_lease_expires_at <= ?)
       AND NOT EXISTS (SELECT 1 FROM area_assign_scope WHERE run_id = ? AND status IN ('pending', 'running'))`,
  ).bind(iso(options.now), counts.failed, counts.failed ? `${counts.failed} scope(s) failed` : null, options.runId,
    options.workerId, iso(options.now), options.runId).run();
  return { finalized: done.meta.changes === 1, counts };
}

/** Runs cron should start a batch for: running, not cancelled, no live batch lock. */
export async function areaAssignRunsAwaitingBatch(env: Env, now: number) {
  const rows = await env.REGISTRY_DB.prepare(
    `SELECT run_id FROM area_assign_run
     WHERE status = 'running' AND cancel_requested = 0
       AND (batch_lease_expires_at IS NULL OR batch_lease_expires_at <= ?)`,
  ).bind(iso(now)).all<{ run_id: string }>();
  return rows.results ?? [];
}

export async function areaAssignStatus(env: Env, runId: string, now: number) {
  const run = await env.REGISTRY_DB.prepare('SELECT * FROM area_assign_run WHERE run_id = ?')
    .bind(runId).first<Record<string, unknown>>();
  if (!run) return null;
  const failed = await env.REGISTRY_DB.prepare(
    `SELECT scope_key, last_error FROM area_assign_scope WHERE run_id = ? AND status = 'failed' ORDER BY seq`,
  ).bind(runId).all<Record<string, unknown>>();
  // The scopes with the most places left without an area: where to look first.
  const emptiest = await env.REGISTRY_DB.prepare(
    `SELECT scope_key, places, assigned, nearest, left_empty FROM area_assign_scope
     WHERE run_id = ? AND status = 'completed' AND left_empty > 0 ORDER BY left_empty DESC LIMIT 10`,
  ).bind(runId).all<Record<string, unknown>>();
  return { ...run, counts: await areaAssignCounts(env, runId, now), failed: failed.results ?? [], emptiest: emptiest.results ?? [] };
}

export async function cancelAreaAssign(env: Env, runId: string, now: number): Promise<boolean> {
  const result = await env.REGISTRY_DB.prepare(
    `UPDATE area_assign_run SET status = 'failed', cancel_requested = 1, completed_at = ?,
       batch_worker_id = NULL, batch_lease_expires_at = NULL, last_error = 'cancelled by operator'
     WHERE run_id = ? AND status = 'running'`,
  ).bind(iso(now), runId).run();
  if (result.meta.changes !== 1) return false;
  await env.REGISTRY_DB.prepare(
    `UPDATE area_assign_scope SET status = 'pending', worker_id = NULL, lease_expires_at = NULL
     WHERE run_id = ? AND status = 'running'`,
  ).bind(runId).run();
  return true;
}
