import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { enforceUserRateLimit, type RateLimit } from './rateLimit';
import brandDictionary from '../../src/constants/brandDictionary.json';
import financialServiceKindDictionary from '../../src/constants/financialServiceKindDictionary.json';
import restaurantFoodDictionary from '../../src/constants/restaurantFoodDictionary.json';
import storeSubtypeDictionary from '../../src/constants/storeSubtypeDictionary.json';
import { ENFORCE_APP_CHECK, isTestProject } from './appCheck';

/**
 * Proxy for Brush's own Cloudflare-backed POI API (poi-api.brushaway.app,
 * KAN-329 through KAN-341). It uses onCall, defineSecret, a per-user rate
 * limit, and HttpsError so the API key never enters the client bundle.
 */
export const cloudflarePoiApiKey = defineSecret('CLOUDFLARE_POI_API_KEY');

const FETCH_TIMEOUT_MS = 8_000;
/** KAN-681: the test project asks the Dev Worker, so new API code never runs against PROD's. */
function poiBaseUrl(): string {
  return isTestProject() ? 'https://poi-api-dev.brushaway.app' : 'https://poi-api.brushaway.app';
}

const CLOUDFLARE_POI_PROXY_MAX_INSTANCES = 10;
const CLOUDFLARE_POI_RATE_LIMIT: RateLimit = {
  collection: '_cloudflarePoiProxyRateLimits', max: 30, windowMs: 60_000,
};

interface CoverageInput {
  lat: number;
  lng: number;
}

interface NearbyAttributeInput {
  dimension: 'food_cuisine' | 'store_kind' | 'financial_service_kind';
  values: string[];
}

interface NearbyRequestInput {
  key: string;
  type: string;
  attribute?: NearbyAttributeInput;
  brand?: string;
}

interface PoiAllInput {
  lat: number;
  lng: number;
  radiusMeters: number;
  /** Legacy APK field. New callers send request-keyed searches below. */
  poiTypes?: string[];
  limitPerType?: number;
  requests?: NearbyRequestInput[];
  limitPerRequest?: number;
}

// Read from the same dictionaries as the app and the Worker's SUBTYPE_FILTERS
// (cloudflare/src/index.ts), so a batch the Worker accepts is accepted here
// too (KAN-614).
export const SUBTYPE_FILTER_VALUES: Record<NearbyAttributeInput['dimension'], readonly string[]> = {
  food_cuisine: Object.keys(restaurantFoodDictionary),
  store_kind: Object.keys(storeSubtypeDictionary).filter(value => value !== 'any'),
  financial_service_kind: Object.keys(financialServiceKindDictionary),
};

const BRAND_FILTER_TYPES = new Set(['gym', 'bank', 'store']);
const CANONICAL_BRANDS = new Map(
  Object.entries(brandDictionary).map(([type, brands]) => [
    type,
    new Set((brands as Array<{ name: string }>).map(brand => brand.name)),
  ]),
);

function assertAuthenticated(auth: unknown): void {
  if (!auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function assertCoordinate(lat: unknown, lng: unknown): void {
  if (!isFiniteNumber(lat) || lat < -90 || lat > 90) {
    throw new HttpsError('invalid-argument', '"lat" must be a valid latitude.');
  }
  if (!isFiniteNumber(lng) || lng < -180 || lng > 180) {
    throw new HttpsError('invalid-argument', '"lng" must be a valid longitude.');
  }
}

function getApiKey(): string {
  const apiKey = cloudflarePoiApiKey.value();
  if (!apiKey) {
    throw new HttpsError('failed-precondition', 'Cloudflare POI API key is not configured.');
  }
  return apiKey;
}

function assertNearbyRequests(data: PoiAllInput): { requests: NearbyRequestInput[]; limitPerRequest: number } {
  if (data.requests === undefined && (!Array.isArray(data.poiTypes) || data.poiTypes.length === 0 || data.poiTypes.length > 10 || data.poiTypes.some(type => typeof type !== 'string' || type.trim() === ''))) {
    throw new HttpsError('invalid-argument', '"poiTypes" must contain between 1 and 10 non-empty strings.');
  }
  const requests: NearbyRequestInput[] | undefined = data.requests ?? data.poiTypes?.map(type => ({ key: type, type }));
  const limitPerRequest = data.limitPerRequest ?? data.limitPerType;
  if (!Array.isArray(requests) || requests.length === 0 || requests.length > 32) {
    throw new HttpsError('invalid-argument', '"requests" must contain between 1 and 32 entries.');
  }
  if (typeof limitPerRequest !== 'number' || !Number.isInteger(limitPerRequest) || limitPerRequest < 1 || limitPerRequest > 50) {
    throw new HttpsError('invalid-argument', '"limitPerRequest" must be an integer between 1 and 50.');
  }

  const seenKeys = new Set<string>();
  for (const request of requests) {
    if (!request || typeof request.key !== 'string' || request.key.trim() === '' || request.key.length > 80 || seenKeys.has(request.key)) {
      throw new HttpsError('invalid-argument', 'Each nearby request needs a unique non-empty key.');
    }
    if (typeof request.type !== 'string' || request.type.trim() === '') {
      throw new HttpsError('invalid-argument', 'Each nearby request needs a non-empty type.');
    }
    seenKeys.add(request.key);
    if (request.attribute && (
      !((request.type === 'restaurant' && request.attribute.dimension === 'food_cuisine') ||
        (request.type === 'store' && request.attribute.dimension === 'store_kind') ||
        (request.type === 'financial_service' && request.attribute.dimension === 'financial_service_kind')) ||
      !Array.isArray(request.attribute.values) || request.attribute.values.length !== 1 ||
      request.attribute.values.some(value => typeof value !== 'string' || !SUBTYPE_FILTER_VALUES[request.attribute!.dimension].includes(value))
    )) {
      throw new HttpsError('invalid-argument', 'Each nearby attribute filter needs one supported dimension and value.');
    }
    if (request.brand !== undefined && (
      typeof request.brand !== 'string' || !BRAND_FILTER_TYPES.has(request.type) ||
      !CANONICAL_BRANDS.get(request.type)?.has(request.brand)
    )) {
      throw new HttpsError('invalid-argument', 'Each nearby brand filter needs one supported canonical brand.');
    }
  }
  return { requests, limitPerRequest };
}

/** Our key, and on the test project the mark that this lookup may start no town build (KAN-645). */
function poiHeaders(): Record<string, string> {
  return { 'X-Api-Key': getApiKey(), ...(isTestProject() ? { 'X-Brush-Lookup-Only': '1' } : {}) };
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { headers: poiHeaders(), signal: controller.signal });
  } catch {
    throw new HttpsError('unavailable', 'Cloudflare POI request failed.');
  } finally {
    clearTimeout(timer);
  }
}

async function postWithTimeout(url: string, body: unknown): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      method: 'POST',
      headers: { ...poiHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new HttpsError('unavailable', 'Cloudflare POI request failed.');
  } finally {
    clearTimeout(timer);
  }
}

async function requireOkJsonFrom<T>(response: Response, url: string): Promise<T> {
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    console.error('[cloudflarePoi] Upstream request failed', {
      url,
      status: response.status,
      body: text.slice(0, 500),
    });
    throw new HttpsError('unavailable', 'Cloudflare POI proxy request failed.');
  }
  return (await response.json()) as T;
}

async function requireOkJson<T>(url: string): Promise<T> {
  const response = await fetchWithTimeout(url);
  return requireOkJsonFrom<T>(response, url);
}

export const cloudflareCoverageProxy = onCall(
  {
    // KAN-624: only our real app (App Check), like the reward functions.
    enforceAppCheck: ENFORCE_APP_CHECK,
    secrets: [cloudflarePoiApiKey],
    timeoutSeconds: 30,
    memory: '256MiB',
    maxInstances: CLOUDFLARE_POI_PROXY_MAX_INSTANCES,
  },
  async (request) => {
    assertAuthenticated(request.auth);
    const data = request.data as CoverageInput;
    assertCoordinate(data?.lat, data?.lng);
    await enforceUserRateLimit(request.auth!.uid, 'coverage', CLOUDFLARE_POI_RATE_LIMIT);

    return requireOkJson(
      `${poiBaseUrl()}/coverage?lat=${encodeURIComponent(data.lat)}&lng=${encodeURIComponent(data.lng)}`,
    );
  },
);

export const cloudflarePoiAllProxy = onCall(
  {
    // KAN-624: only our real app (App Check), like the reward functions.
    enforceAppCheck: ENFORCE_APP_CHECK,
    secrets: [cloudflarePoiApiKey],
    timeoutSeconds: 30,
    memory: '256MiB',
    maxInstances: CLOUDFLARE_POI_PROXY_MAX_INSTANCES,
  },
  async (request) => {
    assertAuthenticated(request.auth);
    const data = request.data as PoiAllInput;
    assertCoordinate(data?.lat, data?.lng);
    if (!Number.isInteger(data?.radiusMeters) || data.radiusMeters <= 0 || data.radiusMeters > 4_500) {
      throw new HttpsError('invalid-argument', '"radiusMeters" must be an integer between 1 and 4500.');
    }
    const { requests, limitPerRequest } = assertNearbyRequests(data ?? ({} as PoiAllInput));
    await enforceUserRateLimit(request.auth!.uid, 'poiAll', CLOUDFLARE_POI_RATE_LIMIT);

    return requireOkJsonFrom(
      await postWithTimeout(`${poiBaseUrl()}/poi/nearby`, {
        lat: data.lat,
        lng: data.lng,
        radius: data.radiusMeters,
        requests,
        limitPerRequest,
      }),
      `${poiBaseUrl()}/poi/nearby`,
    );
  },
);

/** The model takes some ten seconds, and is sometimes busy. */
const PAINT_TIMEOUT_MS = 90_000;

/**
 * KAN-685: the picture of a surprise painting, from our Worker. `refused`: these
 * words will not be painted. `later`: not now, and another try may work. The
 * words are in no log, here or there.
 */
export async function askForPicture(words: string): Promise<Buffer | 'refused' | 'later'> {
  try {
    const response = await fetch(`${poiBaseUrl()}/painting`, {
      method: 'POST',
      headers: { ...poiHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ words }),
      signal: AbortSignal.timeout(PAINT_TIMEOUT_MS),
    });
    if (response.status === 422) { return 'refused'; }
    if (response.ok && response.headers.get('content-type') === 'image/jpeg') {
      return Buffer.from(await response.arrayBuffer());
    }
    console.warn('[painting] no picture yet', response.status);
  } catch (err) {
    console.warn('[painting] no picture yet', (err as Error)?.name);
  }
  return 'later';
}
