/**
 * useLanternCalls — KAN-509: the Lantern calls when it has news.
 *
 * A favourite close by: read from the places the phone already holds (the
 * habitat cache, a SQLite read) around the settled search position, only
 * when that position changes or the phone learns new places. No watcher,
 * timer, poll or request of its own. Once per favourite per local day,
 * remembered on the phone like the "around here" row's pacing.
 *
 * KAN-620: the favourite call is one thing with one lifetime. The dot, the
 * line and the mark in Places stay while the favourite is close and open, and
 * end on walk-off, closing, Nearby taking it, "Not today" or the day's end.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AreaNotice, LanternNotice, LanternStateKind } from '../utils/lantern';
import type { PlacesMap } from '../services/proximity';
import type { Task } from '../types';
import type { TaughtPlace } from '../services/firestore/taughtPlaces';
import { NEARBY_RADIUS } from '../types';
import { queryHabitatCache, subscribeHabitatWrites } from '../services/habitatCache';
import { readPrompt, writePrompt } from '../services/dayPrompts';
import {
  favouriteKinds,
  resolveFavouriteNear,
  type FavouriteNear,
} from '../services/lanternCalls';
import { logTap } from '../services/analytics';
import { todayISO } from '../utils/date';

export interface LanternCalls {
  favourite: FavouriteNear | null;
  /** "Not today": the favourite's call ends until tomorrow (KAN-620). */
  dismissFavourite: () => void;
}

export function useLanternCalls(input: {
  uid: string | undefined;
  lantern: LanternStateKind;
  areaNotice: AreaNotice | null;
  coords: { lat: number; lng: number } | null;
  nearby: PlacesMap;
  tasks: readonly Task[];
  places: { favourites: TaughtPlace[]; loaded: boolean };
}): LanternCalls {
  const { uid, lantern, areaNotice, coords, nearby, tasks, places } = input;
  const today = todayISO();

  // ── A favourite close by ──
  const kinds = useMemo(
    () => favouriteKinds({ lantern, areaNotice, favourites: places.favourites }),
    [lantern, areaNotice, places.favourites],
  );
  const kindsKey = kinds.join(',');
  const lat = coords?.lat;
  const lng = coords?.lng;
  const [placesVersion, setPlacesVersion] = useState(0);
  useEffect(() => subscribeHabitatWrites(() => setPlacesVersion(v => v + 1)), []);
  const inReach = useMemo(
    () => (lat != null && lng != null && kinds.length > 0 ? queryHabitatCache(lat, lng, kinds, NEARBY_RADIUS, { maxResultsPerType: null }) : {}),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- kindsKey stands for kinds
    [lat, lng, kindsKey, placesVersion],
  );

  const shownKey = `lanternCalls.favouriteShown.${uid ?? ''}`;
  const [shownOn, setShownOn] = useState<Record<string, string>>(() => readPrompt(shownKey, {}));
  useEffect(() => { setShownOn(readPrompt(shownKey, {})); }, [shownKey]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  // KAN-620 — a call that lasts must end when its branch closes, even with
  // nobody moving: one timer to that minute, never a poll.
  const [clock, setClock] = useState(0);

  const favourite = useMemo(
    () => (uid ? resolveFavouriteNear({
      lantern, areaNotice, favourites: places.favourites, inReach, nearby, tasks, shownOn, activeKey, today, now: new Date(),
    }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clock re-reads the time
    [uid, lantern, areaNotice, places.favourites, inReach, nearby, tasks, shownOn, activeKey, today, clock],
  );
  const closeKey = favourite?.key ?? null;
  const closeMin = favourite?.closeMin ?? null;
  useEffect(() => {
    if (closeKey == null || closeMin == null) { return; }
    const now = new Date();
    const closes = new Date(now);
    closes.setHours(0, closeMin, 0, 0);
    if (closes <= now) { return; }
    const timer = setTimeout(() => setClock(c => c + 1), closes.getTime() - now.getTime() + 1000);
    return () => clearTimeout(timer);
  }, [closeKey, closeMin, clock]);

  useEffect(() => {
    if (!favourite) {
      // Gone (walked off, closed, now in Nearby): it does not come back today.
      if (activeKey) { setActiveKey(null); }
      return;
    }
    // Already showing and already marked for today: nothing to record.
    if (favourite.key === activeKey && shownOn[favourite.key] === today) { return; }
    // Only today's marks are worth keeping.
    const next = { [favourite.key]: today, ...Object.fromEntries(Object.entries(shownOn).filter(([, day]) => day === today)) };
    writePrompt(shownKey, next);
    setShownOn(next);
    setActiveKey(favourite.key);
  }, [favourite, activeKey, shownOn, shownKey, today]);

  // Today's mark is already written, so letting go of the call ends it for the day.
  const dismissFavourite = useCallback(() => { setActiveKey(null); }, []);

  return useMemo(() => ({ favourite, dismissFavourite }), [favourite, dismissFavourite]);
}

/** Logs `lantern_call_shown` once per call per mount, when the line really shows. */
export function useLanternCallShownLog(notice: LanternNotice | null, callKey: string | null): void {
  const logged = useRef(new Set<string>());
  useEffect(() => {
    if (notice !== 'favouriteNear' || !callKey) { return; }
    const id = `${notice}:${callKey}`;
    if (logged.current.has(id)) { return; }
    logged.current.add(id);
    logTap('lantern_call_shown', { kind: 'favourite_near' });
  }, [notice, callKey]);
}
