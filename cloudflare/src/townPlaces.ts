/**
 * KAN-605 — the first answer in a town we do not hold yet.
 *
 * One object per town. It asks Google for the places of each type once, keeps
 * them for every user of that town, and drops them when our own data is ready.
 * Requests for one type queue behind each other, so users arriving together
 * cause one call. Nothing here is ever written to the registry.
 */
import { DurableObject } from 'cloudflare:workers';
import { haversineMeters } from './geohash';

/** Brush type → Google Places type. A type not listed waits for our own data. */
export const GOOGLE_TYPE_BY_POI_TYPE: Readonly<Record<string, string>> = {
  atm: 'atm', cafe: 'cafe', supermarket: 'supermarket', mini_market: 'convenience_store',
  pharmacy: 'pharmacy', gas: 'gas_station', gym: 'gym', bank: 'bank', restaurant: 'restaurant',
  park: 'park', library: 'library', post: 'post_office', store: 'store', clinic: 'doctor',
  salon: 'beauty_salon', barber: 'barber_shop', hairdresser: 'hair_care', nail_salon: 'nail_salon',
  bus: 'bus_station', school: 'school', bakery: 'bakery', ice_cream: 'ice_cream_shop',
  tattoo: 'tattoo_parlor', florist: 'florist', bar: 'bar',
  historical_landmark: 'historical_landmark', museum: 'museum', art_gallery: 'art_gallery',
  aquarium: 'aquarium', amusement_park: 'amusement_park', beach: 'beach', church: 'church',
  mosque: 'mosque', cemetery: 'cemetery', community_center: 'community_center',
  cultural_center: 'cultural_center', golf_course: 'golf_course', hiking_area: 'hiking_area',
  night_club: 'night_club', shopping_mall: 'shopping_mall', tourist_attraction: 'tourist_attraction',
};

/** Under Google's 5,000 free Nearby Search Pro calls a month, with room for calls made elsewhere. */
export const MONTHLY_CALL_CAP = 4_500;
const SEARCH_RADIUS_M = 5_000;
const MAX_RESULTS = 20;
/** The app lists places up to this far: a type with none inside it shows as zero. */
const SHOWN_RADIUS_M = 400;
const KEEP_MS = 30 * 24 * 60 * 60 * 1_000;
const GOOGLE_TIMEOUT_MS = 4_000;
const GOOGLE_URL = 'https://places.googleapis.com/v1/places:searchNearby';

export interface TownPlace { id: string; name: string; lat: number; lng: number }

interface StoredType {
  places: TownPlace[];
  /** The circles already asked about; inside one, asking again returns the same places. */
  asked: Array<{ lat: number; lng: number; radiusM: number }>;
}

export interface TownPlacesEnv {
  GOOGLE_PLACES_API_KEY?: string;
  TOWN_PLACES?: DurableObjectNamespace<TownPlaces>;
}

export class TownPlaces extends DurableObject<TownPlacesEnv> {
  private readonly queue = new Map<string, Promise<unknown>>();

  /** The town's places for each type, asking Google only for what is missing. */
  async forTypes(types: string[], lat: number, lng: number): Promise<Record<string, TownPlace[]>> {
    const entries = await Promise.all(types.map(async type => [type, await this.forType(type, lat, lng)] as const));
    return Object.fromEntries(entries.filter(([, places]) => places.length > 0));
  }

  /** Counts one Google call against the month; false once the cap is reached. */
  async spend(): Promise<boolean> {
    const key = `calls:${new Date().toISOString().slice(0, 7)}`;
    const used = (await this.ctx.storage.get<number>(key)) ?? 0;
    if (used >= MONTHLY_CALL_CAP) return false;
    await this.ctx.storage.put(key, used + 1);
    return true;
  }

  /** Our own data is ready: forget Google's. */
  async clear(): Promise<void> {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }

  private forType(type: string, lat: number, lng: number): Promise<TownPlace[]> {
    const run = (this.queue.get(type) ?? Promise.resolve()).then(() => this.load(type, lat, lng));
    this.queue.set(type, run.catch(() => {}));
    return run;
  }

  private async load(type: string, lat: number, lng: number): Promise<TownPlace[]> {
    const stored = await this.ctx.storage.get<StoredType>(`type:${type}`);
    if (stored && !wouldFindMore(stored, lat, lng)) return stored.places;

    const found = await this.search(type, lat, lng);
    if (!found) return stored?.places ?? [];

    const known = new Set(stored?.places.map(p => p.id));
    // A full answer only covers as far as its last place; a short one covers the whole circle.
    const radiusM = found.length < MAX_RESULTS
      ? SEARCH_RADIUS_M
      : Math.max(...found.map(p => haversineMeters(lat, lng, p.lat, p.lng)));
    const next: StoredType = {
      places: [...(stored?.places ?? []), ...found.filter(p => !known.has(p.id))],
      asked: [...(stored?.asked ?? []), { lat, lng, radiusM }],
    };
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
    await this.ctx.storage.put(`type:${type}`, next);
    return next.places;
  }

  private async search(type: string, lat: number, lng: number): Promise<TownPlace[] | null> {
    const key = this.env.GOOGLE_PLACES_API_KEY;
    const budget = this.env.TOWN_PLACES?.getByName('budget');
    if (!key || !budget || !(await budget.spend())) return null;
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
        console.warn('Google Places search failed', type, response.status);
        return null;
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
      return null;
    }
  }
}

/** True when the user would see nothing of this type and stands where Google was never asked. */
function wouldFindMore(stored: StoredType, lat: number, lng: number): boolean {
  return !stored.places.some(p => haversineMeters(lat, lng, p.lat, p.lng) <= SHOWN_RADIUS_M)
    && !stored.asked.some(c => haversineMeters(lat, lng, c.lat, c.lng) <= c.radiusM);
}
