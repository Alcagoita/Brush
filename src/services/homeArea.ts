/**
 * homeArea.ts — the places around home, kept on the phone (KAN-247, KAN-678).
 *
 * Settings promises help around home "even with no signal", so they are
 * fetched when a home is saved and kept fresh at every start, wherever the user
 * is. enforceSizeBudget never drops them.
 *
 * The first fetch can be cut short (no signal, Wi-Fi only, the app closed), so
 * the phone remembers which home was fetched whole. Until it was, every start
 * asks for all of it again: a few places left from passing by would otherwise
 * make the area look fresh.
 */
import Storage from 'expo-sqlite/kv-store';
import { CLUSTER_LEISURE_TYPES } from '../types';
import { reportHandledError } from './crashlytics';
import type { HomeLocation } from './home';
import { refreshHabitatCacheIfStale } from './habitatCache';
import { getAreaDownloadPoiTypes } from './tripDownload';

const FETCHED_KEY = '@brush/home_area_fetched';

type HomePoint = Pick<HomeLocation, 'lat' | 'lng'>;

/** About 100 m: enough to tell homes apart without keeping the exact spot. */
const areaKey = (home: HomePoint) => `${home.lat.toFixed(3)},${home.lng.toFixed(3)}`;

/** `whole` fetches every kind again, held or not: for a home just saved. */
export async function refreshHomeArea(home: HomePoint, whole = false): Promise<void> {
  const key = areaKey(home);
  const fetched = await Storage.getItem(FETCHED_KEY).catch(err => {
    reportHandledError('[homeArea] read failed', err);
    return null;
  });
  const owed = whole || fetched !== key;
  const types = [...new Set([...getAreaDownloadPoiTypes(), ...CLUSTER_LEISURE_TYPES])];
  const complete = await refreshHabitatCacheIfStale(home.lat, home.lng, types, owed);
  if (owed && complete) { await Storage.setItem(FETCHED_KEY, key); }
}

/** The home was removed: nothing about where it was stays here. */
export async function forgetHomeArea(): Promise<void> {
  await Storage.removeItem(FETCHED_KEY);
}
