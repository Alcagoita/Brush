/**
 * useMallCard — KAN-514. Should Today show the mall Nearby card, and with
 * which rows?
 *
 * Yes when the user is inside a centre (KAN-513) AND we hold a COMPLETE copy
 * of that centre's inventory (KAN-382). Without a complete copy the card
 * would claim shops aren't there when they are, so Today keeps the outdoor
 * NearbyCard instead.
 *
 * The centre comes from the proximity engine's place context; when the
 * engine has none this tick (it only searches with open POI tasks), from the
 * centre detector's own memory, which the Lantern keeps current. A centre's
 * inventory can finish downloading while the user is already inside, so the
 * answer is recomputed when stored inventories change.
 */

import { useEffect, useMemo, useState } from 'react';
import type { PlaceContext } from '../services/proximity';
import type { FavouriteBrand } from '../services/favouritePlaces';
import type { Task } from '../types';
import { getCurrentCentre } from '../services/centreDetection';
import { getVenueInventory, searchVenueUnits, subscribeVenueInventory } from '../services/venueInventory';
import { buildMallRows, type MallRow } from '../services/mallSuggestions';

export interface MallCard {
  venueId: string;
  name: string;
  rows: MallRow[];
  /** There are open place tasks and this centre solves none of them (KAN-519). */
  nothingToSolve: boolean;
}

export function useMallCard(
  placeContext: PlaceContext | null,
  tasks: Task[],
  favourites: FavouriteBrand[],
  /** A live day out (KAN-415): its tasks come first among rows on the same floor. */
  dayId: string | null = null,
): MallCard | null {
  const [inventoryVersion, setInventoryVersion] = useState(0);
  useEffect(() => subscribeVenueInventory(() => setInventoryVersion(v => v + 1)), []);

  const centre = placeContext?.kind === 'centre'
    ? { venueId: placeContext.venueId, name: placeContext.name }
    : placeContext == null ? getCurrentCentre() : null;
  const venueId = centre?.venueId ?? null;
  const name = centre?.name ?? null;

  return useMemo(() => {
    if (!venueId || !name) { return null; }
    if (!getVenueInventory(venueId)?.complete) { return null; }
    let unanswered = false;
    const rows = buildMallRows(
      tasks,
      poiType => searchVenueUnits(venueId, { poiType }, () => { unanswered = true; }),
      favourites,
      dayId,
    );
    const openPlaceTasks = tasks.some(t => !t.done && !!t.poi && t.kind !== 'birthday');
    return { venueId, name, rows, nothingToSolve: openPlaceTasks && !unanswered && rows.length === 0 };
  // inventoryVersion isn't read inside: it's the signal that a stored
  // inventory changed, so the same centre must be read again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venueId, name, tasks, favourites, dayId, inventoryVersion]);
}
