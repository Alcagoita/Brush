/**
 * proximity.ts — POI proximity detection engine.
 *
 * Flow:
 *   1. On start: one background Places API search within NEARBY_RADIUS_M.
 *   2. Results split by distance:
 *        < HERO_RADIUS_M   → orange hero card (nearbyPoiType set)
 *        < NEARBY_RADIUS_M → grey "approaching" card (poiPlaces entry)
 *   3. The foreground position watcher (useProximityEngine, KAN-377)
 *      re-runs the search when the user has moved far enough from the last
 *      search origin — distance, not time, triggers it.
 *   4. No native geofences needed for card display — distance is computed
 *      directly from the search results.
 *
 * Notifications (KAN-28, KAN-625, KAN-648):
 *   Follows the orange hero cards. One alert per place: a task is told about
 *   again at another place that solves it, or at the same one once the user
 *   has moved away. Everything on the cards is named in one notification that
 *   replaces the last one. Held during quiet hours.
 *
 * Habitat POI cache (KAN-228):
 *   Every successful live search opportunistically feeds the offline habitat
 *   cache (habitatCache.ts) — Google hits seed its cross-source identity
 *   table, and a stale-check triggers a background OSM refresh around the
 *   same origin. Deferred via InteractionManager so the synchronous SQLite
 *   writes never delay this search's own hero-card/notification result.
 *
 * Cache-backed offline proximity (KAN-229):
 *   When a live search fails while offline, the cache answers instead
 *   (queryHabitatCache impersonates searchNearbyPlaces's return shape) and
 *   the search is queued (KAN-205) so a live refresh replaces it on
 *   reconnect. Live results are reconciled against the cache's cross-source
 *   identity table (findExistingPlaceId) before the hero split runs: a
 *   place already known to both sources gets the same internal id
 *   regardless of which one answered, so the Nearby card's carousel and the
 *   memory of places already told don't reset on a source flip. A
 *   place with no cache counterpart yet keeps its own Google placeId
 *   unchanged (never invented — see findExistingPlaceId's docs).
 *
 * Offline expectations messaging (KAN-236):
 *   A cache miss (nothing cached near this position) fires a one-time,
 *   once-per-session toast telling the user they've walked beyond what the
 *   cache knows — but only when the cache has data *somewhere* (hasCachedPlaces).
 *   If the cache is empty everywhere (fresh install/new phone), the app stays
 *   quiet rather than showing a coverage toast.
 *
 * Favourite brands (KAN-304, KAN-627):
 *   setFavouritePlaces feeds in the brands the user picked. None is learned
 *   from brushes. A favourite only ever affects which PLACE represents the
 *   type that already won the cross-type hero race on true distance — applied
 *   strictly after heroType is locked in, so it can never change WHICH type
 *   wins by inflating the distance used for that comparison. Within the winning
 *   type, the favourite is preferred as the displayed/notified place over an
 *   arbitrary closer stranger, but only when it is itself within HERO_RADIUS_M
 *   on its own real distance.
 *
 * Habitat cache prefetch — curated POI allowlist (KAN-238 / KAN-317):
 *   The habitat cache's OSM-backed refresh (refreshHabitatCacheIfStale) is
 *   fed the built-ins plus the curated supported Google place types, not just
 *   this tick's open-task types — a task created after caching (e.g. "buy
 *   aspirin" offline, no prior pharmacy task) must still find candidates.
 *   Unsupported saved custom category types are ignored so the prefetch cannot
 *   drift back to the full provider taxonomy. Only the refresh/seed side
 *   changes; queryHabitatCache and the live Places search both stay filtered
 *   to this tick's actual open-task types, unchanged.
 */

import notifee, { AndroidImportance } from '@notifee/react-native';
import NetInfo from '@react-native-community/netinfo';
import { isUpdateNeeded } from '../utils/updateNeeded';
import { InteractionManager, Platform } from 'react-native';
import { Coordinates, getLastKnownPosition, getPositionLowAccuracy, setTrackingKeptInBackground } from './geolocation';
import { getDistanceMeters, searchNearbyPlaces, NearbyPlace, placeTypeLabel, PoiSearchSource, PoiCoverageStatus, isPoiSearchDegraded } from './maps';
import { markAllPoiAlertsSeen } from './firestore';
import { LEISURE_NEAR_STOP_RADIUS_M } from './clusterLeisure';
import { Task, ALL_POI_TYPES, CLUSTER_LEISURE_TYPES, HERO_RADIUS_M, NEARBY_RADIUS, Trip, MallSnapshot } from '../types';
import { SUPPORTED_GOOGLE_PLACE_TYPES } from '../constants/googlePlaceTypes';
import { ACTION_MARK_DONE, ACTION_SEEN_IT, CATEGORY_SEEN_IT } from './notifications';
import { isAsYouGo } from './asYouGo';
import { displayPlaceName } from './poiName';
import { allPainted, openLines } from './taskList';
import { COPY } from '../constants/copy';
import { todayISO } from '../utils/date';
import { samePlace } from '../utils/samePlace';
import { recordLiveResult, refreshHabitatCacheIfStale, queryHabitatCache, findExistingPlaceId, hasCachedPlaces, hasCachedPlacesNear } from './habitatCache';
import { refreshVenueInventoriesIfDue, downloadVenueAt, getVenueInventory, searchVenueUnits, subscribeVenueInventory } from './venueInventory';
import { buildMallRows } from './mallSuggestions';
import { updateCentreContext } from './centreDetection';
import { saveProximitySnapshot, loadProximitySnapshot, clearProximitySnapshot, saveToldAlerts, loadToldAlerts, type ToldPlace } from './proximitySnapshot';
import { isBatterySaverActive, refreshBatterySaver } from './battery';
import { useToastStore } from '../store/toastStore';
import { getFavouriteForPoiType, placeIsFavourite, type FavouriteBrand } from './favouritePlaces';
import {
  parseRestaurantFoodTypeFavouriteName,
  restaurantPlaceMatchesFoodType,
  restaurantTaskFoodType,
  restaurantTaskMatchesPlaceName,
} from './restaurantFoodTypes';
import {
  parseStoreSubtypeFavouriteName,
  storePlaceMatchesSubtype,
  storeTaskMatchesPlaceName,
  storeTaskSubtype,
} from './storeSubtypes';
import { buildNearbySearchRequests } from './nearbySearchRequests';
import { servablePlaces } from './servablePlaces';
import { isTemporaryPlace, seenPlaces } from './seenPlaces';
import { nearbyCardRows, placesForTask, type NearbyHeroEntry } from './nearbyContent';
import { placeSourceRef } from './placeIdentity';
import { brandTaskMatchesPlace } from './brandDictionary';
import { financialServiceTaskMatchesPlace } from './financialServiceKinds';
import { refreshTypeOrder } from './typeOrderRefresh';
import { reportHandledError, reportSearchError } from './crashlytics';

// ─── Error reporting ──────────────────────────────────────────────────────────
//
// Single chokepoint for this module's non-fatal error logging (KAN-215) —
// previously each catch block called console.warn independently. KAN-634: the
// ones that aren't part of normal use reach Crashlytics.

function reportProximityError(context: string, err: unknown): void {
  reportHandledError(`[proximity] ${context}`, err);
}

// ─── Public types ─────────────────────────────────────────────────────────────

/**
 * All known nearby places per POI type string, ordered nearest-first.
 * A type is present only when ≥1 place was found within NEARBY_RADIUS_M.
 * Includes the hero type's places (< HERO_RADIUS_M) as well as grey-range
 * places (HERO_RADIUS_M–NEARBY_RADIUS_M).
 * Used by NearbyCard to display distance, place name, and "Try another place".
 */
export type PlacesMap = Partial<Record<string, NearbyPlace[]>>;

/**
 * KAN-242 — which place context (if any) the last position fell inside,
 * mall-first per the header context chip's display priority (mall > trip).
 * Distinct from findActiveCacheArea below: that one is a pure boolean
 * cache-routing signal for runProximitySearch, and its trip-then-mall check
 * order doesn't affect behavior (queryHabitatCache never keys off the
 * specific cacheAreaId) — this one's order is a real product requirement.
 */
export type PlaceContext =
  /** KAN-513 — inside a shopping centre's outline (centreDetection.ts). Checked first. */
  | { kind: 'centre'; venueId: string; name: string }
  | { kind: 'mall'; snapshot: MallSnapshot }
  | { kind: 'trip'; trip: Trip }
  | null;

/** Callback fired whenever nearby state or place data changes. */
export type ProximityCallback = (
  nearbyPoiType: string | null,
  nearbyPlace:   NearbyPlace | null,
  allPlaces:     PlacesMap,
) => void;

// ─── Constants ────────────────────────────────────────────────────────────────

// HERO_RADIUS_M lives in ../types: NearbyCard needs the same number and
// cannot take a runtime import from this module (KAN-419).

/** Under this distance: show grey approaching card. Max search radius. Lives in ../types (KAN-504). */
export { NEARBY_RADIUS };


/**
 * KAN-285 — how close a persisted snapshot's origin must be to the current
 * position to reuse it instead of re-hitting the Places API on an
 * automatic/incidental re-check (screen mount, app reopen, a same-type task
 * added). Deliberately wider than the watcher's re-search distance
 * (SEARCH_MOVE_M in useProximityEngine), which governs freshness while the
 * app stays open and the user may be actively walking; this one governs "does a persisted result
 * from possibly hours or days ago still basically describe where I am."
 */
const SNAPSHOT_REUSE_RADIUS_M = 500;

// Wear OS mirrors the phone notification and its actions. Posting a second
// alert from the companion would bypass the user's device routing settings.
const CHANNEL_ID = 'proximity_alerts';

/** Queued searches older than this are discarded when connection returns. */
const QUEUE_STALE_MS = 5 * 60 * 1_000;

// ─── Internal state ───────────────────────────────────────────────────────────

/** Where the last Places API search was run from. Movement gate. */
let _lastSearchCoords: { lat: number; lng: number } | null = null;

/**
 * KAN-342: which source actually answered the last search tick, and the
 * Cloudflare coverage state behind it — set on every branch that produces a
 * result (live Cloudflare/OSM, both cache-answered paths), read via
 * getLastPoiSearchState() below. Exists so the UI layer (KAN-349's "minimal
 * data" banner, not built here) has something to read without re-deriving
 * it from scratch — deliberately NOT a stored `degraded` boolean; that's
 * always computed fresh from these two on read (see isPoiSearchDegraded).
 */
let _lastPoiSearchSource: PoiSearchSource | null = null;
/** KAN-605 — the last search showed the temporary places of a town still being built. */
let _lastPoiSearchFirstPlaces = false;
let _lastPoiSearchCoverageStatus: PoiCoverageStatus | undefined;

/** Source/coverage state behind the most recent search tick, plus a freshly-derived (never stored) degraded flag. Null fields mean no search has completed yet this session. */
/**
 * KAN-609: resolves once no search is running. A search asked for while one
 * runs does nothing, so a caller that must have its own waits for this first.
 */
export async function proximitySearchSettled(): Promise<void> {
  while (_isSearching) { await _searchEnded; }
}

export function getLastPoiSearchState(): { source: PoiSearchSource | null; coverageStatus: PoiCoverageStatus | undefined; degraded: boolean; firstPlaces: boolean } {
  return {
    firstPlaces: _lastPoiSearchFirstPlaces,
    source: _lastPoiSearchSource,
    coverageStatus: _lastPoiSearchCoverageStatus,
    degraded: _lastPoiSearchSource == null ? true : isPoiSearchDegraded(_lastPoiSearchSource, _lastPoiSearchCoverageStatus),
  };
}

/** Every POI type with ≥1 place within NEARBY_RADIUS_M from the last search —
 *  the same set NearbyCard's hero+grey lists are built from (KAN-279). */
let _lastAllPlaces: PlacesMap = {};

/**
 * KAN-648 — what the user has been told, kept on the phone only: the places
 * still close by that an alert covered, and every task ever named. A card held
 * back (quiet hours, nudges off) is in neither, so it can still alert.
 */
let _toldPlaces: ToldPlace[] = [];
const _toldTaskIds = new Set<string>();
let _toldUid: string | null = null;

/** Past the hero reach, so GPS noise at its edge doesn't count as leaving. */
const TOLD_FORGET_M = HERO_RADIUS_M + 50;

function loadTold(uid: string): void {
  if (_toldUid === uid) { return; }
  const saved = loadToldAlerts(uid);
  _toldUid = uid;
  _toldPlaces = saved?.places ?? [];
  _toldTaskIds.clear();
  saved?.taskIds.forEach(id => _toldTaskIds.add(id));
}

/** A place walked away from can be told about again. */
function forgetPlacesLeft(lat: number, lng: number): void {
  _toldPlaces = _toldPlaces.filter(told => told.once || getDistanceMeters(lat, lng, told.lat, told.lng) <= TOLD_FORGET_M);
}

/** KAN-605 — a temporary place is never written to the phone. */
function saveTold(uid: string): void {
  saveToldAlerts(uid, { places: _toldPlaces.filter(told => !told.temporary), taskIds: [..._toldTaskIds] });
}

/** Guards against concurrent search calls. */
let _isSearching = false;
/** KAN-609: settles when the running search ends (see proximitySearchSettled). */
let _searchEnded: Promise<void> = Promise.resolve();
let _endSearch: () => void = () => {};

/** KAN-236 — the "you've moved beyond cached coverage" toast fires at most once per session. */
let _offlineUncoveredNoticeShown = false;

/**
 * KAN-244 — how many times the coverage toast has shown the Trip Planner
 * invitation variant (copy + "Show me" action) rather than the plain
 * apology. Deliberately NOT reset by resetProximityState() (sign-out/day
 * boundary) — an invitation repeated forever becomes marketing, so the cap
 * must survive across sessions within the same app install, unlike the
 * once-per-session `_offlineUncoveredNoticeShown` flag above. Resets only
 * on a fresh app process (no local-persistence layer exists in this app
 * yet to survive a full restart — acceptable for this ticket's scope).
 */
let _coverageInvitationShownCount = 0;

/** KAN-244 — invitation variant shows at most this many times (lifetime), then reverts to the plain apology copy. */
export const COVERAGE_INVITATION_LIFETIME_CAP = 3;

/** KAN-244 — pure cap check, exported for unit testing in isolation. */
export function shouldShowCoverageInvitation(invitationShownCount: number): boolean {
  return invitationShownCount < COVERAGE_INVITATION_LIFETIME_CAP;
}

/** KAN-304 — the user's favourite brands, fed in from outside (see setFavouritePlaces). */
let _favouritePlaces: FavouriteBrand[] = [];

/** KAN-237 — active trip areas, fed in from outside (see setActiveTrips). Used only to decide cache-first coverage, never for trip-specific business logic. */
let _activeTrips: Trip[] = [];

/** KAN-237 — the current mall snapshot, if any, fed in from outside (see setMallSnapshot). */
let _mallSnapshot: MallSnapshot | null = null;

/** Whether nearby-POI notifications are enabled (KAN-142). */
let notifNearbyEnabled = true;

/** KAN-656 — whether the phone lets Brush notify. Read as yes until it has answered. */
let notificationsAllowed = true;

/**
 * KAN-515 — the centre whose ONE entry notification has already been handled
 * (sent, or skipped for quiet hours / the setting). Cleared the first tick
 * the user is no longer inside it, so the next entry notifies again.
 */
let _notifiedCentreId: string | null = null;

// ─── Offline queue (KAN-205) ──────────────────────────────────────────────────

type PendingSearch = {
  uid:         string;
  tasks:       Task[];
  onUpdate:    ProximityCallback;
  enqueuedAt:  number;
};

let _pendingQueue:        PendingSearch[]  = [];
let _netInfoUnsubscribe:  (() => void) | null = null;

function _ensureNetInfoListener(): void {
  if (_netInfoUnsubscribe) { return; }
  _netInfoUnsubscribe = NetInfo.addEventListener(state => {
    if (state.isConnected) {
      void _flushQueue().catch(err => reportProximityError('flush failed', err));
    }
  });
}

async function _flushQueue(): Promise<void> {
  const now   = Date.now();
  // Snapshot + clear before iterating so new enqueues during flush go to a fresh queue.
  const snapshot = _pendingQueue.filter(e => now - e.enqueuedAt < QUEUE_STALE_MS);
  _pendingQueue  = [];

  for (const entry of snapshot) {
    if (_isSearching) {
      // Search engine busy — restore remaining entries and retry after current search.
      _pendingQueue.unshift(entry, ...(snapshot.slice(snapshot.indexOf(entry) + 1)));
      setTimeout(
        () => void _flushQueue().catch(err => reportProximityError('flush retry failed', err)),
        250,
      );
      return;
    }
    try {
      await runProximitySearch(entry.uid, entry.tasks, entry.onUpdate);
    } catch (err) {
      reportProximityError('flush entry failed', err);
      // Don't re-enqueue — runProximitySearch already re-enqueues on offline.
    }
  }

  // Tear down listener when queue is fully drained.
  if (_pendingQueue.length === 0) {
    _netInfoUnsubscribe?.();
    _netInfoUnsubscribe = null;
  }
}

function _enqueueSearch(uid: string, tasks: Task[], onUpdate: ProximityCallback): void {
  _pendingQueue.push({ uid, tasks, onUpdate, enqueuedAt: Date.now() });
  _ensureNetInfoListener();
}

// ─── Public flag helpers ──────────────────────────────────────────────────────

export function updateNotifNearbyEnabled(enabled: boolean): void {
  notifNearbyEnabled = enabled;
  setTrackingKeptInBackground(canAlert());
}

/** KAN-656 — an alert the phone blocks was never seen: no place counts as told. */
export function updateNotificationsAllowed(allowed: boolean): void {
  notificationsAllowed = allowed;
  setTrackingKeptInBackground(canAlert());
}

/** KAN-637 — while this is false there is nothing to look for off screen. */
function canAlert(): boolean {
  return notifNearbyEnabled && notificationsAllowed;
}

/** Whether the user wants "you're near" alerts (Nearby nudges). */
export function isNotifNearbyEnabled(): boolean {
  return notifNearbyEnabled;
}

/** The task's kind, cuisine, service and brand choices all fit this place. */
function taskFitsPlace(task: Task, place: NearbyPlace): boolean {
  return restaurantTaskMatchesPlaceName(task, place) &&
    storeTaskMatchesPlaceName(task, place) &&
    financialServiceTaskMatchesPlace(task, place) &&
    brandTaskMatchesPlace(task, place);
}

/** Restaurant and store cards are one per task, every other card one per type. */
function isPerTaskCard(poiType: string): boolean {
  return poiType === 'restaurant' || poiType === 'store';
}

/** The open tasks a hero card can really solve from here. */
function tasksSolvedByCard(entry: NearbyHeroEntry, undonePoiTasks: Task[]): Task[] {
  return undonePoiTasks.filter(task =>
    task.poi === entry.poiType &&
    (!isPerTaskCard(entry.poiType) || task.id === entry.task.id) &&
    entry.places.some(place => place.distanceMeters < HERO_RADIUS_M && taskFitsPlace(task, place)),
  );
}

/** KAN-304 — feed in the favourite brands. Pass null/empty to clear (e.g. on sign-out). */
export function setFavouritePlaces(places: FavouriteBrand[] | null): void {
  _favouritePlaces = places ?? [];
}

/** KAN-237 — feed in the user's active (unexpired) trip areas, for cache-first coverage. Pass null/empty to clear (e.g. on sign-out). */
export function setActiveTrips(trips: Trip[] | null): void {
  _activeTrips = trips ?? [];
}

/** KAN-237 — feed in the current mall snapshot (or null when there isn't one / the toggle is off), for cache-first coverage. */
export function setMallSnapshot(snapshot: MallSnapshot | null): void {
  _mallSnapshot = snapshot;
}

// The saved radii no longer change what counts as nearby (the display
// thresholds are fixed); a change still forces a fresh search.
export function updateProximityPoiPreferences(_prefs: Record<string, number>): void {
  // Force a re-search on next position check by resetting the movement gate.
  _lastSearchCoords = null;
}

export function isQuietHours(): boolean {
  const hour = new Date().getHours();
  return hour >= 22 || hour < 8;
}

// ─── Notification channel ─────────────────────────────────────────────────────

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') { return; }
  await notifee.createChannel({
    id:         CHANNEL_ID,
    name:       'Nearby Task Alerts',
    importance: AndroidImportance.HIGH,
    sound:      'default',
    vibration:  true,
  });
}

/** KAN-515 — inside a centre: one notification for the whole centre, never one per shop. */
async function fireCentreNotification(centreName: string, taskCount: number): Promise<void> {
  await ensureChannel();
  const title = COPY.notification.centreTitle(centreName);
  const body  = COPY.notification.centreBody(taskCount);
  await notifee.displayNotification({
    title,
    body,
    data:  { screen: 'Today' },
    android: {
      channelId:   CHANNEL_ID,
      localOnly:   false,
      importance:  AndroidImportance.HIGH,
      pressAction: { id: 'default' },
    },
    ios: { sound: 'default' },
  });
}

/**
 * KAN-515 — the one notification a shopping centre gets. Sent once per
 * entry, only when the mall view is active (inside a centre with a complete
 * inventory, the same condition as the mall card) and the centre can solve
 * at least one open task. The count is the mall card's row count, from the
 * same rules. Nearby-notification setting and quiet hours apply, as for the
 * normal "X nearby" alert, which stays blocked inside.
 */
function maybeNotifyCentre(tasks: Task[]): void {
  const ctx = _lastPlaceContext;
  if (ctx?.kind !== 'centre') { _notifiedCentreId = null; return; }
  if (_notifiedCentreId === ctx.venueId) { return; }
  if (!getVenueInventory(ctx.venueId)?.complete) { return; }
  const rows = buildMallRows(tasks.filter(t => !allPainted(t)), poiType => searchVenueUnits(ctx.venueId, { poiType }), _favouritePlaces);
  // Nothing to solve here yet: don't spend this entry's notification, so a
  // task added while still inside can still bring one.
  if (rows.length === 0) { return; }
  _notifiedCentreId = ctx.venueId;
  if (!canAlert() || isQuietHours()) { return; }
  fireCentreNotification(ctx.name, rows.length).catch(err =>
    reportProximityError('centre notification failed', err),
  );
}

/** The most our API gives of one kind. */
const SEEN_PLACES_LIMIT = 50;

/** One id, so a later alert replaces the last one instead of stacking (KAN-625). */
const NEARBY_NOTIFICATION_ID = 'nearby-places';

async function fireNotification(
  title: string,
  body: string,
  /** KAN-648 — on a repeat alert about one task: offer to mark it done. */
  done?: { taskId: string; uid: string },
  /** KAN-706 — the one task named, when its list still has something to paint: the alert opens it. */
  listTaskId?: string,
): Promise<void> {
  await ensureChannel();
  await notifee.displayNotification({
    id: NEARBY_NOTIFICATION_ID,
    title,
    body,
    data:  listTaskId ? { screen: 'TaskList', taskId: listTaskId } : { screen: 'Today', ...done },
    android: {
      channelId:   CHANNEL_ID,
      localOnly:   false,
      importance:  AndroidImportance.HIGH,
      pressAction: { id: 'default' },
      ...(done && { actions: [{ title: COPY.notification.alreadyDone, pressAction: { id: ACTION_MARK_DONE } }] }),
    },
    ios: { sound: 'default', ...(done && { categoryId: 'nearby_repeat' }) },
  });
}

/** KAN-708 — one for each task that stays open for a walk: the next place replaces the last. */
const placeNotificationId = (taskId: string) => `place-${taskId}`;

async function firePlaceNotification(uid: string, task: Task, place: NearbyPlace): Promise<void> {
  await ensureChannel();
  await notifee.displayNotification({
    id:    placeNotificationId(task.id),
    title: COPY.notification.placeTitle(displayPlaceName(place)),
    body:  task.title,
    // The place itself, not only its task: "Seen it" can be tapped after the user has walked on.
    data:  {
      screen: 'Today', uid, taskId: task.id,
      placeId: place.placeId, name: place.name, shown: displayPlaceName(place), lat: String(place.lat), lng: String(place.lng),
    },
    android: {
      channelId:   CHANNEL_ID,
      localOnly:   false,
      importance:  AndroidImportance.HIGH,
      pressAction: { id: 'default' },
      actions:     [{ title: COPY.asYouGo.seenIt, pressAction: { id: ACTION_SEEN_IT } }],
    },
    ios: { sound: 'default', categoryId: CATEGORY_SEEN_IT },
  });
}

/** What a task that stays open shows now, from the latest search: the nearest place not marked as seen. */
export function nextUnseenPlace(task: Task): NearbyPlace | undefined {
  return placesForTask(task, _lastAllPlaces[task.poi!] ?? [])
    .reduce<NearbyPlace | undefined>((best, place) => (best && best.distanceMeters <= place.distanceMeters ? best : place), undefined);
}

/**
 * KAN-708 — each place to visit is told about once, by its name, when it is the
 * nearest one not marked as seen. Called on each search, and again when one is
 * marked from its alert, so the next one close by follows it.
 */
export function tellNextUnseen(uid: string, task: Task): void {
  loadTold(uid);
  if (task.done || !isAsYouGo(task) || !canAlert() || isQuietHours() || _lastPlaceContext?.kind === 'centre') { return; }
  const place = nextUnseenPlace(task);
  if (!place || place.distanceMeters >= HERO_RADIUS_M) { return; }
  const { placeId, name, lat, lng } = place;
  const record: ToldPlace = { taskId: task.id, placeId, name, lat, lng, once: true, ...(isTemporaryPlace(placeId) && { temporary: true }) };
  if (_toldPlaces.some(told => told.taskId === task.id && samePlace(told, record))) { return; }
  _toldPlaces.push(record);
  saveTold(uid);
  firePlaceNotification(uid, task, place).catch(err => {
    reportProximityError('place notification failed', err);
    // Never shown: this place can still alert.
    if (_toldUid !== uid) { return; }
    _toldPlaces = _toldPlaces.filter(told => told !== record);
    saveTold(uid);
  });
}

/**
 * KAN-625 — one notification for everything on the orange cards. One place
 * keeps its own wording; more than one says how many and names their types.
 */
function nearbyAlertText(
  cards: Array<{ entry: NearbyHeroEntry; tasks: Task[] }>,
): { title: string; body: string } {
  // By name and spot, not placeId: the offline cache gives one venue a different
  // id under each place type.
  const placeCount = new Set(cards.map(card => {
    const { name, lat, lng } = card.entry.places[0];
    return `${name.toLowerCase()}|${lat.toFixed(4)}|${lng.toFixed(4)}`;
  })).size;
  if (placeCount === 1) {
    const taskCount = new Set(cards.flatMap(card => card.tasks.map(task => task.id))).size;
    const { poiType } = cards[0].entry;
    return {
      title: COPY.notification.proximityTitle(poiType, COPY.poiCatalogSingular[poiType] ?? placeTypeLabel(poiType)),
      body:  COPY.notification.proximityBody(taskCount),
    };
  }
  return {
    title: COPY.notification.placesTitle(placeCount),
    body:  [...new Set(cards.map(card => placeTypeLabel(card.entry.poiType)))].join(' · '),
  };
}

// ─── Cache-first coverage (KAN-237) ───────────────────────────────────────────

/**
 * Returns the cacheAreaId to query if `lat`/`lng` falls inside an active
 * (unexpired) trip area or the current mall snapshot — trip areas checked
 * first, mall snapshot second (arbitrary but stable order; the two are never
 * expected to overlap in practice). Returns null if neither applies, meaning
 * the caller should fall through to the normal live-API-first flow.
 *
 * Deliberately narrow: only these two deliberately-downloaded, bounded areas
 * trigger cache-first. The opportunistic habitat pool (KAN-228/229) is
 * unaffected — it still only answers on a live-search failure, same as
 * before this ticket.
 */
function findActiveCacheArea(lat: number, lng: number): string | null {
  const now = Date.now();
  for (const trip of _activeTrips) {
    if (trip.expiresAt < now) { continue; }
    if (getDistanceMeters(lat, lng, trip.centerLat, trip.centerLng) <= trip.areaRadius) {
      return trip.cacheAreaId;
    }
  }
  if (_mallSnapshot && _mallSnapshot.expiresAt >= now) {
    if (getDistanceMeters(lat, lng, _mallSnapshot.centerLat, _mallSnapshot.centerLng) <= _mallSnapshot.radius) {
      return _mallSnapshot.cacheAreaId;
    }
  }
  return null;
}

/** KAN-246 — the active off-grid window, if any (not yet expired). At most one is expected — the setup flow doesn't allow starting a second while one is active. */
function getActiveOffGridTrip(now: number = Date.now()): Trip | null {
  return _activeTrips.find(t => t.kind === 'offgrid' && t.expiresAt >= now) ?? null;
}

/**
 * KAN-246 — exposes the active off-grid window (destination label + expiry)
 * for the ContextChip, independent of exact position (shown whenever the
 * window is active, not just while physically inside its area).
 */
export function getActiveOffGridWindow(): { destination: string; expiresAt: number } | null {
  const trip = getActiveOffGridTrip();
  return trip ? { destination: trip.destination, expiresAt: trip.expiresAt } : null;
}

/**
 * KAN-245 — "does the app already know this area?" Broader than
 * findActiveCacheArea above (trip/mall bounded downloads only): also true
 * for any point within the ambient habitat pool (KAN-228/229) — anywhere
 * the user has organically used the app, not just paid/downloaded areas.
 * This is the same "known" the coverage-invitation toast (KAN-236/244)
 * means by "the area I know by heart," just location-scoped instead of
 * evaluated at the current position.
 */
export function isLocationKnown(lat: number, lng: number): boolean {
  if (findActiveCacheArea(lat, lng) !== null) { return true; }
  const nearby = queryHabitatCache(lat, lng, ALL_POI_TYPES);
  return Object.values(nearby).some(places => places.length > 0);
}

/** KAN-242 — see PlaceContext's doc comment for why this mall-first order is distinct from findActiveCacheArea's above. */
function findActivePlaceContext(lat: number, lng: number): PlaceContext {
  const now = Date.now();
  // KAN-513 — a centre's outline is the first answer to "in a mall". The
  // KAN-237 snapshot below stays as it was and still answers where no
  // stored outline covers the position (owner, 2026-11-14).
  const centre = updateCentreContext(lat, lng);
  if (centre) {
    return { kind: 'centre', venueId: centre.venueId, name: centre.name };
  }
  if (_mallSnapshot && _mallSnapshot.expiresAt >= now &&
      getDistanceMeters(lat, lng, _mallSnapshot.centerLat, _mallSnapshot.centerLng) <= _mallSnapshot.radius) {
    return { kind: 'mall', snapshot: _mallSnapshot };
  }
  for (const trip of _activeTrips) {
    if (trip.expiresAt < now) { continue; }
    if (getDistanceMeters(lat, lng, trip.centerLat, trip.centerLng) <= trip.areaRadius) {
      return { kind: 'trip', trip };
    }
  }
  return null;
}

let _placeContextTap: ((ctx: PlaceContext) => void) | null = null;

/** KAN-304 — the place context resolved at the last position fix. Read at brush
 *  time to stamp the active trip id onto a completed task. */
let _lastPlaceContext: PlaceContext = null;

/** The mall/trip context (or null) from the last position fix. */
export function getActivePlaceContext(): PlaceContext {
  return _lastPlaceContext;
}

/**
 * KAN-242 — register a tap fired with the resolved place context on every
 * position fix taken by runProximitySearch, independent of onUpdate/
 * ProximityCallback. Feeds the header context
 * chip without changing ProximityCallback's signature or any of its existing
 * call-site tests. Pass null to unregister.
 */
export function setPlaceContextTap(cb: ((ctx: PlaceContext) => void) | null): void {
  _placeContextTap = cb;
}

/**
 * Resolve and publish the place context for this tick's position. Stored
 * before tapping so getActivePlaceContext() (task completion's
 * completedTripId stamp) reads this tick's context, not a stale one.
 *
 * KAN-513 — also called on the ticks that end early (an online search error,
 * an empty offline-cache answer): centre detection needs only the position
 * and the stored outlines, so those ticks must not leave the Lantern on the
 * previous context, which is exactly what happens under a mall roof.
 */
function publishPlaceContext(uid: string, lat: number, lng: number, tasks: Task[]): void {
  // KAN-648 — here, so that leaving counts even when the search itself fails.
  // Loaded first: after a restart the memory is still empty, and a search that
  // outlived its account must only touch that account's row.
  loadTold(uid);
  const told = _toldPlaces.length;
  forgetPlacesLeft(lat, lng);
  _lastPlaceContext = findActivePlaceContext(lat, lng);
  _placeContextTap?.(_lastPlaceContext);
  if (_lastPlaceContext?.kind === 'centre') { enterCentreQuiet(); }
  if (_toldPlaces.length !== told) { saveTold(uid); }
  _lastTickTasks = tasks;
  ensureInventoryListener();
  maybeNotifyCentre(tasks);
  // KAN-520 — saving battery, the background downloads are off except for the
  // centre the user is inside. Its arrival re-runs the centre checks.
  if (isBatterySaverActive()) { void downloadVenueAt(lat, lng); }
}

/**
 * KAN-515 — inside a centre no outdoor hero counts, on every tick including
 * the ones that end early (offline under the roof is the usual case). The
 * places told from outside are released, so they can alert after the visit.
 */
function enterCentreQuiet(): void {
  _toldPlaces = _toldPlaces.filter(told => told.once);
}

/** KAN-515 — the tasks from the latest tick, for the inventory-change re-check below. */
let _lastTickTasks: Task[] = [];
let _inventoryUnsubscribe: (() => void) | null = null;

/**
 * KAN-515 — a centre's inventory often finishes downloading while the user is
 * already inside, and inside a centre they rarely move far enough to cause
 * another tick. So the centre notification is re-checked when the stored
 * inventory changes, with the latest tick's tasks; maybeNotifyCentre keeps
 * its own complete-inventory check and once-per-entry guard.
 */
function ensureInventoryListener(): void {
  if (_inventoryUnsubscribe) { return; }
  _inventoryUnsubscribe = subscribeVenueInventory(() => maybeNotifyCentre(_lastTickTasks));
}

/**
 * KAN-244 — navigates to the Trip Planner flow from the coverage-invitation
 * toast action. Injected via setNavigateToTripPlanner rather than importing
 * navigationRef directly — this file must stay usable from plain Jest unit
 * tests that only stub `react-native`'s bare essentials, and importing
 * `@react-navigation/native` here would pull its full theming/container code
 * into every test that touches this module. Pass null to unregister.
 */
let _navigateToTripPlanner: (() => void) | null = null;

export function setNavigateToTripPlanner(cb: (() => void) | null): void {
  _navigateToTripPlanner = cb;
}

// ─── Battery saver (KAN-516) ─────────────────────────────────────────────────

/** ~1 km cells already asked of the network while saving, so each is asked once. */
const _saverSearchedCells = new Set<string>();

function saverCell({ lat, lng }: { lat: number; lng: number }): string {
  return `${lat.toFixed(2)},${lng.toFixed(2)}`;
}

/**
 * Whether a saving search should be answered by the places on the phone. The
 * one exception: nothing saved around here and not answered by the network yet,
 * which gets a live search so a new area is not blank. A search that fails
 * leaves the area unasked.
 */
function answerFromSavedPlaces(coords: { lat: number; lng: number }): boolean {
  return _saverSearchedCells.has(saverCell(coords))
    || hasCachedPlacesNear(coords.lat, coords.lng, NEARBY_RADIUS);
}

/**
 * KAN-418 — the leisure places the phone already holds around a fix, for the
 * landmark line of a live day. Read from the habitat cache only: no request,
 * and kept out of `allPlaces` so the hero, the notifications and the Nearby
 * card never see them. Published whether or not an open task asks for these
 * kinds.
 */
let _leisureListener: ((places: PlacesMap) => void) | null = null;

/** KAN-418: who hears the leisure places each tick publishes. Pass null to unregister. */
export function setLeisurePlacesListener(cb: ((places: PlacesMap) => void) | null): void {
  _leisureListener = cb;
}

function publishLeisurePlaces(coords: { lat: number; lng: number }): void {
  if (_leisureListener) { _leisureListener(leisurePlacesAround(coords)); }
}

function leisurePlacesAround(coords: { lat: number; lng: number }): PlacesMap {
  const held = queryHabitatCache(coords.lat, coords.lng, [...CLUSTER_LEISURE_TYPES], LEISURE_NEAR_STOP_RADIUS_M);
  const out: PlacesMap = {};
  for (const type of CLUSTER_LEISURE_TYPES) {
    if ((held[type] ?? []).length > 0) { out[type] = held[type]; }
  }
  return out;
}

// ─── Core: one-shot proximity search ─────────────────────────────────────────

/**
 * Get current position, search Places API for all needed POI types within
 * NEARBY_RADIUS_M, split results by distance, and fire onUpdate.
 *
 * Non-blocking: always called as fire-and-forget (`.catch` at call sites).
 * Returns immediately if a search is already in progress.
 */
async function runProximitySearch(
  uid: string,
  tasks: Task[],
  onUpdate: ProximityCallback,
  presetCoords?: Coordinates,
  /** The user tapped refresh: always a live look, saver or not (KAN-516). */
  userRequested = false,
): Promise<void> {
  if (_isSearching) { return; }
  _isSearching = true;
  _searchEnded = new Promise(resolve => { _endSearch = resolve; });

  try {
    // KAN-516 — one cheap native read per search; Android reports level changes
    // too rarely to rely on its events.
    const saving = await refreshBatterySaver();

    // KAN-285 review fix — runProximitySearchOrReuseSnapshot's fallback path
    // already has a position fix by the time it falls through here; passing
    // it through avoids a second GPS read for the same tick.
    //
    // KAN-377: a failed fix falls back to the last known position rather than
    // ending the search. Offline this is the difference between the refresh
    // button recomputing from the cache — the whole point of pressing it — and
    // reporting failure over places we are holding and could have ranked. The
    // position may be minutes old; every distance below is still computed from
    // a real fix, just not the newest one.
    // KAN-516 — saving battery, an automatic search takes the OS's recent fix
    // before asking for a new one.
    const recent = !presetCoords && saving && !userRequested ? await getLastKnownPosition() : null;
    const coords = presetCoords ?? recent ?? await getPositionLowAccuracy().catch(async err => {
      // The OS's cached fix is fresher than our own last search position and
      // costs nothing to read, so it goes first.
      const cached = await getLastKnownPosition();
      if (cached) { return cached; }
      if (_lastSearchCoords == null) { throw err; } // nothing to fall back to
      return { ..._lastSearchCoords, accuracy: 999, timestamp: Date.now() };
    });

    // KAN-647: the pickers follow the country the user is in. Never waited for,
    // and never an extra call while the battery is being saved.
    if (!saving) { refreshTypeOrder(coords); }

    const undonePoiTasks = tasks.filter(t => !t.done && t.poi != null);
    const nearbyRequests = buildNearbySearchRequests(undonePoiTasks);
    // A legacy Gym/Bank task without its now-required brand stays readable,
    // but must not silently fall back to a generic nearby result.
    const uniquePoiTypes = [...new Set(nearbyRequests.map(request => request.type))];
    const poiTypesKey = nearbyRequests.map(request => request.key).sort().join(',');

    if (uniquePoiTypes.length === 0) {
      publishPlaceContext(uid, coords.lat, coords.lng, tasks);
      _lastAllPlaces = {};
      onUpdate(null, null, {});
      publishLeisurePlaces(coords);
      _lastSearchCoords = { lat: coords.lat, lng: coords.lng };
      return;
    }

    // One API call covers all POI types.
    let results: Record<string, NearbyPlace[]> = {};
    let answeredFromCache = false;
    // True only for the "live call failed, falling back to cache" path below
    // — distinct from the KAN-237 cache-first hit, where an empty result is
    // a confident "nothing here" (the snapshot was downloaded specifically
    // to answer this), not an ambiguous cache-miss to bail out on.
    let isConnectivityFallback = false;
    // KAN-342: which source actually answered this tick, threaded through to
    // _lastPoiSearchSource/_lastPoiSearchCoverageStatus below and to
    // recordLiveResult (source-aware place identity — see there for why
    // mislabeling every live hit as a Google id was a real bug).
    let tickSource: PoiSearchSource = 'cache';
    let tickCoverageStatus: PoiCoverageStatus | undefined;
    /** Settlement name from this tick's live answer (KAN-377); null when the source didn't name one. */
    let tickAreaName: string | null = null;
    let tickFirstPlaces = false;

    // KAN-237 — inside an active trip area or the current mall snapshot,
    // skip the live API entirely: this is a deliberately-downloaded, bounded
    // area, so the cache is trusted the same way the offline fallback below
    // already trusts it, without needing a failed live call first.
    const cacheAreaId = findActiveCacheArea(coords.lat, coords.lng);
    if (cacheAreaId != null || (saving && !userRequested && answerFromSavedPlaces(coords))) {
      results = queryHabitatCache(coords.lat, coords.lng, uniquePoiTypes, NEARBY_RADIUS);
      answeredFromCache = true;
    } else {
      try {
        const search = await searchNearbyPlaces(coords.lat, coords.lng, uniquePoiTypes, NEARBY_RADIUS, nearbyRequests,
          // Those already seen must not use up the places of a kind (KAN-708).
          undonePoiTasks.some(task => isAsYouGo(task) && seenPlaces(task.id).length > 0) ? SEEN_PLACES_LIMIT : undefined, true);
        results = search.results;
        tickSource = search.source;
        tickCoverageStatus = search.coverageStatus;
        tickAreaName = search.areaName ?? null;
        tickFirstPlaces = search.firstPlaces === true;
        if (search.townReady) { useToastStore.getState().showToast(COPY.lantern.townReady); }
        // KAN-605: those places are not in the habitat cache, so a saving
        // search must not be answered from it here.
        if (saving && !tickFirstPlaces) { _saverSearchedCells.add(saverCell(coords)); }
      } catch (err) {
        // If offline, queue this search for retry when connection returns, and
        // answer from the habitat cache in the meantime (KAN-229) — the cache
        // impersonates the Places response, so hero split, notification,
        // and wear alert all run unchanged below. Otherwise
        // (timeout, API error while online) keep showing whatever was shown
        // before.
        reportSearchError('[proximity] searchNearbyPlaces failed', err);
        // The same offline predicate applies when isConnected===true but
        // isInternetReachable===false (captive portal, no real internet) must
        // still fall back to the cache, not sit on a silent "keep showing
        // what's there" state that never resolves.
        let offline = false;
        try {
          const state = await NetInfo.fetch();
          offline = state.isConnected === false || state.isInternetReachable === false;
        } catch { /* treat as unknown — not offline */ }
        // KAN-682: this Brush is too old to search, and only an update changes
        // that. Until then Nearby has the places the phone already knows.
        const tooOld = isUpdateNeeded(err);
        // Nothing to show from this tick, but the position is real: keep
        // the place context (centre, mall, trip) current (KAN-513).
        if (!offline && !tooOld) { publishPlaceContext(uid, coords.lat, coords.lng, tasks); return; }

        if (!tooOld) { _enqueueSearch(uid, tasks, onUpdate); }
        results = queryHabitatCache(coords.lat, coords.lng, uniquePoiTypes, NEARBY_RADIUS);
        answeredFromCache = true;
        isConnectivityFallback = !tooOld;
      }
    }

    _lastPoiSearchSource = tickSource;
    _lastPoiSearchFirstPlaces = tickFirstPlaces;
    _lastPoiSearchCoverageStatus = tickCoverageStatus;
    _lastSearchCoords = { lat: coords.lat, lng: coords.lng };

    // A cache miss (nothing cached for this area yet) is not the same as
    // "nothing nearby" — it just means this tick has no answer. Bail out
    // before onUpdate so whatever hero/grey state was already on screen
    // survives untouched; the
    // search stays queued above for a live retry on reconnect. Only applies
    // to the connectivity-fallback path — a KAN-237 cache-first empty result
    // is a confident "nothing here," not an ambiguous miss, so it proceeds
    // through to onUpdate normally (hero clears like any other empty tick).
    //
    // KAN-246 note: this also means an active off-grid window already
    // suppresses the toast below for free — off-grid windows are stored as
    // Trip docs, so findActiveCacheArea (above) already routes any position
    // inside one through the cache-first branch, which never reaches here.
    // No dedicated off-grid check needed; see proximityOfflineCache.test.ts's
    // "off-grid window suppresses the coverage toast" suite for the proof.
    if (isConnectivityFallback && uniquePoiTypes.every(t => (results[t] ?? []).length === 0)) {
      // KAN-236 — only worth telling the user if the cache has data
      // *somewhere* (they've genuinely walked past its coverage); if it's
      // empty everywhere, stay quiet — there is no coverage gap to describe.
      if (!_offlineUncoveredNoticeShown && hasCachedPlaces()) {
        _offlineUncoveredNoticeShown = true;
        // KAN-244 — the user who just felt the offline gap is the most
        // receptive audience for the fix: teach it instead of just
        // apologizing, up to the lifetime cap, then fall back to the
        // plain copy so the invitation doesn't repeat forever.
        if (shouldShowCoverageInvitation(_coverageInvitationShownCount)) {
          _coverageInvitationShownCount += 1;
          useToastStore.getState().showToast(COPY.offline.uncoveredAreaInvitationToast, {
            label: COPY.offline.uncoveredAreaInvitationAction,
            onPress: () => _navigateToTripPlanner?.(),
          });
        } else {
          useToastStore.getState().showToast(COPY.offline.uncoveredAreaToast);
        }
      }
      // No places, but the position is real — offline under a mall roof is
      // the case that matters here (KAN-513).
      publishPlaceContext(uid, coords.lat, coords.lng, tasks);
      return;
    }

    // Habitat cache (KAN-228): seed the cross-source identity table with
    // this tick's live hits, and opportunistically refresh the OSM-backed
    // cache around this origin. Deferred until after interactions settle —
    // the seeding loop's synchronous SQLite writes must not delay the
    // hero-card/notification logic below, which needs this tick's result now.
    // Skipped when this tick was itself answered by the cache — there's no
    // new live data to feed back into it.
    //
    // KAN-342 review — source-aware identity, not a hardcoded googlePlaceId:
    // an identity column that lies about origin corrupts cross-source dedupe
    // AND licence provenance (OSM is ODbL, Overture CDLA-Permissive, Google
    // restricted — it can't be audited against those terms). KAN-451 moved
    // the decision into placeIdentity.placeSourceRef, which also reads which
    // table our API served the row from. `answeredFromCache` guards this
    // block, so tickSource is always 'cloudflare' or 'osm' here, never 'cache'.
    // KAN-605: the temporary places never enter the habitat cache.
    if (!answeredFromCache && !tickFirstPlaces) {
      InteractionManager.runAfterInteractions(() => {
        try {
          for (const poiType of uniquePoiTypes) {
            for (const place of results[poiType] ?? []) {
              recordLiveResult({
                poiType,
                name:   place.nameOriginal ?? place.name,
                nameLocal: place.nameLocal,
                nameLocalLang: place.nameLocalLang,
                names: place.names,
                countryCode: place.countryCode,
                lat:    place.lat,
                lng:    place.lng,
                source: placeSourceRef(place.placeId, tickSource, place.sourceKind),
                brand: place.brand,
                financialServiceKinds: place.financialServiceKinds,
                floor: place.floor,
                openMin: place.openMin,
                closeMin: place.closeMin,
                // KAN-569 — the place's own smallest area (Belém) when the API
                // named one; otherwise the settlement the search ran in
                // (KAN-377), so a place outside the areas we hold still names
                // its town offline. Never invented here.
                areaName: place.areaName ?? tickAreaName,
              });
            }
          }
          // KAN-516 — no background downloads while saving battery. What this
          // search found is already recorded above. Asked now, not when the
          // search began: the battery may have changed while this waited.
          if (isBatterySaverActive()) { return; }
          // KAN-238 — refresh ALL built-in types + the user's custom
          // category types, not just this tick's open-task types
          // (uniquePoiTypes), so a task created after caching (no prior
          // task of that type) still finds cached candidates offline.
          // KAN-282 — also shopping_mall, so "One trip for all of these"
          // can find a nearby mall purely from the offline cache once the
          // area's been visited even once, no live call needed at check time.
          // KAN-293 — and the leisure/cultural types the cluster box may
          // mention. Same single Overpass request: searchOsmPlaces emits one
          // clause per type into one query, so these ride along at the cost
          // of a few extra clauses, never an extra round-trip.
          //
          // Custom categories used to widen this list with their own place
          // type (KAN-238); categories no longer carry one (KAN-371).
          const prefetchTypes = [...new Set([
            ...ALL_POI_TYPES, ...SUPPORTED_GOOGLE_PLACE_TYPES, 'shopping_mall', ...CLUSTER_LEISURE_TYPES,
          ])];
          refreshHabitatCacheIfStale(coords.lat, coords.lng, prefetchTypes).catch(err =>
            reportProximityError('habitat cache refresh failed', err),
          );
          // KAN-382 — every known shopping centre near here, downloaded whole
          // with its floors, so a centre works offline under its roof. Same
          // live-tick moment as the habitat prefetch; no extra watcher or poll.
          refreshVenueInventoriesIfDue(coords.lat, coords.lng).catch(err =>
            reportProximityError('venue inventory refresh failed', err),
          );
        } catch (err) {
          reportProximityError('habitat cache seed failed', err);
        }
      });
    }

    processProximityTick(uid, tasks, undonePoiTasks, uniquePoiTypes, poiTypesKey, coords, results, answeredFromCache, onUpdate, tickFirstPlaces);
  } finally {
    _isSearching = false;
    _endSearch();
  }
}

/**
 * Shared result-processing path (KAN-285 review fix): location-context taps,
 * hero/grey split, favourite-brand preference, notification
 * eligibility, firing onUpdate, and persisting
 * the new snapshot — everything a proximity tick is responsible for once it
 * has per-type place candidates and a position, regardless of where those
 * candidates came from.
 *
 * Used by both runProximitySearch (fresh live/cache results) and
 * runProximitySearchOrReuseSnapshot's reuse path (candidates recovered from
 * a persisted snapshot, with distances recomputed against the CURRENT
 * position) — reusing a snapshot must never mean skipping this. Only the
 * "hit the Places API" step is what the snapshot actually saves.
 */
function processProximityTick(
  uid: string,
  tasks: Task[],
  undonePoiTasks: Task[],
  uniquePoiTypes: string[],
  poiTypesKey: string,
  coords: { lat: number; lng: number; accuracy?: number },
  results: Record<string, NearbyPlace[]>,
  answeredFromCache: boolean,
  onUpdate: ProximityCallback,
  /** KAN-605 — temporary places are not kept for reuse either. */
  temporary = false,
): void {
  publishPlaceContext(uid, coords.lat, coords.lng, tasks);
  // KAN-515 — inside a shopping centre location isn't trusted: many units sit
  // on the centre's own coordinate (distance 0) and GPS can't tell floors
  // apart. So nothing here may claim a shop is near: no "X nearby"
  // notification. The mall card (KAN-514) is what
  // the user sees, and the centre gets one notification of its own per entry
  // (maybeNotifyCentre, called from publishPlaceContext above, which also
  // releases what was told outside: enterCentreQuiet).
  const insideCentre = _lastPlaceContext?.kind === 'centre';

  // Split results: orange hero (< 100 m) vs. grey approaching (100–400 m).
  let heroType:  string | null = null;
  let heroPlace: NearbyPlace | null = null;
  let heroDistance = Infinity;
  const allPlaces: PlacesMap = {};

  for (const poiType of uniquePoiTypes) {
    // Type, subtype, brand and opening-hours filters (KAN-318), shared with
    // the cluster row (KAN-504) so both read the same places.
    const { places, restaurantGroups, storeGroups } = servablePlaces(poiType, results[poiType] ?? [], undonePoiTasks);

    // Reconcile live results against the cache's cross-source identity
    // (KAN-229): a place already known to both Google and the OSM cache
    // gets its stable internal id instead of this tick's raw Google
    // placeId, so a later source flip (cache ↔ live) doesn't look like a
    // different place downstream (the alert memory, hero card's
    // carousel). A place with no cache counterpart yet keeps its own
    // Google placeId — findExistingPlaceId never invents a new identity.
    //
    // Only the nearest place is reconciled here (one sync SQLite read per
    // type, not per place) — that's the only one a potential heroPlace
    // ever looks at. The rest of a type's list
    // only matters once we know it's the hero type and its carousel is
    // actually shown — reconciled in a second pass below.
    let nearest = places[0] ?? null;
    if (!answeredFromCache && nearest) {
      const existingId = findExistingPlaceId(poiType, nearest.name, nearest.lat, nearest.lng);
      if (existingId) { nearest = { ...nearest, placeId: existingId }; }
    }

    if (!nearest) { continue; }

    const dist = nearest.distanceMeters;
    if (dist >= NEARBY_RADIUS) { continue; }

    // Store all places within NEARBY_RADIUS, ordered nearest-first (index
    // 0 already reconciled above; the rest keep their raw ids for now).
    allPlaces[poiType] = [nearest, ...places.slice(1)];

    // Closest place under HERO_RADIUS_M wins the orange hero. Decided on
    // the TRUE nearest distance only — the favourite-brand preference
    // (below) must never influence which TYPE wins the cross-type race,
    // only which specific PLACE represents the type that already won.
    const heroCandidateLists = poiType === 'restaurant'
      ? restaurantGroups.map(group => group.places)
      : poiType === 'store'
        ? storeGroups.map(group => group.places)
        : [places];
    for (const candidates of heroCandidateLists) {
      const candidateNearest = candidates[0];
      if (!candidateNearest) { continue; }
      const candidateDist = candidateNearest.distanceMeters;
      if (candidateDist < HERO_RADIUS_M && candidateDist < heroDistance) {
        heroType     = poiType;
        heroPlace    = candidateNearest;
        heroDistance = candidateDist;
      }
    }
  }

  // Reconcile the rest of the hero type's carousel now that it's known —
  // NearbyCard's "Try another place" carousel only ever shows the winning
  // hero type's list, so there's no reason to pay for the other ≤4 places
  // of every non-hero type too.
  if (!answeredFromCache && heroType !== null) {
    const winningType = heroType;
    allPlaces[winningType] = (allPlaces[winningType] ?? []).map((place, i) => {
      if (i === 0) { return place; } // already reconciled above
      const existingId = findExistingPlaceId(winningType, place.name, place.lat, place.lng);
      return existingId ? { ...place, placeId: existingId } : place;
    });
  }

  // KAN-304 — now that the hero type is locked in on true distance alone, see
  // if ITS OWN favourite brand is among its candidates and still within
  // HERO_RADIUS_M on its own real distance. If so, prefer it as the
  // displayed/notified place for this type: it only ever affects which place
  // represents the type that already won, never which type wins. Non-hero
  // (grey) types are left alone.
  if (heroType !== null) {
    const winningType = heroType;
    const favouriteForType = getFavouriteForPoiType(_favouritePlaces, winningType);
    const currentPlaces = allPlaces[winningType] ?? [];
    const favouriteFoodType = winningType === 'restaurant' && favouriteForType
      ? parseRestaurantFoodTypeFavouriteName(favouriteForType.name)
      : null;
    const favouriteStoreSubtype = winningType === 'store' && favouriteForType
      ? parseStoreSubtypeFavouriteName(favouriteForType.name)
      : null;
    const hasExplicitRestaurantFoodType = winningType === 'restaurant' &&
      undonePoiTasks.some(t => t.poi === 'restaurant' && restaurantTaskFoodType(t) != null);
    const hasExplicitStoreSubtype = winningType === 'store' &&
      undonePoiTasks.some(t => t.poi === 'store' && storeTaskSubtype(t) != null);
    // KAN-304 — prefer the favourite BRAND, not a specific place id, so any
    // branch of the user's favourite brand represents the type.
    if (favouriteFoodType && !hasExplicitRestaurantFoodType) {
      for (const candidate of currentPlaces) {
        if (
          restaurantPlaceMatchesFoodType(candidate, favouriteFoodType) &&
          candidate.distanceMeters < HERO_RADIUS_M
        ) {
          allPlaces[winningType] = [candidate, ...currentPlaces.filter(p => p !== candidate)];
          heroPlace = candidate;
          break;
        }
      }
    } else if (favouriteStoreSubtype && !hasExplicitStoreSubtype) {
      for (const candidate of currentPlaces) {
        if (
          storePlaceMatchesSubtype(candidate, favouriteStoreSubtype) &&
          candidate.distanceMeters < HERO_RADIUS_M
        ) {
          allPlaces[winningType] = [candidate, ...currentPlaces.filter(p => p !== candidate)];
          heroPlace = candidate;
          break;
        }
      }
    } else if (favouriteForType && !favouriteFoodType && !favouriteStoreSubtype &&
      !(currentPlaces[0] && placeIsFavourite(currentPlaces[0], favouriteForType))) {
      for (const candidate of currentPlaces.slice(1)) {
        // KAN-628 — only a branch that can solve one of the open tasks takes
        // the card, so the alert for that task is never lost to it.
        if (
          placeIsFavourite(candidate, favouriteForType) &&
          candidate.distanceMeters < HERO_RADIUS_M &&
          undonePoiTasks.some(t => t.poi === winningType && taskFitsPlace(t, candidate))
        ) {
          allPlaces[winningType] = [candidate, ...currentPlaces.filter(p => p !== candidate)];
          heroPlace = candidate;
          break;
        }
      }
    }
  }

  // KAN-625 — the alert follows the orange cards. Inside a centre no card
  // counts (KAN-515).
  // A list with everything painted has nothing left to alert about (KAN-706).
  // One that stays open for a walk has an alert of its own (KAN-708).
  const alertable = undonePoiTasks.filter(t => !allPainted(t) && !isAsYouGo(t));
  const cards = insideCentre ? [] : nearbyCardRows(alertable, allPlaces).heroEntries
    .map(entry => ({ entry, tasks: tasksSolvedByCard(entry, alertable) }))
    .filter(card => card.tasks.length > 0);

  // Each task on the cards, with the places within reach that solve it.
  const inReach = new Map<string, { task: Task; places: NearbyPlace[] }>();
  for (const { entry, tasks: solved } of cards) {
    for (const task of solved) {
      const found = inReach.get(task.id) ?? { task, places: [] };
      found.places.push(...entry.places.filter(place => place.distanceMeters < HERO_RADIUS_M && taskFitsPlace(task, place)));
      inReach.set(task.id, found);
    }
  }
  const wasTold = (taskId: string, place: NearbyPlace) =>
    _toldPlaces.some(told => told.taskId === taskId && samePlace(told, place));
  const stillThere = ({ task, places }: { task: Task; places: NearbyPlace[] }) =>
    places.some(place => wasTold(task.id, place));

  const somethingNew = [...inReach.values()].some(found => !stillThere(found));
  const tell = somethingNew && canAlert() && !isQuietHours();
  const named = [...inReach.values()].map(found => found.task);
  // KAN-648 — a second alert about one task asks, by its title, if it's done.
  const repeat = tell && named.length === 1 &&
    (named[0].poiAlertSeenDate != null || _toldTaskIds.has(named[0].id)) ? named[0] : null;

  // Told about this task here already, or right now: every place in reach is covered.
  const added: ToldPlace[] = [];
  for (const found of inReach.values()) {
    if (!tell && !stillThere(found)) { continue; }
    for (const { placeId, name, lat, lng } of found.places) {
      const record: ToldPlace = { taskId: found.task.id, placeId, name, lat, lng, ...(temporary && { temporary }) };
      const known = _toldPlaces.findIndex(told => told.taskId === record.taskId && samePlace(told, record));
      if (known < 0) {
        _toldPlaces.push(record);
        added.push(record);
      } else if (_toldPlaces[known].temporary && !temporary) {
        // The town is ready: ours replaces the temporary one and can be saved.
        _toldPlaces[known] = record;
      }
    }
  }

  if (tell) {
    named.forEach(task => _toldTaskIds.add(task.id));
    const { title, body } = nearbyAlertText(cards);
    const withList = named.length === 1 && openLines(named[0]).length > 0 ? named[0].id : undefined;
    const done = repeat && !withList ? { taskId: repeat.id, uid } : undefined;
    fireNotification(title, repeat ? repeat.title : body, done, withList).catch(err => {
      reportProximityError('notification failed', err);
      // Never shown: these places can still alert.
      if (_toldUid !== uid) { return; }
      _toldPlaces = _toldPlaces.filter(told => !added.includes(told));
      saveTold(uid);
    });
    // One save per place type: a task that no longer exists must not stop the
    // other types' tasks from being marked.
    const today = todayISO();
    const unmarked = named.filter(task => task.poiAlertSeenDate !== today);
    for (const poiType of new Set(unmarked.map(task => task.poi))) {
      const ids = unmarked.filter(task => task.poi === poiType).map(task => task.id);
      markAllPoiAlertsSeen(uid, ids, today).catch(err =>
        reportProximityError('markAllPoiAlertsSeen failed', err),
      );
    }
  }
  saveTold(uid);
  _lastAllPlaces = allPlaces;
  _lastSearchCoords = { lat: coords.lat, lng: coords.lng };
  undonePoiTasks.forEach(task => tellNextUnseen(uid, task));
  onUpdate(heroType, heroPlace, allPlaces);
  publishLeisurePlaces(coords);
  // KAN-285 — persist so the next automatic check (screen mount, app
  // reopen) can reuse this instead of re-hitting the Places API when
  // neither condition (moved >500m, POI types changed) actually holds.
  if (temporary) {
    clearProximitySnapshot(uid);
    return;
  }
  saveProximitySnapshot(uid, {
    lat: coords.lat, lng: coords.lng, poiTypesKey,
    nearbyPoiType: heroType, nearbyPlace: heroPlace, poiPlaces: allPlaces,
  });
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Run a one-shot proximity search.
 *
 * Gets the device position, queries the Places API for all POI types needed by
 * the given tasks, splits results by distance (hero < 100 m, grey 100–400 m),
 * fires a notification on first hero entry, and calls onUpdate with the results.
 *
 * Guards against concurrent calls with an internal flag — safe to call from
 * multiple places (effect, task-add trigger, movement poll) without risk of
 * duplicate in-flight searches.
 *
 * Called directly by useTodayScreen — no monitoring lifecycle needed here.
 */
export { runProximitySearch };

/**
 * KAN-285 — entry point for an *automatic* proximity check: screen mount,
 * app reopen, or a same-type task being added. Reuses a persisted snapshot
 * instead of calling runProximitySearch (and therefore the Places API — or
 * even the offline habitat cache) when NEITHER of the two things that would
 * make the snapshot wrong has happened: the position hasn't moved more than
 * SNAPSHOT_REUSE_RADIUS_M from the snapshot's origin, and the set of open
 * POI-task types is identical to what that snapshot covered.
 *
 * Deliberately NOT used by runProximitySearch's other callers — the
 * foreground position watcher (already gates itself on SEARCH_MOVE_M) and
 * the explicit manual "refresh location" action (an intentional request for
 * a fresh check, not an incidental one) both call runProximitySearch
 * directly and always hit the real path.
 */
export async function runProximitySearchOrReuseSnapshot(
  uid: string,
  tasks: Task[],
  onUpdate: ProximityCallback,
): Promise<void> {
  const undonePoiTasks = tasks.filter(t => !t.done && t.poi != null);
  const nearbyRequests = buildNearbySearchRequests(undonePoiTasks);
  const uniquePoiTypes = [...new Set(nearbyRequests.map(request => request.type))];

  if (uniquePoiTypes.length === 0) {
    // Nothing to search for — settle immediately without even a position
    // fix (runProximitySearch always takes one first, needed for its
    // other callers, but this entry point has no use for it here).
    _lastAllPlaces = {};
    onUpdate(null, null, {});
    return;
  }

  const poiTypesKey = nearbyRequests.map(request => request.key).sort().join(',');

  let coords: Coordinates;
  try {
    const saving = await refreshBatterySaver();
    coords = (saving ? await getLastKnownPosition() : null) ?? await getPositionLowAccuracy();
  } catch {
    // No position available — let runProximitySearch handle this failure
    // the same way it always has (it'll hit the same error itself).
    await runProximitySearch(uid, tasks, onUpdate);
    return;
  }

  const snapshot = loadProximitySnapshot(uid);
  if (snapshot && snapshot.poiTypesKey === poiTypesKey) {
    const moved = getDistanceMeters(coords.lat, coords.lng, snapshot.lat, snapshot.lng);
    if (moved <= SNAPSHOT_REUSE_RADIUS_M) {
      // KAN-285 review fix — a snapshot within the reuse radius can still be
      // up to SNAPSHOT_REUSE_RADIUS_M (500m) away from the CURRENT position,
      // easily enough to cross the much tighter HERO_RADIUS_M/NEARBY_RADIUS
      // thresholds (~100m/400m). Replaying the snapshot's already-computed
      // hero/allPlaces verbatim would show stale results — instead, recover
      // each candidate place's raw lat/lng from the snapshot, recompute its
      // distance against the CURRENT coords, and run the exact same
      // processProximityTick every other path uses, so hero/grey selection,
      // and notification eligibility all react
      // to where the user actually is right now. Only the "was there an
      // API/cache call this tick" step is what's actually skipped.
      const results: Record<string, NearbyPlace[]> = {};
      for (const [poiType, places] of Object.entries(snapshot.poiPlaces)) {
        results[poiType] = (places ?? [])
          .map(p => ({ ...p, distanceMeters: getDistanceMeters(coords.lat, coords.lng, p.lat, p.lng) }))
          .sort((a, b) => a.distanceMeters - b.distanceMeters);
      }
      processProximityTick(uid, tasks, undonePoiTasks, uniquePoiTypes, poiTypesKey, coords, results, true, onUpdate);
      return;
    }
  }

  await runProximitySearch(uid, tasks, onUpdate, coords);
}

/**
 * Returns the coordinates of the last completed search, or null if no search
 * has run yet. Used by the movement gate in useTodayScreen to decide whether
 * to re-search.
 */
export function getLastSearchCoords(): { lat: number; lng: number } | null {
  return _lastSearchCoords;
}

/** The places of `poiType` in the Nearby list, for a caller that narrows them further. */
export function getNearbyPlacesOfType(poiType: string): NearbyPlace[] {
  return _lastAllPlaces[poiType] ?? [];
}

/** Reset deduplication state (call on sign-out or day boundary). */
/** With no POI task left there are no places, so none of them is temporary. */
export function clearFirstPlacesState(): void {
  _lastPoiSearchFirstPlaces = false;
}

export function resetProximityState(): void {
  _toldPlaces = [];
  _toldTaskIds.clear();
  _toldUid = null;
  _lastAllPlaces          = {};
  _lastSearchCoords       = null;
  _isSearching            = false;
  _endSearch();
  _pendingQueue   = [];
  _netInfoUnsubscribe?.();
  _netInfoUnsubscribe = null;
  _offlineUncoveredNoticeShown = false;
  _favouritePlaces = [];
  _activeTrips = [];
  _mallSnapshot = null;
  _lastPlaceContext = null;
  _notifiedCentreId = null;
  _lastTickTasks = [];
  _lastPoiSearchSource = null;
  _lastPoiSearchCoverageStatus = undefined;
  _lastPoiSearchFirstPlaces = false;

  _saverSearchedCells.clear();
}

/**
 * Trigger an on-demand search (e.g. user taps a retry button).
 * Resets the movement gate so the search always runs.
 */
export async function scanNow(
  uid: string,
  tasks: Task[],
  onUpdate: ProximityCallback,
): Promise<void> {
  _lastSearchCoords = null; // force search regardless of movement
  await runProximitySearch(uid, tasks, onUpdate, undefined, true);
}

// ─── Test helpers ─────────────────────────────────────────────────────────────

export function __getPendingQueue(): PendingSearch[] { return _pendingQueue; }
export function __clearPendingQueue(): void { _pendingQueue = []; }
export function __setNetInfoUnsubscribe(fn: (() => void) | null): void { _netInfoUnsubscribe = fn; }
/** KAN-244 — test-only: resetProximityState() deliberately doesn't touch the lifetime cap counter (see its declaration). */
export function __resetCoverageInvitationCount(): void { _coverageInvitationShownCount = 0; }
