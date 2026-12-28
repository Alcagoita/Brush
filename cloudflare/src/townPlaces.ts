/**
 * KAN-605 — the first answer in a town we do not hold yet.
 *
 * One object per town. It asks Google for the places of each type once, keeps
 * them for every user of that town, and drops them when our own data is complete.
 * Requests for a town queue behind each other, so users arriving together cause
 * one set of calls. Nothing here is ever written to the registry.
 *
 * Calls are paid, so they are rationed: so many new towns a day, so many per
 * user in a town, and a monthly stop. Nothing is asked again and again either:
 * an empty answer is remembered for its type and circle only (another type may
 * still be there), a refusal from Google stops every call for the day, and any
 * other failure makes that type wait.
 */
import { DurableObject } from 'cloudflare:workers';
import { haversineMeters } from './geohash';
import { reportFailure, type FailureEnv } from './failureAlert';

/** Brush type → Google Places type. A type not listed waits for our own data. */
export const GOOGLE_TYPE_BY_POI_TYPE: Readonly<Record<string, string>> = {
  atm: 'atm', cafe: 'cafe', supermarket: 'supermarket', mini_market: 'convenience_store',
  pharmacy: 'pharmacy', gas: 'gas_station', gym: 'gym', bank: 'bank', restaurant: 'restaurant',
  park: 'park', library: 'library', post: 'post_office', store: 'store', clinic: 'doctor',
  salon: 'beauty_salon', barber: 'barber_shop', hairdresser: 'hair_care', nail_salon: 'nail_salon',
  bus: 'bus_station', school: 'school', bakery: 'bakery', ice_cream: 'ice_cream_shop',
  florist: 'florist', bar: 'bar',
  historical_landmark: 'historical_landmark', museum: 'museum', art_gallery: 'art_gallery',
  aquarium: 'aquarium', amusement_park: 'amusement_park', beach: 'beach', church: 'church',
  mosque: 'mosque', cemetery: 'cemetery', community_center: 'community_center',
  cultural_center: 'cultural_center', golf_course: 'golf_course', hiking_area: 'hiking_area',
  night_club: 'night_club', shopping_mall: 'shopping_mall', tourist_attraction: 'tourist_attraction',
};

/** Under Google's 5,000 free Nearby Search Pro calls a month, with room for calls made elsewhere. */
export const MONTHLY_CALL_CAP = 4_500;
/** New towns that get Google places in one day; any further one waits for our own data. */
export const DAILY_TOWN_CAP = 10;
/** A user's first ask in a town calls Google for at most this many types... */
export const FIRST_ASK_TYPES = 7;
/** ...and after it, this many more asks, one type each. */
export const EXTRA_ASKS = 2;
const SEARCH_RADIUS_M = 5_000;
const MAX_RESULTS = 20;
/** The app lists places up to this far: a type with none inside it shows as zero. */
const SHOWN_RADIUS_M = 400;
const KEEP_MS = 30 * 24 * 60 * 60 * 1_000;
const GOOGLE_TIMEOUT_MS = 4_000;
/** How long a type waits in a town after a call that failed. */
const RETRY_AFTER_MS = 60 * 60 * 1_000;
const GOOGLE_URL = 'https://places.googleapis.com/v1/places:searchNearby';

export interface TownPlace { id: string; name: string; lat: number; lng: number }

interface StoredType {
  places: TownPlace[];
  /** The circles already asked about; inside one, asking again returns the same places. */
  asked: Circle[];
}

interface Circle { lat: number; lng: number; radiusM: number }

const today = () => new Date().toISOString().slice(0, 10);


export interface TownPlacesEnv extends FailureEnv {
  GOOGLE_PLACES_API_KEY?: string;
  TOWN_PLACES?: DurableObjectNamespace<TownPlaces>;
}

export class TownPlaces extends DurableObject<TownPlacesEnv> {
  private queue: Promise<unknown> = Promise.resolve();

  /**
   * The town's places for each type, asking Google only for what is missing and
   * only as far as this user's share allows. What the town holds is given to
   * everyone, whatever their share.
   */
  forTypes(types: string[], lat: number, lng: number, uid: string, town?: string): Promise<Record<string, TownPlace[]>> {
    return this.inTurn(() => this.answer(types, lat, lng, uid, town));
  }

  /** What the town already holds of these types. Never asks Google. */
  async held(types: string[]): Promise<Record<string, TownPlace[]>> {
    const places: Record<string, TownPlace[]> = {};
    for (const type of types) {
      const stored = await this.ctx.storage.get<StoredType>(`type:${type}`);
      if (stored && stored.places.length > 0) places[type] = stored.places;
    }
    return places;
  }

  async holdsPlaces(): Promise<boolean> {
    // An empty answer is kept too (no repeat calls); it holds no place.
    for (const stored of (await this.ctx.storage.list<StoredType>({ prefix: 'type:' })).values()) {
      if (stored.places.length > 0) return true;
    }
    return false;
  }

  /**
   * Counts Google calls against the month and, for a town not yet open, the town
   * against the day. Returns how many of the wanted calls may be made. One step,
   * so a town is never counted for a day on which it got no call. The calls are
   * also counted for the town by name (KAN-610), here and not in the town's own
   * storage, so the count outlives the clear when the town is ready.
   */
  async reserve(wanted: number, newTown: boolean, town?: string): Promise<number> {
    const day = today();
    if ((await this.ctx.storage.get<string>('refused')) === day) return 0;
    const month = `calls:${day.slice(0, 7)}`;
    const used = (await this.ctx.storage.get<number>(month)) ?? 0;
    const granted = Math.min(wanted, MONTHLY_CALL_CAP - used);
    if (granted <= 0) return 0;
    if (newTown) {
      const opened = (await this.ctx.storage.get<number>(`towns:${day}`)) ?? 0;
      if (opened >= DAILY_TOWN_CAP) return 0;
      await this.ctx.storage.put(`towns:${day}`, opened + 1);
    }
    await this.ctx.storage.put(month, used + granted);
    if (town) {
      const key = `town:${day.slice(0, 7)}:${town}`;
      await this.ctx.storage.put(key, ((await this.ctx.storage.get<number>(key)) ?? 0) + granted);
    }
    return granted;
  }

  /** KAN-610. This month's calls, in all and by town, and today's new towns, for the admin page. */
  async usage(): Promise<{ month: string; calls: number; townsToday: number; byTown: Record<string, number> }> {
    const day = today();
    const month = day.slice(0, 7);
    const prefix = `town:${month}:`;
    const byTown: Record<string, number> = {};
    for (const [key, calls] of await this.ctx.storage.list<number>({ prefix })) byTown[key.slice(prefix.length)] = calls;
    return {
      month,
      calls: (await this.ctx.storage.get<number>(`calls:${month}`)) ?? 0,
      townsToday: (await this.ctx.storage.get<number>(`towns:${day}`)) ?? 0,
      byTown,
    };
  }

  /** Google turned a call away: no more calls, from any town, until tomorrow (UTC). */
  async refuse(): Promise<void> {
    await this.ctx.storage.put('refused', today());
  }

  /** Our own data is complete: forget Google's. */
  clear(): Promise<void> {
    return this.inTurn(async () => {
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
    });
  }

  alarm(): Promise<void> {
    return this.inTurn(() => this.ctx.storage.deleteAll());
  }

  /** Behind whatever is running, so a call still in flight cannot write after a clear. */
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work);
    this.queue = run.catch(() => {});
    return run;
  }

  private async answer(types: string[], lat: number, lng: number, uid: string, town?: string): Promise<Record<string, TownPlace[]>> {
    const due: string[] = [];
    for (const type of types) {
      if (((await this.ctx.storage.get<number>(`wait:${type}`)) ?? 0) > Date.now()) continue;
      const stored = await this.ctx.storage.get<StoredType>(`type:${type}`);
      if (!stored || wouldFindMore(stored, lat, lng)) due.push(type);
    }
    await Promise.all((await this.ration(due, uid, town)).map(type => this.load(type, lat, lng)));

    const places: Record<string, TownPlace[]> = {};
    for (const type of types) {
      const stored = await this.ctx.storage.get<StoredType>(`type:${type}`);
      if (stored && stored.places.length > 0) places[type] = stored.places;
    }
    return places;
  }

  /** Of the types that need a call, the ones this user may cause now, each already counted. */
  private async ration(due: string[], uid: string, town?: string): Promise<string[]> {
    const budget = this.env.TOWN_PLACES?.getByName('budget');
    if (due.length === 0 || !this.env.GOOGLE_PLACES_API_KEY || !budget) return [];
    const asks = (await this.ctx.storage.get<number>(`asks:${uid}`)) ?? 0;
    if (asks > EXTRA_ASKS) return [];
    const open = (await this.ctx.storage.get<boolean>('open')) === true;
    const wanted = due.slice(0, asks === 0 ? FIRST_ASK_TYPES : 1);
    const granted = await budget.reserve(wanted.length, !open, town);
    if (granted === 0) return [];
    if (!open) {
      await this.ctx.storage.put('open', true);
      await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
    }
    await this.ctx.storage.put(`asks:${uid}`, asks + 1);
    return wanted.slice(0, granted);
  }

  private async load(type: string, lat: number, lng: number): Promise<void> {
    const stored = await this.ctx.storage.get<StoredType>(`type:${type}`);
    const found = await this.search(type, lat, lng);
    if (found === 'refused') {
      await this.env.TOWN_PLACES?.getByName('budget').refuse();
      return;
    }
    if (found === 'failed') {
      await this.ctx.storage.put(`wait:${type}`, Date.now() + RETRY_AFTER_MS);
      return;
    }

    const known = new Set(stored?.places.map(p => p.id));
    // A full answer only covers as far as its last place; a short one covers the whole circle.
    const radiusM = found.length < MAX_RESULTS
      ? SEARCH_RADIUS_M
      : Math.max(...found.map(p => haversineMeters(lat, lng, p.lat, p.lng)));
    const next: StoredType = {
      places: [...(stored?.places ?? []), ...found.filter(p => !known.has(p.id))],
      asked: [...(stored?.asked ?? []), { lat, lng, radiusM }],
    };
    await this.ctx.storage.put(`type:${type}`, next);
  }

  private async search(type: string, lat: number, lng: number): Promise<TownPlace[] | 'failed' | 'refused'> {
    const key = this.env.GOOGLE_PLACES_API_KEY;
    if (!key) return 'failed';
    try {
      const response = await fetch(GOOGLE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': key,
          // id costs the same tier as the name; asking for anything else would not.
          'X-Goog-FieldMask': 'places.id,places.displayName,places.location',
        },
        body: JSON.stringify({
          includedTypes: [GOOGLE_TYPE_BY_POI_TYPE[type]],
          maxResultCount: MAX_RESULTS,
          rankPreference: 'DISTANCE',
          locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius: SEARCH_RADIUS_M } },
        }),
        signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
      });
      if (!response.ok) {
        // A wrong key answers 400, like a request Google cannot read; only the key stops everything.
        const badKey = response.status === 400 && (await response.text()).includes('API_KEY_INVALID');
        if (badKey || [401, 403, 429].includes(response.status)) {
          // Every call stops until tomorrow: a key or billing to look at.
          await reportFailure(this.env, 'Google Places search', new Error(`status ${response.status}`));
          return 'refused';
        }
        // One failed search is tried again in an hour.
        console.warn('Google Places search failed', type, response.status);
        return 'failed';
      }
      const body = (await response.json()) as {
        places?: Array<{ id?: string; displayName?: { text?: string }; location?: { latitude?: number; longitude?: number } }>;
      };
      return (body.places ?? []).flatMap(p => {
        const name = p.displayName?.text;
        const { latitude, longitude } = p.location ?? {};
        return p.id && name && typeof latitude === 'number' && typeof longitude === 'number'
          ? [{ id: p.id, name, lat: latitude, lng: longitude }]
          : [];
      });
    } catch (error) {
      console.warn('Google Places search failed', type, error instanceof Error ? error.name : 'unknown');
      return 'failed';
    }
  }
}

/** True when the user would see nothing of this type and stands where Google was never asked. */
function wouldFindMore(stored: StoredType, lat: number, lng: number): boolean {
  return !stored.places.some(p => haversineMeters(lat, lng, p.lat, p.lng) <= SHOWN_RADIUS_M)
    && !stored.asked.some(c => inside(c, lat, lng));
}

function inside(circle: Circle, lat: number, lng: number): boolean {
  return haversineMeters(lat, lng, circle.lat, circle.lng) <= circle.radiusM;
}
