/**
 * useAwayHere — KAN-532 part 1. Today's "around here" row: far from home,
 * outside a centre, two or more things on the list that a known place within
 * 1.5 km can do and Nearby doesn't already show. Reads the habitat cache only
 * (no request of its own). Once a day; it rests a week after three days
 * shown and not tapped.
 *
 * The tap opens the Go out card on this area, today, with those tasks
 * brought along. Nothing is made until the user keeps it.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { LanternStateKind } from '../utils/lantern';
import type { PlacesMap } from '../services/proximity';
import type { Task } from '../types';
import { queryHabitatCache, subscribeHabitatWrites } from '../services/habitatCache';
import { AWAY_REACH_M, NO_PACE, awayKinds, awayTasks, paceForToday, paceTapped, type AwayPace } from '../services/awayHere';
import { readPrompt, writePrompt } from '../services/dayPrompts';
import { useNewTaskSheetStore } from '../store/newTaskSheetStore';
import { todayISO } from '../utils/date';

const PACE_KEY = 'awayHere.pace';

export interface AwayHereRow {
  count: number;
  open: () => void;
}

export function useAwayHere(input: {
  lantern: LanternStateKind;
  areaName: string | null;
  homeDistanceM: number | null;
  hasDayToday: boolean;
  areaNotice: boolean;
  coords: { lat: number; lng: number } | null;
  tasks: Task[];
  nearby: PlacesMap;
  /** No other row holds Today's quiet slot: only then does showing count. */
  slotFree: boolean;
}): AwayHereRow | null {
  const { lantern, areaName, homeDistanceM, hasDayToday, areaNotice, coords, tasks, nearby, slotFree } = input;
  const today = todayISO();

  const kinds = useMemo(
    () => (coords ? awayKinds({ lantern, areaName, homeDistanceM, hasDayToday, areaNotice, tasks }) : []),
    [lantern, areaName, homeDistanceM, hasDayToday, areaNotice, tasks, coords],
  );
  const lat = coords?.lat;
  const lng = coords?.lng;
  const kindsKey = kinds.join(',');
  // Places the phone learns while the user stands still count too.
  const [placesVersion, setPlacesVersion] = useState(0);
  useEffect(() => subscribeHabitatWrites(() => setPlacesVersion(v => v + 1)), []);
  // Only what the phone holds: a SQLite read, never a request.
  const inReach = useMemo(
    () => (lat != null && lng != null && kinds.length > 0 ? queryHabitatCache(lat, lng, kinds, AWAY_REACH_M) : {}),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- kindsKey stands for kinds
    [lat, lng, kindsKey, placesVersion],
  );
  const found = useMemo(
    () => awayTasks({ lantern, areaName, homeDistanceM, hasDayToday, areaNotice, tasks, nearby, inReach }),
    [lantern, areaName, homeDistanceM, hasDayToday, areaNotice, tasks, nearby, inReach],
  );

  // Pacing is read once and settled the first time the row would show today.
  const [pace, setPace] = useState<AwayPace>(() => readPrompt(PACE_KEY, NO_PACE));
  // Only a row that really takes the slot is shown, so only then is it paced.
  const decision = useMemo(() => (found && slotFree ? paceForToday(pace, today) : null), [found, slotFree, pace, today]);
  useEffect(() => {
    if (!decision || decision.next === pace) { return; }
    writePrompt(PACE_KEY, decision.next);
    setPace(decision.next);
  }, [decision, pace]);

  const open = useCallback(() => {
    if (!found || !coords || !areaName) { return; }
    const next = paceTapped(pace, today);
    writePrompt(PACE_KEY, next);
    setPace(next);
    useNewTaskSheetStore.getState().open({
      tab: 'goOut',
      prefillArea: { name: areaName, lat: coords.lat, lng: coords.lng },
      bringTaskIds: found.map(task => task.id),
    });
  }, [found, coords, areaName, pace, today]);

  const show = !!found && !!decision?.show;
  const count = found?.length ?? 0;
  return useMemo(() => (show ? { count, open } : null), [show, count, open]);
}
