/**
 * useClusterRow — KAN-504. The Lantern's "Nothing on your list close by."
 * and Today's cluster row, from what the phone already holds.
 *
 * No new sensing: the cache is read again only when the settled search
 * position, the task kinds or the cache's own contents change. No watcher,
 * no timer, no request (KAN-231).
 */

import { useEffect, useMemo, useState } from 'react';
import type { LanternStateKind } from '../utils/lantern';
import type { Task } from '../types';
import { CLUSTER_REACH_M } from '../types';
import type { FavouriteBrand } from '../services/favouritePlaces';
import { queryHabitatCache, subscribeHabitatWrites } from '../services/habitatCache';
import { closedNearTaskIds, clusterRowKinds, nextHoursChange, resolveClusterRow, type ClusterRowResult } from '../services/clusterRow';

export function useClusterRow(input: {
  coords: { lat: number; lng: number } | null;
  nearbyReady: boolean;
  lantern: LanternStateKind;
  areaNotice: boolean;
  tasks: Task[];
  nearbySilent: boolean;
  favourites: FavouriteBrand[];
}): ClusterRowResult & { closedNear: Set<string> } {
  const { coords, nearbyReady, lantern, areaNotice, tasks, nearbySilent, favourites } = input;
  const lat = coords?.lat;
  const lng = coords?.lng;
  const kindsKey = useMemo(() => clusterRowKinds(tasks).join(','), [tasks]);

  // Uncapped: the reach and task filters run first, then the cap
  // (CLUSTER_PLACES_PER_KIND). Places the phone learns while the user stands
  // still count too.
  const [placesVersion, setPlacesVersion] = useState(0);
  useEffect(() => subscribeHabitatWrites(() => setPlacesVersion(v => v + 1)), []);

  const inReach = useMemo(
    () => (lat != null && lng != null && kindsKey ? queryHabitatCache(lat, lng, kindsKey.split(','), CLUSTER_REACH_M, { maxResultsPerType: null }) : {}),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- placesVersion re-reads after a cache write
    [lat, lng, kindsKey, placesVersion],
  );

  // KAN-616 — tasks whose place is close by but closed: the row's "Closed?"
  // and the Lantern's closed line.
  // Read again when a place close by opens or closes: one timer to that minute, never a poll.
  const [clock, setClock] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- clock re-reads the time
  const closedNear = useMemo(() => closedNearTaskIds(tasks, inReach), [tasks, inReach, clock]);
  useEffect(() => {
    const at = nextHoursChange(tasks, inReach);
    if (!at) { return; }
    const timer = setTimeout(() => setClock(c => c + 1), at.getTime() - Date.now() + 1000);
    return () => clearTimeout(timer);
  }, [tasks, inReach, clock]);

  const result = useMemo(
    () => resolveClusterRow({
      coords: lat != null && lng != null ? { lat, lng } : null,
      nearbyReady, lantern, areaNotice, tasks, nearbySilent, inReach, favourites,
    }),
    [lat, lng, nearbyReady, lantern, areaNotice, tasks, nearbySilent, inReach, favourites],
  );
  return useMemo(() => ({ ...result, closedNear }), [result, closedNear]);
}
