import { sendOwnerEmail, type OwnerEmailEnv } from './ownerEmail';

/**
 * KAN-671 — a failure on our side reaches the owner by email, at most once a
 * day per kind. The user can do nothing about it, so the app never hears of it.
 *
 * Only for what should not happen. An expected case (a missing App Check token,
 * a phone over its limit, no free container) stays a `console.warn`.
 */

export interface FailureEnv extends OwnerEmailEnv {
  /** Holds when each kind was last told. Not D1: a database that is down is a failure to tell. */
  POI_EXPORTS?: R2Bucket;
}

export const QUIET_MS = 24 * 60 * 60 * 1_000;
const LOGS_URL = 'https://dash.cloudflare.com/?to=/:account/workers-and-pages';

/** What this isolate already told, so a burst of the same failure asks R2 once. */
const told = new Map<string, number>();

const markerKey = (where: string) => `failure-alert/${where.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

/**
 * Logs the failure and emails the owner. Never throws. `where` is a fixed text
 * from our code: no place, position or user in it, because it goes in the email.
 * The error's own message stays in the log, since it can hold any of those.
 */
export async function reportFailure(env: FailureEnv, where: string, error: unknown, now = Date.now()): Promise<void> {
  console.error(`[failure] ${where}`, error);
  if (!env.EMAIL || !env.OWNER_EMAIL) return;
  if (now - (told.get(where) ?? -Infinity) < QUIET_MS) return;
  told.set(where, now);

  const key = markerKey(where);
  try {
    const last = await env.POI_EXPORTS?.head(key);
    const toldAt = Number(last?.customMetadata?.at ?? -Infinity);
    if (now - toldAt < QUIET_MS) {
      told.set(where, toldAt); // another isolate told it: the day counts from then
      return;
    }
    // Before the send, so two isolates rarely both send it.
    await env.POI_EXPORTS?.put(key, '', { customMetadata: { at: String(now) } });
  } catch (storageError) {
    // Told twice is better than not told.
    console.error('[failure] alert marker', storageError);
  }

  const lead = 'The app shows nothing about it. You get this at most once a day, even if it keeps failing.';
  const kind = error instanceof Error ? error.name : 'unknown';
  const sent = await sendOwnerEmail(env, `Brush server: ${where} failed`, [
    `${where} failed.`, lead, `Look for "[failure] ${where}" in the Worker's logs.`,
  ], {
    title: `${where} failed`,
    lead,
    rows: [['Error', kind], ['When', new Date(now).toISOString()], ['In the logs', `[failure] ${where}`]],
    button: { label: 'Open Cloudflare', url: LOGS_URL },
  });
  if (!sent) {
    told.delete(where);
    await env.POI_EXPORTS?.delete(key).catch(() => {}); // the next failure tries again
  }
}

/** The route of a request without ids: `/place/osm-relation-1/export` is `/place`. */
export function routeName(pathname: string): string {
  const parts = pathname.split('/').filter(Boolean).slice(0, 2);
  const fixed = parts.findIndex(part => !/^[a-z-]+$/.test(part));
  return `/${(fixed < 0 ? parts : parts.slice(0, fixed)).join('/')}`;
}

/** Test-only: forgets what this isolate told. */
export function __resetFailureAlertsForTests(): void {
  told.clear();
}
