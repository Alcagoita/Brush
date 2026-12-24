/** KAN-647. Fetches the type order for where the user is. */
import { cloudflareTypeOrder } from './cloudflarePoiFunctions';
import { getDistanceMeters } from './geoDistance';
import { readHeldTypeOrder, saveTypeOrder } from './typeOrder';

const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;
/** Far enough that the user may be in another country. */
const MOVED_M = 50_000;
/** After a failure (offline, refused, not there), leave the API alone this long. */
const RETRY_AFTER_MS = 60 * 60 * 1000;

let asking = false;
let failedAt = 0;

/** At most daily, unless the user has moved far. Never throws. */
export async function refreshTypeOrder(at: { lat: number; lng: number }): Promise<void> {
  if (asking || Date.now() - failedAt < RETRY_AFTER_MS) return;
  asking = true;
  try {
    const held = readHeldTypeOrder();
    if (held && Date.now() - held.fetchedAt < REFRESH_AFTER_MS
      && getDistanceMeters(held.lat, held.lng, at.lat, at.lng) < MOVED_M) return;
    // Two decimals (about 1 km) is enough to tell the country.
    const lat = Math.round(at.lat * 100) / 100;
    const lng = Math.round(at.lng * 100) / 100;
    const answer = await cloudflareTypeOrder(lat, lng);
    saveTypeOrder({
      food_cuisine: answer.food_cuisine, store_kind: answer.store_kind, lat, lng, fetchedAt: Date.now(),
    });
  } catch {
    // Offline or unreachable: the order already held stays.
    failedAt = Date.now();
  } finally {
    asking = false;
  }
}

/** Test-only: forgets the last failure. */
export function __resetTypeOrderRefreshForTests(): void {
  failedAt = 0;
}
