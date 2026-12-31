/** samePlace.ts — one venue can carry a different id in the offline cache than in the API. */
import { getDistanceMeters } from '../services/maps';

interface Spot { placeId: string; name: string; lat: number; lng: number }

export function samePlace(a: Spot, b: Spot): boolean {
  return a.placeId === b.placeId ||
    (a.name.toLowerCase() === b.name.toLowerCase() &&
      getDistanceMeters(a.lat, a.lng, b.lat, b.lng) < 30);
}
