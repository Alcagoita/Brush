/**
 * KAN-610. The owner's places page, `brushaway.app/places-admin`: what the
 * registry serves, by country and by town, and what needs the owner — new
 * towns, the big shopping centres in them, towns whose build stopped.
 *
 * The page is a static page on the website. Its data comes from here, through
 * the Worker route `brushaway.app/places-admin/api/*`, behind the same
 * Cloudflare Access login as the review page (`index.ts` checks the login).
 *
 * BIG CENTRES
 *
 * A centre's places are the ones inside its outline (`venueInventory.ts`),
 * never a radius. Outlines exist today only where `footprints.json` has them;
 * KAN-609 brings them for new towns. A centre is big at `big_centre_min`
 * places inside (20 unless the owner changes it), and stops being work when
 * the owner marks it done or its store list is added. A town with such a
 * centre is not completed and stays in "Needs you"; any other new town leaves
 * when the owner removes it, one town at a time (KAN-618).
 */
import { insideRings, listVenues, queryVenueUnits, type Venue } from './venueInventory';
import { DAILY_TOWN_CAP, MONTHLY_CALL_CAP } from './townPlaces';
import { renderHtml, type OwnerEmail } from './ownerEmail';

export const PAGE_URL = 'https://brushaway.app/places-admin';
const DEFAULT_BIG_CENTRE_MIN = 20;
const ERROR_MAX = 300;

export interface GoogleUsage {
  month: string; calls: number; townsToday: number; byTown: Record<string, number>;
}

export interface PlacesAdminEnv {
  REGISTRY_DB: D1Database;
  /** Cloudflare Email Service binding (`send_email`), no fixed recipient. */
  EMAIL?: { send(message: { from: string | { email: string; name: string }; to: string; subject: string; text: string; html?: string }): Promise<unknown> };
  /** The owner's verified destination address. A secret, never in the repo. */
  OWNER_EMAIL?: string;
}

interface TownRow {
  place_id: string; name: string; country_code: string | null; status: string;
  mapped_at: string | null; min_lat: number | null; max_lat: number | null;
  min_lng: number | null; max_lng: number | null;
  last_failure_stage: string | null; last_failure_error: string | null; last_failed_at: string | null;
  source: string | null; rows_loaded: number | null;
}

export interface Centre { id: string; name: string; places: number }

export interface Town {
  id: string; name: string; countryCode: string | null; builtAt: string | null;
  /** Places the town's own build loaded; null for a town that came with its country. */
  places: number | null;
  steps: {
    state: 'ready' | 'building' | 'stopped'; label: string; stoppedAt: string | null; error: string | null; failedAt: string | null;
    /** KAN-609: the steps that have finished, in order. */
    finished: { step: string; name: string; at: string; note: string | null }[];
  };
  googleCalls: number;
  /** KAN-618: big centres still waiting for the owner; any means not completed. */
  centres: Centre[];
}

/** KAN-609: a town's steps in the order `extraction/town_steps.py` runs them. */
export const TOWN_STEPS: [step: string, name: string][] = [
  ['cafes_bakeries', 'Cafés and bakeries'],
  ['atms_banks', 'ATMs and banks'],
  ['landmarks', 'Landmarks'],
  ['tourism', 'Tourism'],
  ['twins_cleanup', 'Twins and cleanup'],
  ['name_types', 'Types from names'],
  ['neighbourhoods', 'Neighbourhoods'],
  ['local_names', 'Local names'],
];

/**
 * The step a stage of the build belongs to. Every stage before the town's own
 * steps is the Overture pull. A stage this does not know is shown as reported.
 */
export function stepLabel(stage: string): string {
  if (/^(resolve_place_bounds|overture_|raw_extract_upload_|build_log|stage_candidates_|promote_|export|build_complete)/.test(stage)) {
    return 'Overture';
  }
  return TOWN_STEPS.find(([step]) => stage === `step_${step}`)?.[1] ?? stage;
}

/** "2 of 3 · ATMs and banks" for a step of the town's own; the plain label otherwise. */
function numbered(stage: string): string {
  const index = TOWN_STEPS.findIndex(([step]) => stage === `step_${step}`);
  return index < 0 ? stepLabel(stage) : `${index + 1} of ${TOWN_STEPS.length} · ${TOWN_STEPS[index][1]}`;
}

/** True when the town's last build stopped and it has not built since. */
function stopped(row: TownRow): boolean {
  return row.last_failed_at !== null && (row.mapped_at === null || row.last_failed_at > row.mapped_at);
}

/**
 * `countryDone`: in a done country every town is served from the country's
 * own data (`isCountryDone`), so a town row the old country build left
 * half-made reads as part of that build, never as building.
 */
export function townFrom(row: TownRow, googleCalls: number, done: Map<string, { at: string; note: string | null }> = new Map(), countryDone = false): Town {
  const isStopped = stopped(row);
  const ownBuild = row.source === 'overture_places';
  const building = row.status === 'mapping' && !countryDone;
  const finished = TOWN_STEPS.filter(([step]) => done.has(step))
    .map(([step, name]) => ({ step, name, ...done.get(step)! }));
  const latest = finished[finished.length - 1];
  const label = isStopped ? numbered(row.last_failure_stage ?? 'unknown')
    : building ? (latest ? numbered(`step_${latest.step}`) : 'Building')
      : finished.length > 0 ? 'Ready'
        : ownBuild ? 'Overture' : 'Country build';
  return {
    id: row.place_id,
    name: row.name,
    countryCode: row.country_code,
    builtAt: row.status === 'mapped' ? row.mapped_at : null,
    places: ownBuild && row.status === 'mapped' ? row.rows_loaded : null,
    steps: {
      state: isStopped ? 'stopped' : building ? 'building' : 'ready',
      label,
      stoppedAt: isStopped ? row.last_failure_stage : null,
      error: isStopped ? row.last_failure_error : null,
      failedAt: isStopped ? row.last_failed_at : null,
      finished,
    },
    googleCalls,
    centres: [],
  };
}

async function setting(db: D1Database, key: string): Promise<string | null> {
  const row = await db.prepare('SELECT value FROM admin_setting WHERE key = ?').bind(key).first<{ value: string }>();
  return row?.value ?? null;
}

export async function bigCentreMin(db: D1Database): Promise<number> {
  const value = Number(await setting(db, 'big_centre_min'));
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_BIG_CENTRE_MIN;
}

function inBox(venue: Venue, row: Pick<TownRow, 'min_lat' | 'max_lat' | 'min_lng' | 'max_lng'>): boolean {
  if (row.min_lat === null || row.max_lat === null || row.min_lng === null || row.max_lng === null) return false;
  const [lat, lng] = venue.centroid;
  return lat >= row.min_lat && lat <= row.max_lat && lng >= row.min_lng && lng <= row.max_lng;
}

/**
 * The centres the page knows: the app's file, and the outlines each new town's
 * OpenStreetMap request found (KAN-609). The app's own list stays the file
 * (owner, 2026-12-15).
 */
export async function pageVenues(db: D1Database): Promise<Venue[]> {
  const { results } = await db.prepare('SELECT venue_id, name, osm, lat, lng, rings_json FROM town_venue')
    .all<{ venue_id: string; name: string; osm: string; lat: number; lng: number; rings_json: string }>();
  const file = listVenues();
  const held = new Set(file.map(v => v.osm));
  return [...file, ...results.filter(row => !held.has(row.osm)).map(row => ({
    id: row.venue_id, name: row.name, osm: row.osm,
    centroid: [row.lat, row.lng] as [number, number], rings: JSON.parse(row.rings_json) as Venue['rings'],
  }))];
}

/** A centre whose store list was added: an operator-list row of ours inside its outline. */
async function hasStoreList(db: D1Database, venue: Venue): Promise<boolean> {
  const points = venue.rings.flat();
  const { results } = await db.prepare(
    `SELECT lat, lng FROM curated_poi
     WHERE status = 'active' AND origin_source = 'operator_list'
       AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?`,
  ).bind(
    Math.min(...points.map(p => p[0])), Math.max(...points.map(p => p[0])),
    Math.min(...points.map(p => p[1])), Math.max(...points.map(p => p[1])),
  ).all<{ lat: number; lng: number }>();
  return results.some(row => insideRings(row.lat, row.lng, venue.rings));
}

/**
 * The big centres in a town that still need the owner: at least `min` places
 * inside, not marked done, no store list yet.
 */
export async function bigCentresIn(
  db: D1Database, town: Pick<TownRow, 'min_lat' | 'max_lat' | 'min_lng' | 'max_lng'>, min: number, venues?: Venue[],
): Promise<Centre[]> {
  const centres: Centre[] = [];
  for (const venue of (venues ?? await pageVenues(db)).filter(v => inBox(v, town))) {
    const done = await db.prepare('SELECT 1 AS done FROM centre_review WHERE centre_id = ?').bind(venue.id).first();
    if (done) continue;
    const { units } = await queryVenueUnits(db, venue);
    if (units.length < min || await hasStoreList(db, venue)) continue;
    centres.push({ id: venue.id, name: venue.name, places: units.length });
  }
  return centres;
}

const TOWN_SELECT = `
  SELECT place.place_id, place.name, place.country_code, place.status, place.mapped_at,
         place.min_lat, place.max_lat, place.min_lng, place.max_lng,
         place.last_failure_stage, place.last_failure_error, place.last_failed_at,
         build_log.source, build_log.rows_loaded
  FROM place LEFT JOIN build_log ON build_log.build_id = place.build_id`;

/**
 * Places served, by country and source, with the same row filters as
 * `/poi/nearby`: Overture rows not retired, not hidden by a correction and
 * with a type; our active curated rows; MULTIBANCO, which is Portugal's own
 * ATM network and holds Portuguese rows only.
 */
async function servedByCountry(db: D1Database): Promise<Map<string, { overture: number; ours: number }>> {
  const [overture, curated, multibanco] = await Promise.all([
    db.prepare(
      `SELECT overture_poi.country_code AS country_code, COUNT(*) AS n FROM overture_poi
       WHERE overture_poi.retired_in_release IS NULL
         AND EXISTS (SELECT 1 FROM overture_poi_type WHERE overture_poi_type.overture_id = overture_poi.overture_id)
         AND NOT EXISTS (SELECT 1 FROM poi_source_correction
           WHERE poi_source_correction.source = 'overture' AND poi_source_correction.source_id = overture_poi.overture_id
             AND poi_source_correction.visible = 0)
       GROUP BY overture_poi.country_code`,
    ).all<{ country_code: string | null; n: number }>(),
    db.prepare(
      `SELECT country_code, COUNT(*) AS n FROM curated_poi
       WHERE status = 'active' AND poi_id NOT LIKE 'multibanco:%' GROUP BY country_code`,
    ).all<{ country_code: string | null; n: number }>(),
    db.prepare('SELECT COUNT(*) AS n FROM multibanco_poi').first<{ n: number }>(),
  ]);
  const counts = new Map<string, { overture: number; ours: number }>();
  const add = (code: string | null, field: 'overture' | 'ours', n: number) => {
    const key = code ?? '';
    const entry = counts.get(key) ?? { overture: 0, ours: 0 };
    entry[field] += n;
    counts.set(key, entry);
  };
  for (const row of overture.results) add(row.country_code, 'overture', row.n);
  for (const row of curated.results) add(row.country_code, 'ours', row.n);
  if (multibanco?.n) add('PT', 'ours', multibanco.n);
  return counts;
}

export async function summary(db: D1Database, google: GoogleUsage | null, venues?: Venue[]) {
  const [countryRows, townRows, served, seenAt, min, stepRows] = await Promise.all([
    db.prepare('SELECT country_code, name, completed_at FROM country ORDER BY name')
      .all<{ country_code: string; name: string; completed_at: string | null }>(),
    db.prepare(`${TOWN_SELECT} WHERE place.status != 'none' OR place.last_failed_at IS NOT NULL`).all<TownRow>(),
    servedByCountry(db),
    setting(db, 'towns_seen_at'),
    bigCentreMin(db),
    db.prepare('SELECT place_id, step, finished_at, note FROM place_step')
      .all<{ place_id: string; step: string; finished_at: string; note: string | null }>(),
  ]);
  const stepsDone = new Map<string, Map<string, { at: string; note: string | null }>>();
  for (const row of stepRows.results) {
    stepsDone.set(row.place_id, (stepsDone.get(row.place_id) ?? new Map()).set(row.step, { at: row.finished_at, note: row.note }));
  }
  const done = new Set(countryRows.results.filter(row => row.completed_at !== null).map(row => row.country_code));
  const townOf = (row: TownRow) => townFrom(row, google?.byTown[row.place_id] ?? 0, stepsDone.get(row.place_id), done.has(row.country_code ?? ''));
  const towns = townRows.results.map(townOf);
  venues ??= await pageVenues(db);

  const { results: seenRows } = await db.prepare("SELECT key FROM admin_setting WHERE key LIKE 'town_seen:%'")
    .all<{ key: string }>();
  const removed = new Set(seenRows.map(row => row.key.slice('town_seen:'.length)));
  const isNew = (row: TownRow) =>
    (seenAt === null || (row.mapped_at as string) > seenAt) && !removed.has(row.place_id);
  // Oldest first, so a centre two towns cover is listed under one of them only.
  const built = townRows.results
    .filter(row => row.status === 'mapped' && row.mapped_at !== null)
    .sort((a, b) => (a.mapped_at as string).localeCompare(b.mapped_at as string));
  const listed = new Set<string>();
  const newTowns = [];
  for (const row of built) {
    // A done country's towns are looked at only while new.
    if (!isNew(row) && (row.source !== 'overture_places' || done.has(row.country_code ?? ''))) continue;
    const centres = (await bigCentresIn(db, row, min, venues)).filter(c => !listed.has(c.id));
    centres.forEach(c => listed.add(c.id));
    if (!isNew(row) && centres.length === 0) continue;
    const town = towns.find(t => t.id === row.place_id) as Town;
    town.centres = centres;
    newTowns.push(town);
  }

  const townCount = new Map<string, number>();
  for (const town of towns) townCount.set(town.countryCode ?? '', (townCount.get(town.countryCode ?? '') ?? 0) + 1);
  const countries = countryRows.results.map(row => {
    const count = served.get(row.country_code) ?? { overture: 0, ours: 0 };
    return {
      code: row.country_code, name: row.name, doneAt: row.completed_at,
      towns: townCount.get(row.country_code) ?? 0,
      overture: count.overture, ours: count.ours, places: count.overture + count.ours,
    };
  });
  const places = [...served.values()].reduce((sum, c) => sum + c.overture + c.ours, 0);

  return {
    needsYou: { newTowns, stopped: towns.filter(t => t.steps.state === 'stopped') },
    bigCentreMin: min,
    totals: {
      countries: countries.filter(c => c.places > 0 || c.towns > 0).length,
      towns: towns.length,
      places,
      google: google ? { month: google.month, calls: google.calls, monthlyCap: MONTHLY_CALL_CAP, townsToday: google.townsToday, dailyTownCap: DAILY_TOWN_CAP } : null,
    },
    countries,
    towns,
  };
}

/** Takes one town off "Needs you"; refused while it still has work (KAN-618). */
export async function removeTown(
  db: D1Database, placeId: string, now: string, venues?: Venue[],
): Promise<'ok' | 'unknown' | 'open'> {
  const row = await db.prepare(`${TOWN_SELECT} WHERE place.place_id = ?`).bind(placeId).first<TownRow>();
  if (!row) return 'unknown';
  if ((await bigCentresIn(db, row, await bigCentreMin(db), venues)).length > 0) return 'open';
  await db.prepare(
    'INSERT INTO admin_setting (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).bind(`town_seen:${placeId}`, now).run();
  return 'ok';
}

export async function setBigCentreMin(db: D1Database, value: unknown): Promise<boolean> {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 10_000) return false;
  await db.prepare(
    "INSERT INTO admin_setting (key, value) VALUES ('big_centre_min', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).bind(String(value)).run();
  return true;
}

export async function markCentreDone(db: D1Database, centreId: string, now: string, venues?: Venue[]): Promise<boolean> {
  if (!(venues ?? await pageVenues(db)).some(v => v.id === centreId)) return false;
  await db.prepare('INSERT OR IGNORE INTO centre_review (centre_id, done_at) VALUES (?, ?)').bind(centreId, now).run();
  return true;
}

/** Keeps the step a town's build stopped at, for the page and the email. */
export async function recordTownFailure(db: D1Database, placeId: string, stage: string, error: string | null, now: string): Promise<void> {
  await db.prepare(
    'UPDATE place SET last_failure_stage = ?, last_failure_error = ?, last_failed_at = ? WHERE place_id = ?',
  ).bind(stage.slice(0, 100), error ? error.slice(0, ERROR_MAX) : null, now, placeId).run();
}

/** True the first time an event is seen; a retried callback gets false and sends nothing. */
async function firstTime(db: D1Database, eventId: string, now: string): Promise<boolean> {
  const result = await db.prepare('INSERT OR IGNORE INTO town_event (event_id, sent_at) VALUES (?, ?)').bind(eventId, now).run();
  return result.meta.changes === 1;
}

/** The card (HTML) and its plain text, which stays for mail apps that need it. */
async function send(env: PlacesAdminEnv, subject: string, lines: string[], card: Omit<OwnerEmail, 'button'>): Promise<boolean> {
  if (!env.EMAIL || !env.OWNER_EMAIL) return false;
  try {
    await env.EMAIL.send({
      from: { email: 'places@brushaway.app', name: 'Brush places' },
      to: env.OWNER_EMAIL,
      subject,
      text: [...lines, '', PAGE_URL].join('\n'),
      html: renderHtml({ ...card, button: { label: 'Open your places page', url: PAGE_URL } }),
    });
    return true;
  } catch (error) {
    console.warn('[places-admin] email failed', error instanceof Error ? error.message : 'unknown');
    return false;
  }
}

/** One email when a town is ready: town, country, places, big centres found. */
export async function emailTownReady(env: PlacesAdminEnv, placeId: string, buildId: string, now: string, venues?: Venue[]): Promise<void> {
  const row = await env.REGISTRY_DB.prepare(`${TOWN_SELECT} WHERE place.place_id = ?`).bind(placeId).first<TownRow>();
  if (!row || row.source !== 'overture_places') return;
  if (!await firstTime(env.REGISTRY_DB, `ready:${buildId}`, now)) return;
  const centres = await bigCentresIn(env.REGISTRY_DB, row, await bigCentreMin(env.REGISTRY_DB), venues);
  const country = row.country_code ?? 'unknown country';
  const countryName = row.country_code
    ? (await env.REGISTRY_DB.prepare('SELECT name FROM country WHERE country_code = ?').bind(row.country_code)
      .first<{ name: string }>().catch(() => null))?.name ?? country
    : country;
  const places = row.rows_loaded === null ? 'not counted' : row.rows_loaded.toLocaleString('en-GB');
  const open = centres.map(c => `${c.name} (${c.places})`).join(', ');
  await send(env, `${row.name} is ready`, [
    `${row.name}, ${country}, is ready.`,
    `Places: ${row.rows_loaded ?? 'not counted'}.`,
    centres.length > 0
      ? `Not completed. These big shopping centres need store lists: ${open}.`
      : 'No big shopping centres found.',
  ], {
    title: `${row.name} is ready`,
    lead: centres.length > 0
      ? `Not completed: ${centres.length === 1 ? '1 shopping centre needs its store list' : `${centres.length} shopping centres need store lists`}. People there already see our own places.`
      : 'People there now see our own places.',
    rows: [
      ['Country', countryName],
      ['Places', places],
      ['Big shopping centres', centres.length > 0 ? open : 'None found'],
    ],
  });
}

/**
 * KAN-609: one email when an area import stops; the owner decides what next.
 * It counts as sent only once it went, so a failed send is tried again.
 */
export async function emailImportStopped(env: PlacesAdminEnv, scope: string, now: string): Promise<void> {
  const event = `import-stopped:${scope}`;
  // Read first: nothing may fail between taking the notice and sending it.
  const row = await env.REGISTRY_DB.prepare('SELECT note FROM area_import WHERE scope_key = ?')
    .bind(scope).first<{ note: string | null }>();
  // Taken before the send, so the callback and the cron cannot both send it.
  if (!await firstTime(env.REGISTRY_DB, event, now)) return;
  // No row: the database was full before this import could start.
  const reason = row?.note ?? 'the database reached 8 GB';
  const sent = await send(env, `The import of ${scope} stopped`, [
    `The import of ${scope} stopped: ${reason}.`,
    'Towns are still built one by one.',
  ], {
    title: `The import of ${scope} stopped`,
    lead: 'Towns are still built one by one.',
    rows: [['Area', scope], ['Why', reason]],
  });
  if (!sent) await env.REGISTRY_DB.prepare('DELETE FROM town_event WHERE event_id = ?').bind(event).run();
}

/** One email when a town's build stops: which town and which step. */
export async function emailTownFailed(
  env: PlacesAdminEnv, placeId: string, stage: string, now: string,
  /** What makes two failures one event: by default the hour they happened in. */
  event: string = now.slice(0, 13),
): Promise<void> {
  const row = await env.REGISTRY_DB.prepare('SELECT name, country_code, status FROM place WHERE place_id = ?')
    .bind(placeId).first<{ name: string; country_code: string | null; status: string }>();
  if (!row) return;
  // A retry of the same failure within the hour is the same event.
  if (!await firstTime(env.REGISTRY_DB, `failed:${placeId}:${stage}:${event}`, now)) return;
  const countryName = row.country_code
    ? (await env.REGISTRY_DB.prepare('SELECT name FROM country WHERE country_code = ?').bind(row.country_code)
      .first<{ name: string }>().catch(() => null))?.name ?? row.country_code
    : 'unknown country';
  await send(env, `${row.name} stopped at ${stepLabel(stage)}`, [
    `The build of ${row.name}, ${row.country_code ?? 'unknown country'}, stopped.`,
    `Step: ${stepLabel(stage)} (${stage}).`,
  ], {
    title: `${row.name} stopped at ${stepLabel(stage)}`,
    // Only a step of the town's own leaves the town ready and is tried again by the cron.
    lead: stage.startsWith('step_') && row.status === 'mapped'
      ? 'The town stays ready. I will try the step again by myself.'
      : 'The town is not ready yet.',
    rows: [['Country', countryName], ['Step', `${stepLabel(stage)} (${stage})`]],
  });
}
