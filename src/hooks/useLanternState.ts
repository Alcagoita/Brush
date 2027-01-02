/**
 * useLanternState — KAN-301
 *
 * Wires the pure Lantern resolver (utils/lantern) to live inputs: the proximity
 * engine's mall/trip context, the last-known position, connectivity, the stored
 * home anchor (services/home, KAN-247), and a reverse-geocoded city name for
 * the Outside state.
 *
 * Position, POI-independent (KAN-301 review): the Lantern's home/outside
 * resolution must not depend on POI tasks existing — a user standing in their
 * own kitchen with nothing to brush still needs to read "Home". The proximity
 * engine only searches (and thus only reports `coords`) when there are open POI
 * tasks, so this hook takes its OWN one-shot low-accuracy fix when `coords` is
 * null and permission is granted. One read, no watcher, no interval (KAN-231);
 * it never fires again once any position is known. Until a fix exists the
 * resolver holds `locating` rather than guessing Outside.
 *
 * While location is off (KAN-641) no earlier position counts: it says "Can't
 * find you", with or without a home set, and starts looking afresh once location is back.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateCentreContext } from '../services/centreDetection';
import { subscribeVenueInventory } from '../services/venueInventory';
import { AppState } from 'react-native';
import type { PlaceContext } from '../services/proximity';
import { distanceFromHome, getHomeLocation } from '../services/home';
import { reverseGeocode } from '../services/maps';
import { getLastKnownPosition, getPositionLowAccuracy } from '../services/geolocation';
import { useLocationAccess } from '../services/locationAccess';
import { getCachedAreaName, subscribeHabitatWrites } from '../services/habitatCache';
import { NEARBY_RADIUS } from '../services/proximity';
import { useOfflineCoverage } from './useOfflineCoverage';
import { resolveLanternState, resolveHomeProximity, type LanternState } from '../utils/lantern';
import { todayISO } from '../utils/date';

export interface LanternCoords { lat: number; lng: number; }

/** Once locating shows, keep it visible this long so a fast fix can't flash it. */
export const LOCATING_MIN_MS = 400;
/**
 * How long we keep saying "Looking around…" AFTER the position call has
 * actually failed, before admitting we can't find the user (KAN-377).
 *
 * This is a budget measured from the first rejection, never from when we
 * started looking. A pending fix is not a failed one: online or offline,
 * "Can't find you" must mean we gave up, not that we're still trying — the
 * old 10 s timer claimed failure while `getPositionLowAccuracy` was still
 * running, which offline is the normal case, not the exception.
 */
export const LOCATING_CEILING_MS = 10_000;
/**
 * The same budget while offline. A cold GPS fix with no assistance data
 * (which arrives over the network) routinely takes far longer, and retries
 * fail until the satellites are acquired.
 *
 * PROVISIONAL — KAN-377 AC2 requires a real cold-start TTFF measurement,
 * outdoors and indoors, with the radio off. Set this from that number.
 */
export const LOCATING_CEILING_OFFLINE_MS = 90_000;
/** First gap after a rejected fix. Keep looking less often during a long outage. */
export const FIX_RETRY_MS = 5_000;

export function useLanternState(
  placeContext: PlaceContext | null,
  coords: LanternCoords | null,
  permissionGranted: boolean,
): LanternState {
  const wasHomeRef = useRef(false);
  const [cityName, setCityName] = useState<string | null>(null);
  /** A fix this hook obtained live. */
  const [seedCoords, setSeedCoords] = useState<LanternCoords | null>(null);
  /**
   * The OS's cached fix, held apart from `seedCoords` on purpose: it must not
   * appear in the seed effect's dependencies. When it did, arriving cached
   * coords changed `effectiveCoords`, which re-ran that effect, which tore down
   * the live request still in flight — so the app kept a five-minute-old
   * position and never took the fresh one. A head start must not cancel the
   * race it started.
   */
  const [cachedSeed, setCachedSeed] = useState<LanternCoords | null>(null);

  // Engine coords first (a moving user with POI tasks stays freshest), then our
  // own live fix, then the cached one. Later sources never displace earlier.
  // None of them while location is off: they are from before (KAN-641).
  const locationOff = useLocationAccess().allowed === false;
  const effectiveCoords = locationOff ? null : coords ?? seedCoords ?? cachedSeed;

  const { offline } = useOfflineCoverage();

  /**
   * When the position call first REJECTED, or null while it has never failed
   * (including while one is still in flight). The failure claim is measured
   * from here — see LOCATING_CEILING_MS.
   */
  const [fixRejectedAt, setFixRejectedAt] = useState<number | null>(null);

  // Position seed — only when we have no fix at all and permission is granted.
  // Stops the moment a fix exists, so it can never become a watcher on a
  // located user.
  //
  // It retries (KAN-377). Before, a single rejection ended it: the effect's
  // deps couldn't change without a fix, so one failed cold attempt left the app
  // with no position until the user backgrounded and reopened it. Offline, that
  // first attempt failing is the ordinary case — the satellites simply aren't
  // acquired yet — so giving up on it read as the app having stopped.
  useEffect(() => {
    if (coords || seedCoords || !permissionGranted || locationOff) { return; }
    let cancelled = false;
    let delay = FIX_RETRY_MS;
    let retry: ReturnType<typeof setTimeout> | null = null;

    // The OS's cached fix first — it answers now, costs nothing, and offline
    // it is the difference between "Looking around…" for a minute and the
    // Lantern resolving immediately. Only ever a head start: the live attempt
    // below runs regardless and overwrites this the moment it lands.
    getLastKnownPosition()
      .then(pos => {
        if (cancelled || !pos) { return; }
        setCachedSeed({ lat: pos.lat, lng: pos.lng });
      })
      .catch(() => { /* no cached fix — the live attempt is already running */ });

    const attempt = (): void => {
      getPositionLowAccuracy()
        .then(pos => {
          if (cancelled || !pos) { return; }
          setSeedCoords({ lat: pos.lat, lng: pos.lng });
          setFixRejectedAt(null);
        })
        .catch(() => {
          if (cancelled) { return; }
          // Keep the FIRST rejection's timestamp: the budget runs from when we
          // started failing, not from the latest retry.
          setFixRejectedAt(prev => prev ?? Date.now());
          retry = setTimeout(attempt, delay);
          delay = Math.min(delay * 2, 60_000);
        });
    };
    attempt();

    return () => { cancelled = true; if (retry) { clearTimeout(retry); } };
  }, [coords, seedCoords, permissionGranted, locationOff]);

  // Re-seed on foreground. The seed above runs once and then holds forever, so
  // without this a no-POI-task user (whom the engine never supplies coords for)
  // would keep yesterday's fix after reopening the app. Clearing seedCoords on
  // a background→active transition lets the effect above take exactly one fresh
  // read — still no watcher, no interval (KAN-231). A no-op when the engine has
  // coords: effectiveCoords stays non-null, so the seed effect early-returns.
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') { setSeedCoords(null); setCachedSeed(null); }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!locationOff) { return; }
    setSeedCoords(null);
    setCachedSeed(null);
    setFixRejectedAt(null);
  }, [locationOff]);

  const home = getHomeLocation();
  const homeSet = home != null;
  // null = position not known yet → the resolver holds `locating` (never Outside).
  const homeDistanceM: number | null =
    homeSet && effectiveCoords ? distanceFromHome(effectiveCoords) : null;

  // KAN-513 — the engine only resolves a place context while it searches
  // (open POI tasks). Without one, the Lantern's own fix answers "inside a
  // centre?" through the same detector and the same enter/leave memory.
  //
  // Only a live fix (the engine's or our own) feeds that memory. The OS's
  // cached fix can be minutes old: letting it enter a centre would hold the
  // user "inside" through the first live fix just outside the door.
  const liveCoords = locationOff ? null : coords ?? seedCoords;
  const centreLat = liveCoords?.lat;
  const centreLng = liveCoords?.lng;
  // A centre's outline can land after the fix did (first download while the
  // user is already inside): re-check when the stored outlines change.
  const [outlinesVersion, setOutlinesVersion] = useState(0);
  useEffect(() => subscribeVenueInventory(() => setOutlinesVersion(v => v + 1)), []);
  const centreContext = useMemo<PlaceContext>(() => {
    if (placeContext || centreLat == null || centreLng == null) { return null; }
    const centre = updateCentreContext(centreLat, centreLng);
    return centre ? { kind: 'centre', venueId: centre.venueId, name: centre.name } : null;
  // outlinesVersion isn't read inside: it's the signal that the stored
  // outlines changed, so the same position must be checked again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeContext, centreLat, centreLng, outlinesVersion]);

  const state = resolveLanternState({
    placeContext: placeContext ?? centreContext,
    todayIso: todayISO(),
    homeSet,
    located: effectiveCoords != null,
    homeDistanceM,
    wasHome: wasHomeRef.current,
    cityName,
  });

  // ── Locating / unavailable timing (KAN-301 review) ──────────────────────────
  // The resolver returns `locating` while no fix exists. We
  // never render an empty block, but we also don't want to flash "Looking
  // around…" for a warm start (coords already present → `state` is a real state,
  // so we're never waiting). While genuinely waiting for the FIRST fix:
  //   • hold `locating` at least LOCATING_MIN_MS so a fast fix can't flash it,
  //   • fall through to `unavailable` after LOCATING_CEILING_MS,
  //   • never regress once any real state has resolved (a later coord loss holds
  //     the last resolved state instead of blinking back to locating).
  const resolvedOnceRef = useRef(false);
  const lastRealRef = useRef<LanternState | null>(null);
  const locatingStartRef = useRef<number | null>(null);
  const isReal = state.kind !== 'locating';
  if (isReal) { resolvedOnceRef.current = true; lastRealRef.current = state; }
  // A home just removed is not held either (KAN-678): "Around home" must go.
  if (!homeSet && lastRealRef.current?.kind === 'home') { resolvedOnceRef.current = false; lastRealRef.current = null; }
  // Location off: the last area is not held, now or when it comes back.
  const lost = locationOff && !isReal;
  if (lost) { resolvedOnceRef.current = false; lastRealRef.current = null; }
  const waiting = !locationOff && !isReal && !resolvedOnceRef.current;

  const [waitPhase, setWaitPhase] = useState<'none' | 'locating' | 'unavailable'>(
    () => (state.kind === 'locating' ? 'locating' : 'none'),
  );

  const ceilingMs = offline ? LOCATING_CEILING_OFFLINE_MS : LOCATING_CEILING_MS;

  useEffect(() => {
    if (waiting) {
      if (locatingStartRef.current == null) { locatingStartRef.current = Date.now(); }
      setWaitPhase('locating');
      // Still trying — the call hasn't failed, so there is nothing to admit.
      // This is what stops "Can't find you" appearing over a fix that is
      // simply slow, which offline is most of them (KAN-377).
      if (fixRejectedAt == null) { return; }
      const remaining = fixRejectedAt + ceilingMs - Date.now();
      if (remaining <= 0) { setWaitPhase('unavailable'); return; }
      const ceiling = setTimeout(() => setWaitPhase('unavailable'), remaining);
      return () => clearTimeout(ceiling);
    }
    // Not waiting (a real fix arrived, or we never waited). If locating was on
    // screen, keep it until the min-visible floor elapses; otherwise drop it now.
    if (locatingStartRef.current != null) {
      const remaining = LOCATING_MIN_MS - (Date.now() - locatingStartRef.current);
      locatingStartRef.current = null;
      if (remaining > 0) {
        const floor = setTimeout(() => setWaitPhase('none'), remaining);
        return () => clearTimeout(floor);
      }
    }
    setWaitPhase('none');
  }, [waiting, fixRejectedAt, ceilingMs]);

  const display: LanternState =
    lost || waitPhase === 'unavailable' ? { kind: 'unavailable' }
      : waitPhase === 'locating' ? { kind: 'locating' }
        : isReal ? state
          : (lastRealRef.current ?? { kind: 'locating' });

  // Track the RAW home-proximity buffer independently of the rendered state
  // (KAN-301 review): a mall/trip override must not clear it, or leaving that
  // context while still inside the 200 m leave threshold would wrongly flip to
  // Outside. When the position is unknown, hold the previous value.
  const homeProximity = homeDistanceM != null
    ? resolveHomeProximity(homeDistanceM, wasHomeRef.current)
    : homeSet && wasHomeRef.current;
  useEffect(() => {
    wasHomeRef.current = homeProximity;
  });

  // Fetch a name only when the resolved state is actually Outside — this
  // respects the hysteresis band (no wasted geocode while the buffer still
  // reads Home) and skips it entirely for mall/trip/home/locating.
  const wantCity = state.kind === 'outside' && effectiveCoords != null;

  // KAN-569 — a search's places are written after the search settles, which is
  // after the Lantern first looked. Looking again when they land is how the area
  // of THIS position reaches the label without a timer.
  const [placesVersion, setPlacesVersion] = useState(0);
  useEffect(() => subscribeHabitatWrites(() => setPlacesVersion(v => v + 1)), []);
  const namedForRef = useRef<string | null>(null);
  const geocodedForRef = useRef<string | null>(null);

  const lat = effectiveCoords?.lat;
  const lng = effectiveCoords?.lng;
  useEffect(() => {
    if (!wantCity || lat == null || lng == null) {
      setCityName(null);
      namedForRef.current = null;
      geocodedForRef.current = null;
      return;
    }
    const here = `${lat},${lng}`;
    // A move to a new position never briefly shows the old area's name (it
    // reads "Out and about" until the new one lands). A re-look at the SAME
    // position (new places written) keeps what is on screen until it has better.
    if (namedForRef.current !== here) {
      setCityName(null);
      namedForRef.current = here;
      geocodedForRef.current = null;
    }

    // KAN-569 — the smallest area, in order: the area stored with the places
    // cached within reach of this position (a local SQLite read, so it works
    // offline and costs no request), then the city by reverse geocode. A
    // geocoded city never replaces an area we hold: the cache answers first and
    // the geocode only fills a name that is still empty.
    const cached = getCachedAreaName(lat, lng, NEARBY_RADIUS);
    if (cached) { setCityName(cached); return; }

    // One request in flight per position. An empty answer or a failure frees it, so
    // the next look (connectivity back, places written) tries again; a name keeps it.
    if (offline || geocodedForRef.current === here) { return; }
    geocodedForRef.current = here;
    const release = (): void => { if (geocodedForRef.current === here) { geocodedForRef.current = null; } };
    reverseGeocode(lat, lng)
      .then(name => {
        // Still the same position, and something to say.
        if (namedForRef.current !== here) { return; }
        if (!name) { release(); return; }
        setCityName(held => held ?? name);
      })
      .catch(release);
  }, [wantCity, lat, lng, offline, placesVersion]);

  return display;
}
