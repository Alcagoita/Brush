/**
 * homeArea.ts — the places around home, kept on the phone (KAN-247, KAN-678).
 *
 * Settings promises help around home "even with no signal", so they are
 * fetched when a home is saved and kept fresh at every start, wherever the user
 * is. enforceSizeBudget never drops them.
 */
import { CLUSTER_LEISURE_TYPES } from '../types';
import type { HomeLocation } from './home';
import { refreshHabitatCacheIfStale } from './habitatCache';
import { getAreaDownloadPoiTypes } from './tripDownload';

/** `whole` fetches every kind again, held or not: for a home just saved. */
export function refreshHomeArea(home: Pick<HomeLocation, 'lat' | 'lng'>, whole = false): Promise<void> {
  const types = [...new Set([...getAreaDownloadPoiTypes(), ...CLUSTER_LEISURE_TYPES])];
  return refreshHabitatCacheIfStale(home.lat, home.lng, types, whole);
}
