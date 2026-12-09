/**
 * useLanternCalls — KAN-509: the Lantern calls when it has news.
 *
 * A favourite close by: read from the places the phone already holds (the
 * habitat cache, a SQLite read) around the settled search position, only
 * when that position changes or the phone learns new places. No watcher,
 * timer, poll or request of its own. Once per favourite per local day,
 * remembered on the phone like the "around here" row's pacing.
 *
 * A new usual: folded from the learned brands Today already reads, after
 * every recount (a brush refreshes them). The usuals already told live on the
 * user doc beside the first-days hint flags, written only when they change.
 *
 * The tap on the light hears both: the dot and the line go.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AreaNotice, LanternNotice, LanternStateKind } from '../utils/lantern';
import type { PlacesMap } from '../services/proximity';
import type { LearnedBrand } from '../services/learnedPlaces';
import type { TaughtPlace } from '../services/firestore/taughtPlaces';
import type { LanternUsualsState, Task } from '../types';
import { NEARBY_RADIUS } from '../types';
import { queryHabitatCache, subscribeHabitatWrites } from '../services/habitatCache';
import { readPrompt, writePrompt } from '../services/dayPrompts';
import { upsertUser } from '../services/firestore';
import { brandKey, splitPlaces } from '../services/places';
import {
  favouriteKinds,
  foldUsualNews,
  resolveFavouriteNear,
  usualCallLive,
  usualNewsTapped,
  type FavouriteNear,
} from '../services/lanternCalls';
import { logTap } from '../services/analytics';
import type { FirstSessionState } from './useTodayScreen/useFirstSessionGate';
import { todayISO } from '../utils/date';

export interface LanternCalls {
  favourite: FavouriteNear | null;
  usual: { name: string; poiType: string } | null;
  /** The light was tapped: both calls are heard. */
  onLanternTap: () => void;
}

/** The brand of the last brush at a known place, or null. An unconfirmed brush counts as the latest. */
export function lastBrushedKey(tasks: Task[]): string | null {
  let best: { key: string; at: number } | null = null;
  for (const task of tasks) {
    if (!task.done || !task.completedPoiType || !task.completedPlaceName) { continue; }
    const at = task.completedAt?.toMillis?.() ?? Number.POSITIVE_INFINITY;
    if (!best || at > best.at) { best = { key: brandKey(task.completedPoiType, task.completedPlaceName), at }; }
  }
  return best?.key ?? null;
}

export function useLanternCalls(input: {
  uid: string | undefined;
  firstSession: FirstSessionState;
  lantern: LanternStateKind;
  areaNotice: AreaNotice | null;
  coords: { lat: number; lng: number } | null;
  nearby: PlacesMap;
  tasks: Task[];
  places: { taught: TaughtPlace[]; learned: LearnedBrand[]; loaded: boolean };
}): LanternCalls {
  const { uid, firstSession, lantern, areaNotice, coords, nearby, tasks, places } = input;
  const today = todayISO();

  // ── A favourite close by ──
  const kinds = useMemo(
    () => favouriteKinds({ lantern, areaNotice, favourites: places.taught }),
    [lantern, areaNotice, places.taught],
  );
  const kindsKey = kinds.join(',');
  const lat = coords?.lat;
  const lng = coords?.lng;
  const [placesVersion, setPlacesVersion] = useState(0);
  useEffect(() => subscribeHabitatWrites(() => setPlacesVersion(v => v + 1)), []);
  const inReach = useMemo(
    () => (lat != null && lng != null && kinds.length > 0 ? queryHabitatCache(lat, lng, kinds, NEARBY_RADIUS) : {}),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- kindsKey stands for kinds
    [lat, lng, kindsKey, placesVersion],
  );

  const shownKey = `lanternCalls.favouriteShown.${uid ?? ''}`;
  const [shownOn, setShownOn] = useState<Record<string, string>>(() => readPrompt(shownKey, {}));
  useEffect(() => { setShownOn(readPrompt(shownKey, {})); }, [shownKey]);
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const favourite = useMemo(
    () => (uid ? resolveFavouriteNear({
      lantern, areaNotice, favourites: places.taught, inReach, nearby, shownOn, activeKey, today, now: new Date(),
    }) : null),
    [uid, lantern, areaNotice, places.taught, inReach, nearby, shownOn, activeKey, today],
  );

  useEffect(() => {
    if (!favourite) {
      // Gone (walked off, closed, now in Nearby): it does not come back today.
      if (activeKey) { setActiveKey(null); }
      return;
    }
    if (favourite.key === activeKey) { return; }
    // Only today's marks are worth keeping.
    const next = { [favourite.key]: today, ...Object.fromEntries(Object.entries(shownOn).filter(([, day]) => day === today)) };
    writePrompt(shownKey, next);
    setShownOn(next);
    setActiveKey(favourite.key);
  }, [favourite, activeKey, shownOn, shownKey, today]);

  // ── A place that became your usual ──
  const [usuals, setUsuals] = useState<LanternUsualsState | undefined>(undefined);
  const usualsRead = useRef(false);
  useEffect(() => { usualsRead.current = false; setUsuals(undefined); }, [uid]);
  const usualList = useMemo(() => splitPlaces(places.taught, places.learned).usuals, [places.taught, places.learned]);
  const brushedKey = useMemo(() => lastBrushedKey(tasks), [tasks]);

  useEffect(() => {
    // Both reads must have answered, or a seed would record the wrong usuals.
    if (!uid || !firstSession.known || !places.loaded) { return; }
    const stored = usualsRead.current ? usuals : firstSession.user?.lanternUsuals;
    const { state, changed } = foldUsualNews(stored, usualList, today, brushedKey);
    usualsRead.current = true;
    if (!changed) { if (usuals !== state) { setUsuals(state); } return; }
    setUsuals(state);
    upsertUser(uid, { lanternUsuals: state }).catch(() => {});
  }, [uid, firstSession.known, firstSession.user, places.loaded, usualList, brushedKey, today, usuals]);

  const resolved = lantern === 'home' || lantern === 'outside' || lantern === 'mall' || lantern === 'trip';
  const pending = usuals?.pending ?? null;
  const usual = useMemo(
    () => (resolved && pending && usualCallLive(pending.since, today) ? { name: pending.name, poiType: pending.poiType } : null),
    [resolved, pending, today],
  );

  const onLanternTap = useCallback(() => {
    setActiveKey(null);
    if (uid && usuals?.pending) {
      const next = usualNewsTapped(usuals);
      setUsuals(next);
      upsertUser(uid, { lanternUsuals: next }).catch(() => {});
    }
  }, [uid, usuals]);

  return useMemo(() => ({ favourite, usual, onLanternTap }), [favourite, usual, onLanternTap]);
}

/** Logs `lantern_call_shown` once per call per mount, when the line really shows. */
export function useLanternCallShownLog(notice: LanternNotice | null, callKey: string | null): void {
  const logged = useRef(new Set<string>());
  useEffect(() => {
    if ((notice !== 'favouriteNear' && notice !== 'newUsual') || !callKey) { return; }
    const id = `${notice}:${callKey}`;
    if (logged.current.has(id)) { return; }
    logged.current.add(id);
    logTap('lantern_call_shown', { kind: notice === 'favouriteNear' ? 'favourite_near' : 'new_usual' });
  }, [notice, callKey]);
}
