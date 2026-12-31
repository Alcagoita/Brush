/**
 * poiApi.ts — direct authenticated transport to Brush's Cloudflare POI
 * Worker (KAN-367).
 *
 * Replaces the three Firebase callables that used to stand between the app
 * and poi-api.brushaway.app. They existed to hold the Worker's X-Api-Key,
 * which the client must never carry; the Worker now verifies the app's
 * Firebase ID token itself, so there is nothing left for the hop to do.
 * Identity is still Firebase Auth — only the request path changed.
 *
 * Every request carries a fresh-enough ID token. getIdToken() serves the
 * cached token until it is close to expiry and refreshes transparently
 * otherwise, so this is not a network round trip per call.
 */

import { getAuth } from '@react-native-firebase/auth/lib/modular';
import '@react-native-firebase/auth';
import { getApp } from '@react-native-firebase/app';
import { poiApiUrl } from '../config/poiApiUrl';
import { appCheckToken } from './appCheck';
import { APP_VERSION, noteUpdateNeeded } from './appUpdate';
import { isUpdateNeeded } from '../utils/updateNeeded';
import { tellCrashlytics } from './crashlytics';

export const POI_API_BASE_URL = poiApiUrl(getApp().options?.projectId);

/**
 * Matches the timeout the retired Firebase proxy applied to its own upstream
 * call — the app's ceiling for a POI request is unchanged by removing the hop.
 */
const POI_API_TIMEOUT_MS = 8_000;
/** Exports are multi-megabyte SQLite files, so they need a longer transport budget than a JSON search. */
const POI_EXPORT_TIMEOUT_MS = 60_000;

/** Thrown for any non-2xx response, so callers can tell HTTP failure from a transport error. */
export class PoiApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'PoiApiError';
  }
}

async function authHeader(): Promise<string> {
  const user = getAuth().currentUser;
  if (!user) {
    throw new Error('POI API request requires a signed-in user');
  }
  return `Bearer ${await user.getIdToken()}`;
}

/**
 * KAN-624 — the sign-in token plus App Check's, which shows the Worker this
 * is our app on a real phone and not a script with a free account.
 */
async function authHeaders(): Promise<Record<string, string>> {
  const [authorization, appCheck] = await Promise.all([authHeader(), appCheckToken()]);
  // KAN-682: the Worker refuses a version too old for what it asks.
  const headers = { Authorization: authorization, 'X-Brush-Version': APP_VERSION };
  return appCheck ? { ...headers, 'X-Firebase-AppCheck': appCheck } : headers;
}

/**
 * What a log or an error may say about a failed call. The query string goes: on
 * these endpoints it IS the user's coordinates. So does the id of a shopping
 * centre or a town, which says roughly where they are, from the route and from
 * the Worker's answer, which can repeat it (KAN-669). Neither a console log nor
 * a thrown Error message (which can reach a crash reporter) is a place for
 * someone's position, and the rest is what diagnosis needs.
 */
function withoutPlace(path: string, answer: string): { route: string; detail: string } {
  const route = path.split('?')[0];
  if (route === '/search') { return { route, detail: '' }; }
  const id = /^\/(?:venues|export)\/([^/]+)/.exec(route)?.[1];
  if (!id) { return { route, detail: answer.slice(0, 200) }; }
  return {
    route: route.replace(id, ':id'),
    // Masked before it is cut, so no part of an id is left at the end.
    detail: answer.split(decodeURIComponent(id)).join(':id').slice(0, 200),
  };
}

/** A refusal, reported here once whoever catches it (KAN-634). */
function refused(route: string, status: number): PoiApiError {
  const error = new PoiApiError(status, `POI API ${route} failed with ${status}`);
  // KAN-682: this version is too old for the route. Expected, so not reported.
  if (isUpdateNeeded(error)) { noteUpdateNeeded(route === '/poi/nearby'); return error; }
  tellCrashlytics(`[poiApi] ${route} refused`, error);
  return error;
}

async function request<T>(path: string, init: { method: 'GET' } | { method: 'POST'; body: unknown }, timeoutMs = POI_API_TIMEOUT_MS): Promise<T> {
  const auth = await authHeaders();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${POI_API_BASE_URL}${path}`, {
      method: init.method,
      headers: init.method === 'POST' ? { ...auth, 'Content-Type': 'application/json' } : auth,
      body: init.method === 'POST' ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });

    if (!response.ok) {
      // Body is read for the log only — the Worker's error JSON is for
      // diagnosis, never for the user (callers map failures to their own
      // copy).
      const { route, detail } = withoutPlace(path, await response.text().catch(() => ''));
      console.warn('[poiApi] request failed', route, response.status, detail);
      throw refused(route, response.status);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export function poiApiGet<T>(path: string): Promise<T> {
  return request<T>(path, { method: 'GET' });
}

export function poiApiPost<T>(path: string, body: unknown, timeoutMs?: number): Promise<T> {
  return request<T>(path, { method: 'POST', body }, timeoutMs);
}

/** Fetches an authenticated binary POI export. The Worker streams its R2 body;
 * this deliberately bypasses the JSON-only request helper above. */
export async function poiApiGetBinary(path: string): Promise<Uint8Array> {
  const auth = await authHeaders();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), POI_EXPORT_TIMEOUT_MS);
  try {
    const response = await fetch(`${POI_API_BASE_URL}${path}`, {
      headers: auth,
      signal: controller.signal,
    });
    if (!response.ok) {
      // A body that can't be read only shortens the log.
      const { route, detail } = withoutPlace(path, await response.text().catch(() => ''));
      console.warn('[poiApi] binary request failed', route, response.status, detail);
      throw refused(route, response.status);
    }
    return new Uint8Array(await response.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
}
