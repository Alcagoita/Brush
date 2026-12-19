/**
 * KAN-609 — the waiting line for town builds (owner, 2026-12-17).
 *
 * Overture first: every new town gets its Overture places before any town gets
 * OpenStreetMap. OpenStreetMap runs one town at a time, and steps aside while a
 * new town is waiting. Kept in `town_event` rows:
 *   building:<place>              a build holding a container
 *   build-wait:<place>:<lat>:<lng> a town waiting for one
 *   steps-running:<place>         the one town getting OpenStreetMap
 */
/** `max_instances` of the container (wrangler.jsonc). */
export const MAX_TOWN_BUILDS = 3;
/** A row older than this belongs to a container that died without reporting. */
const BUILD_STALE_MS = 30 * 60 * 1000;
const STEPS_STALE_MS = 60 * 60 * 1000;

/**
 * The country and region imports run only at night, Portugal time (owner,
 * 2026-12-17). `extraction/area_import.py` holds the same hours.
 */
export function isImportNight(now: number): boolean {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', hourCycle: 'h23' })
    .format(now));
  return hour >= 23 || hour < 6;
}

const since = (now: number, ms: number) => new Date(now - ms).toISOString();

async function count(db: D1Database, like: string, after: string): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS n FROM town_event WHERE event_id LIKE ? AND sent_at > ?')
    .bind(like, after).first<{ n: number }>();
  return row?.n ?? 0;
}

export function stepsRunning(db: D1Database, now: number): Promise<boolean> {
  return count(db, 'steps-running:%', since(now, STEPS_STALE_MS)).then(n => n > 0);
}

/** Whether a new town is being built or waiting to be. */
export async function buildsPending(db: D1Database, now: number): Promise<boolean> {
  return (await count(db, 'building:%', since(now, BUILD_STALE_MS))) > 0
    || (await count(db, 'build-wait:%', '')) > 0;
}

export async function queueBuild(db: D1Database, placeId: string, lat: string, lng: string, now: number): Promise<void> {
  await db.prepare('DELETE FROM town_event WHERE event_id = ?').bind(`building:${placeId}`).run();
  await db.prepare('INSERT OR IGNORE INTO town_event (event_id, sent_at) VALUES (?, ?)')
    .bind(`build-wait:${placeId}:${lat}:${lng}`, new Date(now).toISOString()).run();
}

/**
 * Takes a container for this town, or puts it in the line. True: start it now.
 * The count and the claim are one statement, so two towns arriving together
 * cannot both take the last container.
 */
export async function claimBuild(db: D1Database, placeId: string, lat: string, lng: string, now: number): Promise<boolean> {
  const claimed = await db.prepare(
    `INSERT OR REPLACE INTO town_event (event_id, sent_at)
     SELECT ?1, ?2 WHERE
       (SELECT COUNT(*) FROM town_event WHERE event_id LIKE 'building:%' AND sent_at > ?3 AND event_id != ?1)
       + (SELECT COUNT(*) FROM town_event WHERE event_id LIKE 'steps-running:%' AND sent_at > ?4) < ?5`,
  ).bind(`building:${placeId}`, new Date(now).toISOString(), since(now, BUILD_STALE_MS), since(now, STEPS_STALE_MS),
    MAX_TOWN_BUILDS).run();
  if (claimed.meta.changes >= 1) return true;
  await queueBuild(db, placeId, lat, lng, now);
  return false;
}

/**
 * KAN-609: the one town getting OpenStreetMap. Taken only if no other town
 * holds it, in one statement. True: this town has it.
 */
export async function claimSteps(db: D1Database, placeId: string, now: number): Promise<boolean> {
  const claimed = await db.prepare(
    `INSERT OR REPLACE INTO town_event (event_id, sent_at)
     SELECT ?1, ?2 WHERE NOT EXISTS (
       SELECT 1 FROM town_event WHERE event_id LIKE 'steps-running:%' AND sent_at > ?3)`,
  ).bind(`steps-running:${placeId}`, new Date(now).toISOString(), since(now, STEPS_STALE_MS)).run();
  return claimed.meta.changes >= 1;
}

/** The town waiting longest. It stays in line until `leaveLine`. */
export async function nextWaiting(db: D1Database): Promise<{ eventId: string; placeId: string; lat: string; lng: string } | null> {
  const row = await db.prepare(
    "SELECT event_id FROM town_event WHERE event_id LIKE 'build-wait:%' ORDER BY sent_at LIMIT 1",
  ).first<{ event_id: string }>();
  if (!row) return null;
  const [, placeId, lat, lng] = row.event_id.split(':');
  return { eventId: row.event_id, placeId, lat, lng };
}

/** Takes a town off the line. False: another dispatch took it first. */
export async function leaveLine(db: D1Database, eventId: string): Promise<boolean> {
  const taken = await db.prepare('DELETE FROM town_event WHERE event_id = ?').bind(eventId).run();
  return taken.meta.changes === 1;
}

/** A build ended, well or badly. */
export async function releaseBuild(db: D1Database, placeId: string): Promise<void> {
  await db.prepare('DELETE FROM town_event WHERE event_id = ?').bind(`building:${placeId}`).run();
}

export async function releaseSteps(db: D1Database, placeId: string): Promise<void> {
  await db.prepare('DELETE FROM town_event WHERE event_id = ?').bind(`steps-running:${placeId}`).run();
}

/** A pause for a new town is not a try: the newest retry row goes. */
export async function pauseSteps(db: D1Database, placeId: string): Promise<void> {
  await db.prepare(
    `DELETE FROM town_event WHERE event_id = (
       SELECT event_id FROM town_event WHERE event_id LIKE ? ORDER BY sent_at DESC LIMIT 1)`,
  ).bind(`step-retry:${placeId}:%`).run();
  await releaseSteps(db, placeId);
}
