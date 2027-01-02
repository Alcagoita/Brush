import { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import { COPY } from '../constants/copy';
import type { StoreSubtype } from '../services/storeSubtypes';
import type { RestaurantFoodType } from '../services/restaurantFoodTypes';
import type { FinancialServiceKind } from '../services/financialServiceKinds';

// ─── Utility ──────────────────────────────────────────────────────────────────

/** Branded type — prevents accidental use of arbitrary strings as dates. */
export type DateString = string & { readonly __brand: 'DateString' };

export function toDateString(value: string): DateString {
  return value as DateString;
}

// ─── User ─────────────────────────────────────────────────────────────────────

/** /users/{uid} */
export type ThemeMode = 'system' | 'light' | 'dark';

export interface User {
  uid: string;
  email: string;
  displayName: string;
  darkMode: boolean;
  /** KAN-665: absent means 'system', unless `darkMode` is true (chosen before the choice existed). */
  themeMode?: ThemeMode;
  /** UI language (KAN-252) — defaults to the device's system language until
   *  explicitly set. 'en' | 'pt-PT' (never pt-BR). */
  language?: 'en' | 'pt-PT';
  createdAt: FirebaseFirestoreTypes.Timestamp;
  /**
   * Unique handle chosen at sign-up (KAN-97).
   * Stored lowercase without the `@` prefix (e.g. `alice`).
   * Display as `@${username}` in the UI.
   * Case-insensitive — `alice` and `Alice` map to the same document.
   */
  username?: string;
  /** When the username was last set — enforces the 30-day change cooldown (KAN-97). */
  usernameUpdatedAt?: FirebaseFirestoreTypes.Timestamp;
  /**
   * KAN-650: the picture friends see, written by the server. Null once removed;
   * absent until the user chooses, when a Google account shows Google's.
   */
  photoURL?: string | null;
  /** Sum of points from all earned achievements (KAN-129). */
  totalPoints?: number;
  /** Distinct POI types at which the user has brushed at least one task (KAN-150). */
  brushedPoiTypes?: string[];
  /**
   * Achievement progress and earn state, keyed by AchievementType (KAN-129).
   * Embedded on the user doc — replaces the old achievements subcollection.
   */
  achievements?: AchievementsMap;
  /**
   * User-controlled feature preferences stored on the root user document.
   * Using a nested object keeps the root document flat for other flags.
   */
  /** Set to true once the user completes the guided first-run onboarding (KAN-140). */
  onboardingDone?: boolean;
  /**
   * Stamped the first time the Today screen mounts with no prior value
   * (KAN-245) — marks "the user has now had one full session to learn the
   * core app before any contextual suggestion is allowed to appear."
   * Never overwritten once set.
   */
  firstSessionSeenAt?: FirebaseFirestoreTypes.Timestamp;
  /** KAN-508 — Today opens, after the first session, that showed the light's first-days hint. */
  lanternHintOpens?: number;
  /** KAN-508 — set on the first tap on the light: the hint never shows again. */
  lanternTapped?: boolean;
  poiPreferences?: {
    /**
     * The Settings "Save battery when it's low" switch. When true, a low,
     * unplugged battery (or the phone's battery saver) puts the app on its
     * light search (services/battery.ts). Default: false (opt-in). KAN-516.
     */
    lowBatteryPause?: boolean;
    /**
     * Legacy (KAN-515): the old on/off switch. No end time is known for it, so
     * it reads as off and nothing writes it. See `highAccuracyUntil`.
     */
    highAccuracy?: boolean;
    /**
     * KAN-521 — when the high-accuracy window the user opened ends (epoch ms).
     * Null, absent or in the past: off.
     */
    highAccuracyUntil?: number | null;
    /**
     * Restraint, not permission (KAN-366). The proactive download is how the
     * app works and has no off switch; this only defers it to Wi-Fi for
     * someone roaming or on a metered plan.
     *
     * Default false — download on any connection. Measured at 21–36 KB per
     * kilometre, so cellular is an ordinary choice, not a concession.
     */
    wifiOnlyDownloads?: boolean;
    // `storeTuningEnabled` (KAN-74) may still exist on stored user docs; the
    // app no longer reads or writes it (KAN-515 retired Store fine tuning).
  };
  /**
   * Explicit home anchor (KAN-247) — set by the user in Settings, never
   * inferred. Optional; absent when the user hasn't set (or has cleared) it.
   * Never used server-side.
   */
  home?: {
    address: string;
    lat: number;
    lng: number;
    updatedAt: FirebaseFirestoreTypes.Timestamp;
  };
}

// ─── POI ──────────────────────────────────────────────────────────────────────

export type PoiType =
  | 'atm' | 'cafe' | 'supermarket' | 'mini_market' | 'pharmacy'
  | 'gas' | 'gym' | 'bank' | 'restaurant' | 'park'
  | 'library' | 'post' | 'store' | 'clinic' | 'salon'
  | 'bus' | 'school' | 'bakery' | 'florist' | 'bar' | 'ice_cream' | 'tattoo'
  | 'barber' | 'hairdresser' | 'nail_salon'
  // KAN-475. A search, not a kind of place: "get a haircut" does not say
  // whose hair, so it looks for both (POI_SEARCH_TYPES). Never a row's type.
  | 'haircut'
  | 'currency_exchange' | 'money_transfer' | 'financial_service'
  // KAN-502. A motoring club's errands: licence renewal, international
  // permits, travel documents, roadside assistance. ACP is the one we hold.
  | 'motoring_services'
  // KAN-510. Somewhere to leave a pet: dog daycare, pet hotel, a shopping
  // centre's pet-sitting area.
  | 'pet_sitting'
  // KAN-511. An estate agent's office.
  | 'real_estate_agency'
  // KAN-411. Repairs people find in a shopping centre and remember only
  // once they are standing in one. Vehicle repair is deliberately absent:
  // when a car breaks the user searches for it directly, so it is never a
  // "you happen to be nearby" errand.
  | 'phone_repair' | 'shoe_repair' | 'clothing_repair' | 'locksmith'
  | 'lottery' | 'tobacco' | 'tea' | 'juice' | 'luggage_storage'
  // KAN-412. Types the classifiers were already writing with nowhere for a
  // search to reach them — 64 such types held 75,977 rows. These are the
  // ones that pass the test: could a user plausibly write a task about
  // going there?
  //
  // The literals match the classifier's own keys exactly, so no
  // type_relation bridge is needed and the guard test has one rule rather
  // than three. `veterinary_care` and `electric_vehicle_charging_station`
  // are ugly as identifiers and correct as keys; the labels users see are
  // in copy.ts, not here.
  //
  // Deliberately NOT here, and left classified-but-unreachable rather than
  // deleted: car_repair (8,481) and the medical types — dentist 3,066,
  // hospital 1,400, medical_lab 933, physiotherapist 345. A broken car or a
  // dentist appointment is searched for by name at a specific address, never
  // stumbled upon. Pharmacy is the only medical errand the app needs.
  | 'butcher' | 'fishmonger' | 'laundry' | 'veterinary_care'
  | 'car_wash' | 'car_rental' | 'movie_theater' | 'yoga_studio'
  | 'playground' | 'electric_vehicle_charging_station'
  // KAN-408. Nature and Landmarks, taggable like any other type. The user
  // writes "visitar o castelo" and tags it; that is a task they chose, and
  // reaching the Nearby hero at a castle is the product working. The fear
  // this reverses — tourism outranking errands — only ever applied to the
  // app VOLUNTEERING a place, which is clusterLeisure's suggestion path and
  // is governed separately.
  //
  // Catalog-only, never quick-actionable: people reach for these
  // deliberately, and the creation carousel stays short.
  | 'amusement_park' | 'aquarium' | 'art_gallery' | 'beach'
  | 'botanical_garden' | 'bowling_alley' | 'brewery' | 'campground'
  | 'casino' | 'cemetery' | 'church' | 'community_center'
  | 'cultural_center' | 'golf_course' | 'hiking_area' | 'historical_landmark' | 'heritage_landmark'
  | 'mosque' | 'museum' | 'night_club' | 'rv_park'
  | 'spa' | 'stadium' | 'synagogue' | 'tennis_court'
  | 'tourist_attraction' | 'water_park' | 'winery' | 'zoo'
  // KAN-408, second pass. The first 28 came from the classifier's own
  // vocabulary; these came from the material actually waiting in
  // poi_candidate, none of which the classifier had a name for. Scenic
  // Lookout alone is 1,292 rows — a miradouro is the draw, and it had
  // nowhere to go.
  | 'viewpoint' | 'waterfall' | 'river' | 'mountain'
  | 'lake' | 'island' | 'surf_spot' | 'hot_spring'
  | 'nature_preserve' | 'plaza' | 'bridge' | 'lighthouse'
  | 'marina' | 'theatre' | 'music_venue';

/** All built-in POI types, in catalog display order. */
export const POI_CATALOG: { type: PoiType }[] = [
  // KAN-408 — Nature and Landmarks.
  { type: 'viewpoint' }, { type: 'waterfall' }, { type: 'river' }, { type: 'mountain' },
  { type: 'lake' }, { type: 'island' }, { type: 'surf_spot' }, { type: 'hot_spring' },
  { type: 'nature_preserve' }, { type: 'plaza' }, { type: 'bridge' }, { type: 'lighthouse' },
  { type: 'marina' }, { type: 'theatre' }, { type: 'music_venue' },
  { type: 'amusement_park' }, { type: 'aquarium' }, { type: 'art_gallery' }, { type: 'beach' },
  { type: 'botanical_garden' }, { type: 'bowling_alley' }, { type: 'brewery' }, { type: 'campground' },
  { type: 'casino' }, { type: 'cemetery' }, { type: 'church' }, { type: 'community_center' },
  { type: 'cultural_center' }, { type: 'golf_course' }, { type: 'hiking_area' }, { type: 'historical_landmark' }, { type: 'heritage_landmark' },
  { type: 'mosque' }, { type: 'museum' }, { type: 'night_club' }, { type: 'rv_park' },
  { type: 'spa' }, { type: 'stadium' }, { type: 'synagogue' }, { type: 'tennis_court' },
  { type: 'tourist_attraction' }, { type: 'water_park' }, { type: 'winery' }, { type: 'zoo' },
  { type: 'supermarket' }, { type: 'mini_market' }, { type: 'pharmacy' }, { type: 'atm' }, { type: 'cafe' },
  { type: 'restaurant' }, { type: 'store' }, { type: 'florist' }, { type: 'bakery' },
  { type: 'ice_cream' }, { type: 'tea' }, { type: 'juice' },
  { type: 'tattoo' },
  { type: 'phone_repair' }, { type: 'shoe_repair' }, { type: 'clothing_repair' },
  // KAN-476. Keys and locks; a shop that also repairs shoes carries both.
  { type: 'locksmith' },
  { type: 'lottery' }, { type: 'tobacco' }, { type: 'luggage_storage' },
  // KAN-412. Catalog and free-text only — none of these joins
  // QUICK_ACTIONABLE_POI_TYPES. People reach for them specifically ("find a
  // vet for today"), never by browsing a carousel, so the dictionary is
  // where the value is.
  { type: 'butcher' }, { type: 'fishmonger' }, { type: 'laundry' },
  { type: 'veterinary_care' }, { type: 'car_wash' }, { type: 'car_rental' },
  { type: 'movie_theater' }, { type: 'yoga_studio' }, { type: 'playground' },
  { type: 'electric_vehicle_charging_station' },
  { type: 'haircut' }, { type: 'barber' }, { type: 'hairdresser' }, { type: 'nail_salon' },
  { type: 'park' }, { type: 'gym' }, { type: 'bar' }, { type: 'library' }, { type: 'bank' },
  // Retained for existing documents and free-text lookup, but intentionally
  // outside the curated quick-actionable list below.
  { type: 'gas' }, { type: 'post' }, { type: 'clinic' },
  { type: 'salon' }, { type: 'bus' }, { type: 'school' },
  { type: 'currency_exchange' }, { type: 'money_transfer' }, { type: 'financial_service' },
  // KAN-502. Licences, travel documents, roadside assistance.
  { type: 'motoring_services' },
  // KAN-510. Leaving a pet somewhere while you do something else.
  { type: 'pet_sitting' },
  // KAN-511. Estate agencies.
  { type: 'real_estate_agency' },
];

/**
 * Both task creation carousels use this shortlist, ordered by how often a
 * task needs each place (KAN-647). Title rules can suggest any catalogue
 * type without adding it to the carousel.
 */
export const QUICK_ACTIONABLE_POI_TYPES: readonly PoiType[] = [
  'supermarket', 'pharmacy', 'atm', 'cafe', 'restaurant', 'bakery', 'store', 'gym',
  'florist', 'bar', 'park', 'ice_cream', 'library', 'mini_market', 'tobacco',
];

export function isQuickActionablePoiType(value: string | null | undefined): value is PoiType {
  return value != null && QUICK_ACTIONABLE_POI_TYPES.includes(value as PoiType);
}

/**
 * Display label for a built-in POI type — reads live from COPY (KAN-252)
 * rather than a static field on POI_CATALOG, so it stays language-aware.
 */
export function poiCatalogLabel(type: PoiType): string {
  return COPY.poiCatalog[type];
}

/** Is `value` one of the built-in catalog types (vs. a free-text POI)? */
export function isCatalogPoiType(value: string | null | undefined): value is PoiType {
  return value != null && POI_CATALOG.some(item => item.type === value);
}

/**
 * KAN-475. Task types that search for several place types at once. The
 * Worker resolves them through `type_relation`; the offline cache and the
 * centre inventory expand them with `searchTypesFor`, because their rows
 * are stored under the real types.
 */
export const POI_SEARCH_TYPES: Partial<Record<PoiType, readonly PoiType[]>> = {
  haircut: ['barber', 'hairdresser'],
};

/**
 * Types that keep their own places and are solved at another type's too: a
 * bakery answers a café task (owner, 2026-12-14), never the other way round.
 * The Worker's `type_relation` says the same for what it serves.
 */
export const POI_ALSO_SEARCH: Partial<Record<PoiType, readonly PoiType[]>> = {
  cafe: ['bakery'],
};

/** The place types a task of `type` is solved at: its expansion, or itself and any it also takes. */
export function searchTypesFor(type: string): readonly string[] {
  return POI_SEARCH_TYPES[type as PoiType] ?? [type, ...(POI_ALSO_SEARCH[type as PoiType] ?? [])];
}

/**
 * The search type a task type belongs to: `barber` and `hairdresser` are both
 * a `haircut`. Lets the task form treat picking a pill as refining the same
 * suggestion rather than replacing it. Any other type is its own family.
 */
export function poiSearchFamily(type: string): string {
  for (const [search, members] of Object.entries(POI_SEARCH_TYPES)) {
    if (type === search || members?.includes(type as PoiType)) { return search; }
  }
  return type;
}

/**
 * All built-in POI types, derived from POI_CATALOG. Used by the habitat
 * cache's prefetch (KAN-238) to warm the cache for every type regardless of
 * open tasks — a task created after caching (e.g. "buy aspirin" while
 * offline) must still find pharmacy candidates even though no pharmacy task
 * existed when the area was last refreshed online.
 */
export const ALL_POI_TYPES: PoiType[] = POI_CATALOG
  .map(c => c.type)
  // A search type has no rows of its own: prefetching it would file the same
  // barbershops twice, once under `haircut` and once under `barber`.
  .filter(type => !(type in POI_SEARCH_TYPES));

/**
 * POI types worth teaching a *brand* for (KAN-304): places that come as
 * multiple, chain-able stores where naming a favourite makes sense — a café,
 * a market, a gym. Excludes one-off/utility types (ATM, park, post, bus…)
 * where a brand name carries no signal. May grow later.
 */
export const TEACHABLE_POI_TYPES: PoiType[] = [
  'cafe', 'supermarket', 'gas', 'gym', 'restaurant', 'salon',
];

/** /users/{uid}/pois/{poiType} */
export interface PoiPreference {
  /**
   * Google Places primary type string. Built-in categories use one of the
   * PoiType values; custom categories may use any Places type (e.g. "gym").
   */
  type: string;
  /** Geofence radius in metres. */
  radiusMeters: number;
}

// ─── Task ─────────────────────────────────────────────────────────────────────

export type CategoryKey = 'work' | 'health' | 'errands' | 'personal';

/** One thing in the list inside a task (KAN-706). Not a task: no points, no achievement counts it. */
export interface ListLine {
  text: string;
  /** When it was written, in epoch milliseconds: the order of the list. */
  at: number;
  painted?: boolean;
  /** When it was painted, or the paint taken off, in epoch milliseconds: the newest wins (KAN-711). */
  paintedAt?: number;
  /** The place it was written for, as in `listPlace`: on a shared list it does not follow the task to another one (KAN-712). */
  for?: string;
}

/** /users/{uid}/tasks/{taskId} */
export interface Task {
  id: string;
  title: string;
  /** Built-in CategoryKey or a Firestore custom category ID (KAN-61). None when nobody chose one (KAN-705). */
  category?: string;
  done: boolean;
  /** Free-text description — optional, added in KAN-12. */
  description?: string;
  /** KAN-706: the list inside the task, by line id. Each line is saved by its own path. */
  list?: Record<string, ListLine>;
  /**
   * KAN-708: "As you go". The task stays open while places are marked as seen,
   * and ends only when the user brushes it. Read it with `isAsYouGo`.
   */
  asYouGo?: boolean;
  /** KAN-708: on a shared task only, this user's marks by id, for the friend. The user's own are in seenPlaces.ts. */
  seen?: Record<string, { name: string; at: number }>;
  /** KAN-708: the friend's marks, written by the server. */
  friendSeen?: Record<string, { name: string; at: number }>;
  /** Scheduled time in "HH:MM" format — optional. */
  time?: string;
  /**
   * The external source this task was imported from (KAN-84 / KAN-85).
   * Undefined for tasks created natively inside the app.
   */
  source?: 'google_tasks' | 'google_calendar' | 'eventkit_reminders' | 'eventkit_calendar';
  /**
   * Google Places primary type string this task is associated with — optional.
   * For built-in categories this is one of the four PoiType values; for custom
   * categories it may be any Google Places type (e.g. "gym", "restaurant").
   */
  poi?: string;
  /** Optional store subtype selected by the user for store tasks (KAN-315). */
  storeSubtype?: StoreSubtype;
  /** Optional cuisine preference selected for restaurant tasks. */
  restaurantFoodType?: RestaurantFoodType;
  /** Optional specific financial service selected for Financial service tasks. */
  financialServiceKind?: FinancialServiceKind;
  /** Canonical Gym/Bank brand required for matching, or an optional Store brand. */
  poiBrand?: string;
  /**
   * "Your gym" (KAN-544): the name the user typed for a gym task, for a small
   * chain the brand list does not have. It is text to match, never a place:
   * every served gym whose name carries all its words answers it. Gym tasks
   * only, and never alongside `poiBrand`.
   */
  poiNameQuery?: string;
  /**
   * Google Places ID of the hero/nearby place the user was next to when this
   * task was brushed away — undefined when no matching place was known at
   * brush time (KAN-226). Read by days out only; nothing is learned from it (KAN-627).
   */
  completedPlaceId?: string;
  /** Human-readable name of `completedPlaceId`, snapshotted at brush time. */
  completedPlaceName?: string;
  /** POI type of `completedPlaceId`, snapshotted at brush time. */
  completedPoiType?: string;
  /**
   * KAN-304 — the id of the trip whose area the user was inside when this task
   * was brushed, if any (live `PlaceContext.kind === 'trip'` at brush time).
   * Groundwork for later "things to do where you've been" — stored, never yet
   * surfaced.
   */
  completedTripId?: string;
  /** Local YYYY-MM-DD at brush time, null after undo. Older apps omit it. */
  completedDay?: string | null;
  /** Identifies the completion that supplied the day, even across older app writes. */
  completedDayAtMs?: number;
  /** Latest watch receipt in epoch milliseconds, retained through a phone undo. */
  lastWatchBrushAt?: number;
  /**
   * KAN-601 — the trip this task was added to, in the trip flow. Undefined for
   * every ordinary task. Not `completedTripId`, which is where it was brushed.
   */
  tripId?: string;
  /**
   * The trip's first day (YYYY-MM-DD), copied from the trip and moved with it:
   * the task is not listed before this day. Set whenever `tripId` is.
   */
  tripStartDate?: string;
  /**
   * KAN-414 — the day out (`Outing`) this task belongs to. Undefined for every
   * ordinary task, which behaves exactly as before.
   */
  outingId?: string;
  /**
   * The date (YYYY-MM-DD) a nearby alert last named this task. Set at all
   * means it has been named before (KAN-648).
   */
  poiAlertSeenDate?: string;
  /**
   * KAN-650: the friend this task was sent to, and whether they said yes. Both
   * marks are the server's, and the task stays on this list until one brushes it.
   */
  sharedWith?: { uid: string; username: string; state: 'waiting' | 'accepted' };
  /** KAN-650: the friend this task came from. */
  sharedFrom?: { uid: string; username: string; taskId: string };
  createdAt: FirebaseFirestoreTypes.Timestamp;
  completedAt?: FirebaseFirestoreTypes.Timestamp;
  /** The hour of the brush on the phone's clock (KAN-649). */
  completedHour?: number;
  /** KAN-684: metres in a straight line from home, and from the farthest of the day's other brushes. Never where. */
  strokeFromHomeM?: number;
  strokeApartM?: number;
  /** KAN-684: the kind of food, when the place next to the user serves what the task asks for. */
  completedFood?: string;
  /**
   * Legacy daily-list date. New code must not use this field to decide whether
   * a task is active: every pre-KAN-363 task has one, even when the user never
   * chose a date. It is retained so existing documents are not destructively
   * migrated and a future history view can still read their original data.
   */
  date?: string;
  /**
   * An explicit, optional local calendar date chosen by the user, in canonical
   * YYYY-MM-DD form. A task with
   * no scheduledDate remains active until it is brushed or deleted. Once this
   * date has passed, the task simply leaves the active list; it is never
   * deleted or moved automatically.
   */
  scheduledDate?: string;
  /** The first explicitly selected YYYY-MM-DD date, retained when “Tomorrow instead” moves a task. */
  originalScheduledDate?: string;
  /**
   * The latest explicit end-of-day decision. Its YYYY-MM-DD date identifies the handoff
   * it belongs to, so absence for a passed scheduled date truthfully means the
   * user did not answer rather than chose "Forget it".
   */
  dateHandoff?: {
    date: string;
    outcome: 'forgotten' | 'tomorrow';
    resolvedAt: FirebaseFirestoreTypes.Timestamp;
  };
  /**
   * Legacy original date retained from the former rollover model. New code
   * does not write it; Calendar compatibility may read it for old documents.
   */
  originDate?: string;
  /** True when this task has a local write not yet confirmed by the server (KAN-198). */
  pendingSync?: boolean;
  /**
   * KAN-248 — marks a date-bound, unscored task imported from a calendar
   * birthday event (or retroactively flagged via the edit-screen toggle).
   * It is a semantic task kind, not a POI type; birthdays have no place and
   * never earn points. Undefined for every other task.
   *
   * KAN-416 — 'keepsake': what a day out leaves behind ("Take some
   * pictures"). Lives only inside its day (`outingId` always set): no place,
   * never brushed, unscored, never in the task list, Nearby or a notification.
   */
  kind?: 'birthday' | 'keepsake';
  /**
   * KAN-416 — a keepsake's self-reported count, raised once the day ends.
   * An integer, 0 or more. No target, maximum or comparison, ever.
   */
  keepsakeCount?: number;
}

// ─── Category ─────────────────────────────────────────────────────────────────

/**
 * A task category — either one of the 4 built-in design-system categories
 * or a user-created custom category stored in Firestore.
 *
 * /users/{uid}/categories/{id}  (custom categories only — built-ins are derived
 * from design tokens and never written to Firestore)
 */
export interface Category {
  /** 'work' | 'health' | 'errands' | 'personal' for built-ins; Firestore ID for custom. */
  id: string;
  name: string;
  /** Hex colour string, e.g. one from `categories` or `categoryHues` in theme/tokens.ts. */
  color: string;
  // A category carries no place type. It used to (`poi`), and the Add Category
  // sheet asked for one, but a category is a colour and a name — where a task
  // happens belongs to the task (KAN-371). Documents written before this may
  // still hold a stale `poi`; nothing reads it.
  /** Built-in categories cannot be renamed, recoloured, or deleted. */
  isBuiltIn: boolean;
}

// ─── POI / category mapping constants ─────────────────────────────────────────

/** Which POI types can appear on tasks of each category. */
export const CATEGORY_POI_MAP: Record<CategoryKey, PoiType[]> = {
  errands:  ['supermarket', 'mini_market', 'atm', 'pharmacy', 'bank', 'currency_exchange', 'money_transfer', 'financial_service', 'post', 'store', 'bakery', 'florist', 'tobacco', 'luggage_storage', 'locksmith', 'motoring_services', 'pet_sitting', 'real_estate_agency'],
  health:   ['pharmacy', 'clinic', 'gym'],
  personal: ['cafe', 'restaurant', 'bar', 'park', 'salon', 'ice_cream', 'tattoo', 'haircut', 'barber', 'hairdresser', 'nail_salon'],
  work:     ['library', 'school'],
};

/** Maps the legacy Google fallback's supported PoiTypes to a Places type.
 *
 * Currency exchange and money transfer intentionally have no Google fallback:
 * Google exposes neither as a distinct searchable type, and mapping either to
 * Bank would return the wrong places. The Brush POI API remains authoritative.
 */
export const POI_GOOGLE_TYPES: Partial<Record<PoiType, string>> = {
  atm:         'atm',
  cafe:         'cafe',
  supermarket:  'supermarket',
  mini_market:  'convenience_store',
  pharmacy:     'pharmacy',
  gas:          'gas_station',
  gym:          'gym',
  bank:         'bank',
  restaurant:   'restaurant',
  park:         'park',
  library:      'library',
  post:         'post_office',
  store:        'store',
  clinic:       'doctor',
  salon:        'beauty_salon',
  barber:       'barber_shop',
  hairdresser:  'hair_care',
  nail_salon:   'nail_salon',
  bus:          'bus_station',
  school:       'school',
  bakery:       'bakery',
  ice_cream:    'ice_cream_shop',
  tattoo:       'tattoo_parlor',
  florist:      'florist',
  bar:          'bar',
};

/**
 * Maps our PoiType to the corresponding OpenStreetMap tag (key=value) used to
 * query the Overpass API for the offline habitat cache (KAN-228). Google
 * Places' ToS forbids long-term caching of coordinates, so the offline cache
 * is sourced from OSM instead — this is the OSM equivalent of
 * POI_GOOGLE_TYPES above.
 */
/**
 * One OSM tag selector. `value` is the primary/representative value; `values`
 * lists the full accepted set when a single value cannot express the concept
 * — `historical_landmark` is `historic=castle|monument|ruins|...`, not any one
 * of them. Read the accepted set through `osmTagValues`, never by hand, so the
 * query and the response filter can never disagree about what matches.
 */
export interface OsmTagSelector {
  key: string;
  value: string;
  values?: readonly string[];
  /**
   * A companion tag that must ALSO be present (KAN-408 review).
   *
   * Some OSM concepts need two tags to be themselves. `leisure=pitch` is
   * every pitch there is — football, basketball, padel — and only
   * `sport=tennis` alongside it means a tennis court. Without this the
   * selector typed every soccer field in the country as one.
   */
  where?: { key: string; value: string };
}

/** Every value this selector accepts. The single source of truth for both the
 *  Overpass clause and the filter applied to its response. */
export function osmTagValues(tag: OsmTagSelector): readonly string[] {
  return tag.values ?? [tag.value];
}

export const POI_OSM_TAGS: Record<PoiType, OsmTagSelector> = {
  // KAN-408 — Nature and Landmarks.
  viewpoint:                            { key: 'tourism', value: 'viewpoint' },
  waterfall:                            { key: 'waterway', value: 'waterfall' },
  river:                                { key: 'waterway', value: 'river' },
  mountain:                             { key: 'natural', value: 'peak' },
  lake:                                 { key: 'natural', value: 'water' },
  island:                               { key: 'place', value: 'island' },
  surf_spot:                            { key: 'sport', value: 'surfing' },
  hot_spring:                           { key: 'natural', value: 'hot_spring' },
  nature_preserve:                      { key: 'boundary', value: 'protected_area' },
  plaza:                                { key: 'place', value: 'square' },
  bridge:                               { key: 'man_made', value: 'bridge' },
  lighthouse:                           { key: 'man_made', value: 'lighthouse' },
  marina:                               { key: 'leisure', value: 'marina' },
  theatre:                              { key: 'amenity', value: 'theatre' },
  music_venue:                          { key: 'amenity', value: 'music_venue' },
  amusement_park:                       { key: 'tourism', value: 'theme_park' },
  aquarium:                             { key: 'tourism', value: 'aquarium' },
  art_gallery:                          { key: 'tourism', value: 'gallery' },
  beach:                                { key: 'natural', value: 'beach' },
  botanical_garden:                     { key: 'leisure', value: 'garden' },
  bowling_alley:                        { key: 'leisure', value: 'bowling_alley' },
  brewery:                              { key: 'craft', value: 'brewery' },
  campground:                           { key: 'tourism', value: 'camp_site' },
  casino:                               { key: 'amenity', value: 'casino' },
  cemetery:                             { key: 'landuse', value: 'cemetery' },
  church:                               { key: 'building', value: 'church' },
  community_center:                     { key: 'amenity', value: 'community_centre' },
  cultural_center:                      { key: 'amenity', value: 'arts_centre' },
  golf_course:                          { key: 'leisure', value: 'golf_course' },
  hiking_area:                          { key: 'leisure', value: 'nature_reserve' },
  // KAN-406's multi-value selector, preserved: "a historic place" has no
  // single tag value, and picking one silently drops the rest.
  historical_landmark:                  {
    key: 'historic',
    value: 'castle',
    values: [
      'castle', 'monument', 'memorial', 'ruins', 'archaeological_site',
      'fort', 'manor', 'monastery', 'tower', 'city_gate', 'aqueduct',
    ],
  },
  // KAN-578. Castles, forts, palaces and monasteries: a second type the registry gives a
  // landmark by the first word of its name. The OSM selector is only the Overpass fallback's.
  heritage_landmark:                    {
    key: 'historic',
    value: 'castle',
    values: ['castle', 'fort', 'monastery', 'aqueduct', 'city_gate'],
  },
  mosque:                               { key: 'building', value: 'mosque' },
  museum:                               { key: 'tourism', value: 'museum' },
  night_club:                           { key: 'amenity', value: 'nightclub' },
  rv_park:                              { key: 'tourism', value: 'caravan_site' },
  spa:                                  { key: 'leisure', value: 'spa' },
  stadium:                              { key: 'leisure', value: 'stadium' },
  synagogue:                            { key: 'building', value: 'synagogue' },
  tennis_court:                         { key: 'leisure', value: 'pitch', where: { key: 'sport', value: 'tennis' } },
  tourist_attraction:                   { key: 'tourism', value: 'attraction' },
  water_park:                           { key: 'leisure', value: 'water_park' },
  winery:                               { key: 'craft', value: 'winery' },
  zoo:                                  { key: 'tourism', value: 'zoo' },
  atm:         { key: 'amenity', value: 'atm' },
  cafe:        { key: 'amenity', value: 'cafe' },
  supermarket: { key: 'shop',    value: 'supermarket' },
  mini_market: { key: 'shop',    value: 'convenience' },
  pharmacy:    { key: 'amenity', value: 'pharmacy' },
  gas:         { key: 'amenity', value: 'fuel' },
  gym:         { key: 'leisure', value: 'fitness_centre' },
  bank:        { key: 'amenity', value: 'bank' },
  currency_exchange: { key: 'amenity', value: 'bureau_de_change' },
  money_transfer: { key: 'amenity', value: 'money_transfer' },
  financial_service: { key: 'office', value: 'financial' },
  // KAN-502. OSM has no motoring-club tag; ACP offices are mapped as
  // associations, when at all. The brand narrows it so the offline fallback
  // under-matches rather than serving every association in the country.
  pet_sitting: { key: 'amenity', value: 'animal_boarding' },
  real_estate_agency: { key: 'office', value: 'estate_agent' },
  motoring_services: { key: 'office', value: 'association', where: { key: 'brand', value: 'ACP' } },
  restaurant:  { key: 'amenity', value: 'restaurant' },
  park:        { key: 'leisure', value: 'park' },
  library:     { key: 'amenity', value: 'library' },
  post:        { key: 'amenity', value: 'post_office' },
  store:       { key: 'shop',    value: 'convenience' },
  clinic:      { key: 'amenity', value: 'clinic' },
  // salon is full service; hairdresser is hair only; barber is men's.
  salon:       { key: 'shop',    value: 'beauty' },
  haircut:     { key: 'shop',    value: 'hairdresser' },
  barber:      { key: 'shop',    value: 'hairdresser' },
  hairdresser: { key: 'shop',    value: 'hairdresser' },
  nail_salon:  { key: 'shop',    value: 'beauty' },
  bus:         { key: 'highway', value: 'bus_stop' },
  school:      { key: 'amenity', value: 'school' },
  bakery:      { key: 'shop',    value: 'bakery' },
  // amenity=ice_cream is the parlour you sit in; shop=ice_cream also exists
  // and is picked up server-side (supplement_osm_pois.py's TAG_TYPES).
  ice_cream:   { key: 'amenity', value: 'ice_cream' },
  tattoo:      { key: 'shop',    value: 'tattoo' },
  florist:     { key: 'shop',    value: 'florist' },
  bar:         { key: 'amenity', value: 'bar' },
  // KAN-411. A type listed here but absent from what Overpass is actually
  // asked for matches nothing (KAN-398's dead types, and KAN-405's
  // amenity=ice_cream). These tags are the well-established ones:
  //   craft=shoemaker  cobblers
  //   craft=tailor     alterations; shop=tailor is the retail twin
  //   shop=lottery     lottery retailers
  //   shop=tea         tea shops and rooms
  // shop=mobile_phone covers both selling and repair in OSM practice —
  // most Portuguese phone shops do both, and OSM has no widely used
  // repair-only tag.
  phone_repair:    { key: 'shop',  value: 'mobile_phone' },
  shoe_repair:     { key: 'craft', value: 'shoemaker' },
  locksmith:       { key: 'shop',  value: 'locksmith' },
  clothing_repair: { key: 'craft', value: 'tailor' },
  lottery:         { key: 'shop',  value: 'lottery' },
  tobacco:         { key: 'shop',  value: 'tobacco' },
  luggage_storage: { key: 'amenity', value: 'luggage_storage' },
  tea:             { key: 'shop',  value: 'tea' },
  // OSM has no settled juice tag. shop=beverages is the closest widely
  // used one, but it means drinks retail rather than a juice counter, so
  // this will under-match until KAN-405 checks what PT actually carries.
  juice:           { key: 'shop',  value: 'beverages' },
  // KAN-412. Tags chosen from what OSM actually carries in PT, measured in
  // KAN-405 — shop=butcher 1,153, shop=laundry 1,232, shop=seafood, and
  // leisure=playground 5,275 that the selector does not yet request.
  butcher:         { key: 'shop',    value: 'butcher' },
  fishmonger:      { key: 'shop',    value: 'seafood' },
  laundry:         { key: 'shop',    value: 'laundry' },
  veterinary_care: { key: 'amenity', value: 'veterinary' },
  car_wash:        { key: 'amenity', value: 'car_wash' },
  car_rental:      { key: 'amenity', value: 'car_rental' },
  movie_theater:   { key: 'amenity', value: 'cinema' },
  yoga_studio:     { key: 'leisure', value: 'fitness_centre' },
  playground:      { key: 'leisure', value: 'playground' },
  electric_vehicle_charging_station: { key: 'amenity', value: 'charging_station' },
};

/**
 * OSM tags for internal/supplementary search types that aren't user-facing
 * task categories (so they can't live in POI_OSM_TAGS, which is keyed to
 * the PoiType catalog) but still need offline OSM-backed caching — e.g.
 * shopping_mall for KAN-282's "One trip for all of these" mall detection,
 * which must work fully offline against the habitat cache the same way
 * every catalog type does, not just from a live Google search.
 */
export const SUPPLEMENTARY_OSM_TAGS: Record<string, OsmTagSelector> = {
  shopping_mall: { key: 'shop', value: 'mall' },
  // KAN-293 — leisure/cultural draws for the cluster box's companion line.
  // `park` is absent here on purpose: it's already a PoiType in
  // POI_OSM_TAGS, so it rides the normal prefetch without duplication.
  // KAN-408 — museum, aquarium, tourist_attraction and historical_landmark
  // graduated to real PoiTypes and now live in POI_OSM_TAGS. Leaving copies
  // here would be two sources of truth for one selector, and the lookup
  // prefers POI_OSM_TAGS, so the copies would be silently dead.
  // KAN-406. `tourism=attraction` used to be mapped under the bare name
  // `attraction`, which our own database has never once written — 0 rows,
  // against 128 for `tourist_attraction`. Two names for one concept, split
  // across two source vocabularies, so whichever one a lookup used it saw
  // half the world. One type now carries both: the D1 name, the OSM tag.
};

/**
 * Place types the errand-cluster box may mention as a leisure companion
 * ("Central Park is right there — fancy a walk?", KAN-293).
 *
 * COMMERCIAL NEUTRALITY: this list is a fixed, hand-authored set of OSM tag
 * types. It takes no partner, sponsor or revenue input of any kind, and
 * nothing may ever be added to it in exchange for payment. A place surfaces
 * here for exactly one reason — it is physically near the user's errands.
 * Monetization, if it ever arrives, attaches to the fulfilment action (the
 * ticket link) and never to detection, ranking or copy. See KAN-239.
 */
// Notable leisure / cultural places worth naming as you pass them on a trip
// (clusterLeisure). historical_landmark + tourist_attraction added so heritage
// sites — monasteries, castles, monuments — can surface too; they were a blind
// spot (e.g. Mosteiro de Alcobaça sits metres from a stop but is typed
// historical_landmark).
//
// This comment used to end "Both are already prefetched into the habitat
// cache." They were not: neither has an OSM tag mapping, so the prefetch's
// mappable-types filter dropped both before any fetch ran, and 1,865
// historical_landmark + 128 tourist_attraction rows in D1 stayed invisible
// (KAN-407).
/**
 * The recommendation groups (KAN-408).
 *
 * `PoiType` says WHAT a place is. These say what kind of outing it serves,
 * which is what the planned features ask: "what is worth seeing around
 * here". All of them feed the recommended set.
 *
 * **No group is a ranking tier.** `tourist_attraction` sits alongside the
 * historic places, not behind them — these names are classifier leaves, not
 * a hierarchy, and the same castle arrives as `historical_landmark` from one
 * source and `tourist_attraction` from another purely by how that source
 * described it. Ranking stays on physical signals, as
 * `clusterLeisure.compareSuggestions` already does.
 */
export const TOURISM_GROUPS = {
  // Somewhere outdoors, under the sky. A miradouro is the draw here — 1,292
  // Scenic Lookout rows were waiting with no type to land in.
  nature: [
    'beach', 'botanical_garden', 'campground', 'hiking_area', 'hot_spring',
    'island', 'lake', 'mountain', 'nature_preserve', 'park', 'river',
    'rv_park', 'surf_spot', 'viewpoint', 'waterfall',
  ],
  // Kept apart from the rest rather than filed under culture: someone
  // looking for a church on a Sunday morning is not sightseeing, and the
  // three faiths are one group because the intent is shared.
  religion: ['church', 'mosque', 'synagogue'],
  // Built, and old.
  historic: ['cemetery', 'historical_landmark', 'heritage_landmark'],
  // Built, and worth stopping at. `bridge`, `lighthouse` and `plaza` live
  // here rather than in nature: they are structures you go and look at.
  landmark: ['bridge', 'lighthouse', 'marina', 'plaza', 'tourist_attraction'],
  // Something on, or something to look at indoors.
  culture: ['art_gallery', 'cultural_center', 'museum', 'music_venue', 'theatre'],
} as const;

export type TourismGroup = keyof typeof TOURISM_GROUPS;

/**
 * Deliberately in NO group: amusement_park, aquarium, bowling_alley,
 * brewery, casino, community_center, golf_course, night_club, spa, stadium,
 * tennis_court, water_park, winery, zoo.
 *
 * They are real taggable types — someone does write "levar os miúdos ao
 * zoo" — but they are entertainment and amenities rather than the kinds of
 * outing this models. Forcing a bowling alley into a group to make the
 * partition total would make every group mean less, and a group that means
 * less is one a feature cannot act on.
 */
export function tourismGroupFor(poiType: string): TourismGroup | null {
  for (const [group, types] of Object.entries(TOURISM_GROUPS)) {
    if ((types as readonly string[]).includes(poiType)) { return group as TourismGroup; }
  }
  return null;
}

export const CLUSTER_LEISURE_TYPES = ['park', 'museum', 'aquarium', 'historical_landmark', 'tourist_attraction'] as const;

export type ClusterLeisureType = typeof CLUSTER_LEISURE_TYPES[number];

/**
 * Can the POI API answer for this type? (KAN-407.)
 *
 * The habitat prefetch used to accept only OSM-mappable types, because a type
 * with no OSM tag could never satisfy a freshness check judged purely on
 * `osm_fetched_at` and would re-fetch forever. KAN-366 ended that: the
 * prefetch goes through `searchNearbyPlaces` (our API first, Overpass second)
 * and counts a row anchored by any source as real coverage. So an OSM tag stopped
 * being the price of admission — but the filter stayed, and kept the two
 * heritage types out.
 *
 * Deliberately NOT "anything goes". A task can carry a free-text POI the user
 * typed themselves, and those match nothing in either source: they would come
 * back empty forever and retry on every cooldown. This admits the vocabulary
 * we actually import — catalog types and the fixed leisure set — and nothing
 * else.
 */
export function isPoiApiServableType(poiType: string): boolean {
  return isCatalogPoiType(poiType)
    || (CLUSTER_LEISURE_TYPES as readonly string[]).includes(poiType);
}

/**
 * Under this distance a place is "at your feet" — the orange hero zone.
 *
 * One authority, because two consumers decide the same thing with it and
 * must never drift apart (KAN-419): `proximity.ts` picks the hero POI type,
 * fires the notification and remembers what it told; `NearbyCard` decides
 * which tasks render as hero cards. The card ORs its own distance filter
 * with the engine's verdict — `heroEntries.length > 0 || nearbyPoiType !==
 * null` — so a divergence is incoherent either way round: a wider card
 * radius renders heroes that never notified, a narrower one leaves the
 * orange state on with no card to show.
 *
 * It lives here rather than in `proximity.ts` for a concrete reason. The
 * card's only other link to the engine is `import type { PlacesMap }`,
 * which TypeScript erases, so the card has no runtime dependency on the
 * engine at all. Importing a *value* from `proximity.ts` would pull
 * `@notifee/react-native` into the card's module graph, which fails outright
 * under Jest. A dependency-light module both sides already use keeps them
 * agreeing on the number without coupling their runtime graphs.
 *
 * Distinct from `NEARBY_RADIUS` (400), `HOME_RADIUS_M`, `HABITAT_RADIUS_M`
 * and `POI_GEOFENCE_RADIUS` below — different quantities, never merged. Also
 * distinct from `clusterLeisure.ts`'s `LEISURE_NEAR_STOP_RADIUS_M`, which is
 * the same number and a different meaning.
 */
export const HERO_RADIUS_M = 100;

/**
 * Nearby's ruler: under this distance a place is in the Nearby card (hero or
 * "also close"). Lives here, beside HERO_RADIUS_M, for the same reason:
 * dependency-light modules (the cluster row, KAN-504) need the number without
 * a runtime import from proximity.ts, which re-exports it.
 */
export const NEARBY_RADIUS = 400;

/**
 * KAN-504 — how far an offer may reach: when Nearby is silent, the quiet
 * cluster row may name places up to this far. Its own meaning: not
 * NEARBY_RADIUS (what is "here"), not HABITAT_RADIUS_M (how far prefetch
 * learns, never what the user is shown). Owner, 2026-12-08: 2 000 m.
 */
export const CLUSTER_REACH_M = 2_000;

/**
 * One trip's stops sit within this of the stop it is planned around
 * (KAN-281, oneTripForAll.ts). The cluster row (KAN-504) counts tasks with the
 * same ruler, so the trip it opens can always be planned.
 */
export const ROUTE_CLUSTER_RADIUS_M = 200;

/** Default geofence radius in metres per POI type. */
export const POI_GEOFENCE_RADIUS: Record<PoiType, number> = {
  // KAN-408 — an area, not a shopfront: a beach or a hiking route is
  // somewhere you are, not a door you stand at.
  viewpoint:                            150,
  waterfall:                            200,
  river:                                500,
  mountain:                             1000,
  lake:                                 500,
  island:                               1000,
  surf_spot:                            300,
  hot_spring:                           200,
  nature_preserve:                      1000,
  plaza:                                100,
  bridge:                               200,
  lighthouse:                           200,
  marina:                               300,
  theatre:                              100,
  music_venue:                          100,
  amusement_park:                       300,
  aquarium:                             100,
  art_gallery:                          75,
  beach:                                500,
  botanical_garden:                     300,
  bowling_alley:                        75,
  brewery:                              100,
  campground:                           300,
  casino:                               100,
  cemetery:                             200,
  church:                               100,
  community_center:                     100,
  cultural_center:                      100,
  golf_course:                          500,
  hiking_area:                          1000,
  historical_landmark:                  200,
  heritage_landmark:                    200,
  mosque:                               100,
  museum:                               100,
  night_club:                           75,
  rv_park:                              300,
  spa:                                  100,
  stadium:                              300,
  synagogue:                            100,
  tennis_court:                         100,
  tourist_attraction:                   200,
  water_park:                           300,
  winery:                               200,
  zoo:                                  300,
  atm:         50,
  pharmacy:    50,
  cafe:        75,
  supermarket: 75,
  mini_market: 50,
  gas:         75,
  gym:         100,
  bank:        50,
  currency_exchange: 50,
  money_transfer: 50,
  financial_service: 50,
  motoring_services: 50,
  pet_sitting: 50,
  real_estate_agency: 50,
  restaurant:  75,
  park:        150,
  library:     75,
  post:        50,
  store:       75,
  clinic:      75,
  salon:       50,
  haircut:     50,
  barber:      50,
  hairdresser: 50,
  nail_salon:  50,
  bus:         100,
  school:      100,
  bakery:      75,
  ice_cream:   50,
  tattoo:      50,
  florist:     75,
  bar:         75,
  // KAN-411. Small shopfronts, so tight radii — a cobbler or a lottery
  // counter is a doorway, not a forecourt.
  phone_repair:    50,
  shoe_repair:     50,
  locksmith:       50,
  clothing_repair: 50,
  lottery:         50,
  tobacco:         50,
  luggage_storage: 50,
  tea:             50,
  juice:           50,
  // KAN-412. Small shopfronts stay tight; a playground and a charging
  // station are open areas you approach rather than doorways.
  butcher:         50,
  fishmonger:      50,
  laundry:         50,
  veterinary_care: 50,
  car_wash:        75,
  car_rental:      75,
  movie_theater:   75,
  yoga_studio:     50,
  playground:      100,
  electric_vehicle_charging_station: 75,
};

// ─── Points & Achievements ────────────────────────────────────────────────────

/**
 * All valid reasons a point can be awarded (KAN-63).
 * The server gives points (functions/src/rewards.ts); the app never writes them.
 */
export type PointsReason =
  | 'task_completed'       // 1 point per completed task (KAN-31)
  | 'achievement_bonus'    // bonus when an achievement is unlocked
  | 'daily_complete_bonus' // bonus for completing the full daily list
  | 'streak_bonus'         // extra point for consecutive days
  | 'onboarding_bonus';    // Day-1 first-brush reward (KAN-140)

/**
 * All achievement types the app can award.
 *
 * Naming convention:
 *   - Global (awarded once ever):  '<name>'             e.g. 'first_task'
 *   - Date-scoped (once per day):  '<name>'  — the doc ID carries the date
 *                                              e.g. 'daily_complete_2026-05-29'
 */
/** KAN-684: every achievement, each earned once. What earns it is in functions/src/rewards.ts. */
export type AchievementType =
  | 'first_task' | 'first_brush' | 'right_place' | 'worth_wait' | 'custom_cat' | 'out_about'
  | 'challenge_winner' | 'challenge_tie' | 'task_shared' | 'friend_task' | 'sushi' | 'pizza'
  | 'bakery' | 'ice_cream' | 'coffee_first' | 'the_usual' | 'full_cupboards' | 'flowers'
  | 'library' | 'park' | 'post' | 'fresh_cut' | 'beach' | 'museum'
  | 'landmark' | 'gym' | 'ten_kinds' | 'twenty_kinds' | 'before_birds' | 'night_owl'
  | 'long_wait' | 'three_in_one' | 'far_10' | 'far_100' | 'all_over'
  | 'trip_task' | 'day_out' | 'friends_3' | 'strokes_10' | 'strokes_50' | 'strokes_100'
  | 'strokes_250';

/**
 * Entry inside the `users/{uid}.achievements` map (KAN-129).
 * The map key is the AchievementType string.
 */
export interface AchievementEntry {
  /** Timestamp of first earn. Null / absent = not yet earned. */
  earnedAt: FirebaseFirestoreTypes.Timestamp | null;
  /** How many times this achievement has been earned (0 = not earned). */
  earnCount: number;
  /** Current progress toward the unlock condition. */
  progress: number;
  /** Condition threshold (e.g. 5 for five tasks near cafés). */
  target: number;
}

/** The full achievements map embedded on the user document. */
export type AchievementsMap = Partial<Record<AchievementType, AchievementEntry>>;

/**
 * /users/{uid}/pointsHistory/{id}
 *
 * One document per point awarded. Used for the points history screen (KAN-33)
 * and as the source of truth if `totalPoints` ever needs to be recomputed.
 */
export interface PointsHistoryEntry {
  /** Firestore document ID (auto-generated). */
  id: string;
  /** The task that earned the point. */
  taskId: string;
  /** Snapshot of the task title at completion time. */
  taskTitle: string;
  awardedAt: FirebaseFirestoreTypes.Timestamp;
  /** Points awarded — always 1 in v1; kept for future multi-point awards. */
  points: number;
  /**
   * Why the point was awarded — discriminated union for future extensibility.
   * New types added in KAN-63:
   *   'achievement_bonus'     — bonus when an achievement is unlocked
   *   'daily_complete_bonus'  — bonus for completing the full daily list
   *   'streak_bonus'          — extra point for consecutive days
   */
  reason: PointsReason;
}

/**
 * /users/{uid}/achievements/{achievementId}
 *
 * Document ID rules:
 *   - Global achievements  →  achievementId = type  (e.g. 'first_task')
 *   - Date-scoped ones     →  achievementId = `${type}_${YYYY-MM-DD}`
 *                              (e.g. 'daily_complete_2026-05-29')
 *
 * Using the ID as the natural key makes writes idempotent — awarding the same
 * achievement twice simply overwrites with identical data.
 */
// ─── Notification / User Preferences (KAN-120 / Track B) ─────────────────────

/**
 * Firestore: users/{uid}/userPreferences/prefs
 *
 * Single document that stores all per-user notification toggles and related
 * metadata. Merged-write safe — use `setDoc(..., { merge: true })`.
 */
export interface UserPreferences {
  // ── Three notification channels (KAN-303) ──
  // "When I'm out": proximity alerts (notif_nearby_enabled).
  /** Whether to fire local proximity alerts when near a POI type with pending tasks. KAN-142. */
  notif_nearby_enabled:     boolean;
  // "Daily": the morning check-in, with its user-set reminder time.
  eodReminder:              { enabled: boolean; time: string };  // KAN-120 — morning
  // "From people": shared tasks from friends. KAN-303 — default on.
  sharedTasks:              boolean;

  // Friend-activity pushes — gated server-side (onFriendActivity), not on the
  // notifications screen. KAN-125.
  friendActivity:           boolean;
  /** Updated on every app foreground. */
  lastOpenedAt?:            FirebaseFirestoreTypes.Timestamp;
  /**
   * Per-actor last-nudge timestamps for friend activity (KAN-125).
   * Key = actor UID; value = last time a friend-activity nudge was sent from that actor.
   * Written by the onFriendActivity Cloud Function — not read by the RN app.
   */
  lastFriendNudgeFrom?: Record<string, FirebaseFirestoreTypes.Timestamp>;
}

/** Sensible defaults applied before a user has ever saved preferences. */
export const DEFAULT_USER_PREFERENCES: Omit<
  UserPreferences,
  | 'lastOpenedAt'
  | 'lastFriendNudgeFrom'
> = {
  notif_nearby_enabled:  true,
  eodReminder:           { enabled: true, time: '08:00' },
  sharedTasks:           true,
  friendActivity:        true,
};

export interface Achievement {
  /**
   * Firestore document ID.
   * Equals `type` for global achievements; `${type}_${date}` for date-scoped.
   */
  id: string;
  type: AchievementType;
  earnedAt: FirebaseFirestoreTypes.Timestamp;
  /** Optional contextual data — e.g. `{ date: '2026-05-29' }` for daily_complete. */
  metadata?: Record<string, unknown>;
}

// ─── Task import (KAN-83 / KAN-84 / KAN-85) ──────────────────────────────────

/**
 * Result returned by every import connector.
 * Connectors live in src/services/import.ts; the UI (ImportTasksSection) only
 * depends on this shape.
 */
export interface ImportResult {
  /** Number of tasks written to Firestore. */
  imported: number;
  /** Tasks skipped because an identical title already existed (case-insensitive). */
  skipped: number;
  /** Tasks that failed to write. */
  failed: number;
  /** User actively declined the OAuth scope prompt — not an error, no retry needed. */
  cancelled: number;
}

// ─── Screen UiState types (KAN-57) ───────────────────────────────────────────
//
// Discriminated unions that replace separate loading-flag + data-array state.
// Each union covers all three cases: loading, success, and error.
//
// Pattern (NowInAndroid / TypeScript):
//   | { status: 'loading' }                    — data in flight
//   | { status: 'success'; <payload> }         — data available
//   | { status: 'error';   message: string }   — retrieval failed, show feedback
//
// Kept in types/index.ts so KAN-59's custom hooks can import them without
// a dependency cycle.

/** UiState for a list of today's tasks (TodayScreen). */
export type TasksUiState =
  | { status: 'loading' }
  | { status: 'success'; tasks: Task[] }
  | { status: 'error';   message: string };

/** UiState for the custom categories list (CategoriesScreen). */
export type CategoriesUiState =
  | { status: 'loading' }
  | { status: 'success'; categories: Category[] }
  | { status: 'error';   message: string };

/** UiState for a month's tasks (CalendarScreen). */
export type MonthTasksUiState =
  | { status: 'loading' }
  | { status: 'success'; tasks: Task[] }
  | { status: 'error';   message: string };

// ─── Legacy calendar types (kept for backward compatibility) ──────────────────

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  date: DateString;
  startTime: string;
  endTime: string;
  color: string;
}

/** @deprecated Use CalendarEvent. */
export type Event = CalendarEvent;

export type MarkedDates = Record<DateString, { marked: boolean; dotColor: string }>;

// ─── Challenges (KAN-651) ────────────────────────────────────────────────────

export interface ChallengeParticipant {
  username:       string;
  photoURL:       string | null;
  status:         'pending' | 'accepted';
  completedCount: number;
  joinedAt?:      FirebaseFirestoreTypes.Timestamp;
}

/**
 * First to `goalCount` tasks, or the most by the end of `until` (YYYY-MM-DD). A
 * surprise painting (KAN-685) is no race: this app doesn't show it until KAN-687.
 */
export interface ChallengeKind {
  type:       'goal' | 'time' | 'painting';
  goalCount?: number;
  until?:     string;
}

/** Someone's own words, or the id of a ready picture (KAN-686). */
export type PaintingIdea = { words: string } | { ready: string };

/** /challenges/{challengeId}: written only by the server (functions/src/challenges.ts). */
export interface Challenge extends ChallengeKind {
  id:           string;
  /** When `until` ends, where the one who made it is. */
  endsAt?:      FirebaseFirestoreTypes.Timestamp;
  /** When it started; before that, set for a group only, when it will. */
  startsAt?:    FirebaseFirestoreTypes.Timestamp;
  createdBy:    string;
  participants: Record<string, ChallengeParticipant>;
  members:      string[];
  status:       'waiting' | 'active' | 'ended';
  result?:      'won' | 'tie' | 'none' | 'not_started' | 'cancelled' | 'finished' | 'no_picture';
  /** Who won, or everyone tied. */
  top?:         string[];
  createdAt:    FirebaseFirestoreTypes.Timestamp;
  endedAt?:     FirebaseFirestoreTypes.Timestamp;
  /** A painting: the tasks it takes, all together, and how many it has. */
  total?:       number;
  painted?:     number;
  /** On its way, at `paintings/{id}.jpg` in Storage, or deleted. */
  picture?:     'making' | 'ready' | 'gone';
  /** What it was, once finished. Before that, its creator reads /challenges/{id}/secret/idea. */
  idea?:        PaintingIdea;
  /** For a finished painting, when its picture goes. */
  wakeAt?:      FirebaseFirestoreTypes.Timestamp;
}

// ─── Friends (KAN-650) ────────────────────────────────────────────────────────

/** What one user may see of another. Never the name or the email. */
export interface Person {
  uid:      string;
  /** Without the @. */
  username: string;
  photoURL: string | null;
}

/** How a person stands to the user. */
export type Relation = 'self' | 'friend' | 'invited' | 'invitedYou' | 'none';

/** A friend, or anyone else, as the server shows them. Points and achievements: friends only. */
export interface FriendProfile extends Person {
  relation:      Relation;
  totalPoints?:  number;
  achievements?: { type: AchievementType; earnedAt: number | null }[];
}

interface RequestBase {
  id:        string;
  /** The uid of who sent it. */
  from:      string;
  username:  string;
  photoURL:  string | null;
  createdAt: FirebaseFirestoreTypes.Timestamp;
}

export interface InviteRequest extends RequestBase { type: 'invite' }

export interface TaskRequest extends RequestBase {
  type:   'task';
  taskId: string;
  task:   Pick<Task, 'title' | 'category' | 'poi' | 'poiBrand' | 'poiNameQuery'
    | 'storeSubtype' | 'restaurantFoodType' | 'financialServiceKind' | 'description'>;
  /** The name of the sender's own category, whose id means nothing here. */
  categoryName?: string;
}

export interface ChallengeRequest extends RequestBase {
  type:        'challenge';
  challengeId: string;
  challenge:   ChallengeKind;
  /** The usernames of everyone else invited. */
  others:      string[];
}

/** /users/{uid}/requests/{id}: waits there until the user answers. */
export type FriendRequest = InviteRequest | TaskRequest | ChallengeRequest;

/**
 * pendingNotifications/{uid}/items/{id}, written by the server. The phone shows
 * it and deletes it, which is how the server knows it arrived.
 */
export interface PendingNotification {
  id:          string;
  type:        string;       // 'friend_*', 'challenge_*' or 'achievement'
  title:       string;
  body:        string;
  /** Not to be shown, by the user's choice or because there is nothing to say. The lists still changed. */
  silent?:     boolean;
  data?:       Record<string, string>;
  createdAt:   FirebaseFirestoreTypes.Timestamp;
}

// ─── Trip (KAN-234) ───────────────────────────────────────────────────────────

/** The 3 area-size presets offered in the Trip Planner flow. */
export type TripRadiusPreset = 'town' | 'town_and_around';

/**
 * /users/{uid}/trips/{tripId} — a manually-downloaded offline area for
 * travel. First-class entity (not just a cache region) so it can carry
 * dates, appear on the Calendar, and serve as the extension point for a
 * future Vacation Planner (KAN-239) — do not collapse this into the habitat
 * cache's SQLite table.
 */
export interface Trip {
  id: string;
  /** Free-text destination label as typed/selected, e.g. "Faro, Portugal". */
  destination: string;
  /** Google Place ID the destination resolved to. */
  placeRef: string;
  /**
   * Center coordinates snapshotted at download time — this is the trip's own
   * datum (a destination the user chose), not a re-cached POI, so Google
   * Places' no-long-term-coordinate-caching ToS (see maps.ts/habitatCache.ts)
   * doesn't apply to it the way it does to individual POI rows.
   */
  centerLat: number;
  centerLng: number;
  /** YYYY-MM-DD — optional; the flow encourages but doesn't require dates. */
  startDate?: string;
  endDate?: string;
  /** Meters — one of tripDownload.ts's TRIP_RADIUS_PRESETS values. */
  areaRadius: number;
  /** Joins to habitatCache's habitat_places.cache_area_id. */
  cacheAreaId: string;
  /** Epoch ms this trip's cached rows are considered valid until. */
  expiresAt: number;
  /** Set once the day-before-departure pre-refresh has run, so it isn't repeated every app open during the trip window. */
  preRefreshedAt?: number;
  /** Version of the Cloudflare SQLite export imported into this trip's local cache. */
  cloudflareExport?: {
    placeId: string;
    buildId: string;
    /** The largest area imported from this build; prevents reusing a smaller cache after radius expansion. */
    radiusMeters: number;
    downloadedAt: number;
  };
  /**
   * KAN-246 — absent (undefined) for a regular future/destination trip.
   * `'offgrid'` marks a now + duration connectivity window instead (center =
   * current location or a chosen override, startDate = today, expiresAt =
   * precise end time, no day-level grace margin). Off-grid trips never
   * appear on the Calendar and are excluded from "Where we've been" — a
   * Tuesday hike is not a trip memory.
   */
  kind?: 'offgrid';
  createdAt: FirebaseFirestoreTypes.Timestamp;
}

/** The coarse part of the day a day out is for (KAN-414). A day with none is
 *  All day (KAN-596). */
export type OutingWindow = 'morning' | 'afternoon' | 'evening' | 'allDay';

/**
 * KAN-596: the local hour a timed day out ends at, on its own date (24 is
 * midnight). All day has none: it keeps KAN-415's and KAN-566's endings.
 */
export const OUTING_WINDOW_END_HOUR: Record<Exclude<OutingWindow, 'allDay'>, number> = {
  morning:   13,
  afternoon: 19,
  evening:   24,
};

/**
 * /users/{uid}/outings/{outingId} — a day out (KAN-414): one place, one day,
 * and the things the user wants out of it (tasks join by `Task.outingId`).
 *
 * Deliberately not a `Trip`: no radius, no cache area, no expiry, no end date.
 * Anything longer than one day is a trip. The place is a label and a centre —
 * never a place id (KAN-353).
 */
export interface Outing {
  id: string;
  /** "Belém" — as the user chose it. */
  destination: string;
  centerLat: number;
  centerLng: number;
  /** YYYY-MM-DD — the one day. */
  date: string;
  window?: OutingWindow;
  /** The learned trip area this day sits inside, when there is one. */
  tripId?: string;
  /** KAN-530: one notification that morning, only when switched on. */
  notifyMorning?: boolean;
  /** KAN-415: when the user arrived. */
  arrivedAt?: FirebaseFirestoreTypes.Timestamp;
  /** KAN-415: when the day ended — the user ended it, brushed its last line,
   *  left after arriving, or a backstop closed it (KAN-566: midnight for a day
   *  never arrived at; Home or the end of the next date for one arrived at).
   *  Never unset. */
  endedAt?: FirebaseFirestoreTypes.Timestamp;
  /** KAN-532: a memory of a day nobody set up. */
  unplanned?: boolean;
  /** KAN-416: named places the user was within HERO_RADIUS_M of while the day
   *  was live, from the proximity engine's own settled searches. First-seen
   *  order, at most NEAR_PLACES_MAX. No place id, no coordinates (KAN-353). */
  nearPlaces?: NearPlace[];
  /** KAN-416: "Anything else from today?" was answered; it is not asked again. */
  keepsakesAnswered?: boolean;
  /** KAN-418: "Not today" on the landmark line; it is not offered again for this day. */
  leisureDismissed?: boolean;
  /** KAN-566: the last settled fix that found the user still there while the
   *  day was live. The memory's end hour comes from this, never from when a
   *  backstop closed the day. */
  lastSeenAt?: FirebaseFirestoreTypes.Timestamp;
  createdAt: FirebaseFirestoreTypes.Timestamp;
}

/** KAN-416 — a place a day out passed close to: its name and its kind only. */
export interface NearPlace {
  name: string;
  poiType: string;
}

/**
 * /users/{uid}/mallSnapshot/current — the single currently-active mall
 * snapshot, if any (KAN-237). Singleton (not a collection like Trip) since
 * only one mall can be "learned" at a time via the Profile toggle.
 */
export interface MallSnapshot {
  placeId: string;
  name: string;
  centerLat: number;
  centerLng: number;
  /** Meters — mallSnapshots.ts's MALL_SNAPSHOT_DOWNLOAD_RADIUS_M. */
  radius: number;
  /** Joins to habitatCache's habitat_places.cache_area_id — fixed constant, see mallSnapshots.ts. */
  cacheAreaId: string;
  /** Epoch ms — short-term per Google Places ToS (session/visit scale). */
  expiresAt: number;
  createdAt: FirebaseFirestoreTypes.Timestamp;
}
