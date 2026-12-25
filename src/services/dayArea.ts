/**
 * dayArea.ts — KAN-567: the app learns a day out's place by itself.
 *
 * A day kept for a place the phone holds nothing about starts one quiet area
 * download for the day's 1.5 km circle (the circle its counts use), so the day
 * works offline when it comes. Nothing is asked and nothing shows a radius or a
 * size. The record lives on the phone only: the learned rows carry
 * `cache_area_id = day:<outingId>` and an expiry of the day's date + 5 days,
 * and the boot sweep (`deleteExpiredTripPlaces`) clears them after that.
 *
 * Owner, 2026-12-07: "already known" means any cached place in that circle; the
 * Wi-Fi-only setting is followed; nothing happens offline (Today's load tries
 * again for a waiting day).
 *
 * KAN-576: a place our API knows nothing about is remembered as such for a day,
 * so Today's load doesn't ask about it every time. Only for a day: a town we
 * don't hold yet answers the same, and may be ready tomorrow.
 */

import NetInfo from '@react-native-community/netinfo';
import type { Outing } from '../types';
import { getDistanceMeters } from './geoDistance';
import { DAY_AREA_RADIUS_M } from './dayOut';
import { dayState } from './dayLive';
import { getWifiOnlyDownloads, hasCachedPlacesNear, setAreaExpiry } from './habitatCache';
import { readPrompt, writePrompt } from './dayPrompts';
import { computeTripExpiresAt, downloadTripAreaWithCloudflare, EmptyAreaError } from './tripDownload';

/** The cache area id of a day's learned place. */
export function dayAreaId(outingId: string): string {
  return `day:${outingId}`;
}

/** Centres of downloads still running, so two days in one area start one download. */
const inFlight: { lat: number; lng: number }[] = [];
/** A day whose download is still running: the expiry its rows must end with (a date edit meanwhile). */
const latestExpiry = new Map<string, number>();

/** Day places our API answered nothing for, and when it was asked. On the phone only. */
interface EmptyArea { lat: number; lng: number; askedAt: number }
const EMPTY_AREAS_KEY = 'empty-day-areas';
const EMPTY_AREA_KEEP_MS = 24 * 60 * 60 * 1_000;

function emptyAreas(): EmptyArea[] {
  const now = Date.now();
  // A clock set back must not keep a record for longer than a day.
  return readPrompt<EmptyArea[]>(EMPTY_AREAS_KEY, []).filter(({ askedAt }) => askedAt <= now && now - askedAt < EMPTY_AREA_KEEP_MS);
}

export function __resetDayAreaForTests(): void {
  inFlight.length = 0;
  latestExpiry.clear();
}

function release(at: { lat: number; lng: number }): void {
  const index = inFlight.indexOf(at);
  if (index >= 0) { inFlight.splice(index, 1); }
}

async function canDownload(): Promise<boolean> {
  try {
    const net = await NetInfo.fetch();
    if (net.isConnected === false) { return false; }
    if (getWifiOnlyDownloads() && net.type != null && net.type !== 'wifi') { return false; }
    return true;
  } catch {
    return false;
  }
}

/**
 * The day's date changed: whatever was learned for it now expires at the new
 * date + 5 days. Rows still being downloaded take it when they land.
 */
export function moveDayAreaExpiry(outingId: string, date: string): void {
  const expiresAt = computeTripExpiresAt(date);
  setAreaExpiry(dayAreaId(outingId), expiresAt);
  if (latestExpiry.has(outingId)) { latestExpiry.set(outingId, expiresAt); }
}

/**
 * Starts learning a day's place when the phone holds nothing there. Returns
 * true only when a download really started, which is what lets Keep say
 * "I'll get to know it before then". The download itself is never awaited.
 */
export async function learnDayArea(
  outingId: string,
  center: { lat: number; lng: number },
  date: string,
): Promise<boolean> {
  // Already learned for this day (a date edit): the expiry follows the date.
  moveDayAreaExpiry(outingId, date);
  if (hasCachedPlacesNear(center.lat, center.lng, DAY_AREA_RADIUS_M)) { return false; }
  if (emptyAreas().some(at => at.lat === center.lat && at.lng === center.lng)) { return false; }
  if (inFlight.some(at => getDistanceMeters(at.lat, at.lng, center.lat, center.lng) <= DAY_AREA_RADIUS_M)) { return false; }

  // Reserved before the network check, so a call made meanwhile sees it.
  const at = { lat: center.lat, lng: center.lng };
  inFlight.push(at);
  if (!(await canDownload())) { release(at); return false; }

  const id = dayAreaId(outingId);
  const expiresAt = computeTripExpiresAt(date);
  latestExpiry.set(outingId, expiresAt);
  downloadTripAreaWithCloudflare(at, DAY_AREA_RADIUS_M, id, expiresAt)
    .then(() => {
      const latest = latestExpiry.get(outingId);
      if (latest != null && latest !== expiresAt) { setAreaExpiry(id, latest); }
    })
    .catch(err => {
      if (err instanceof EmptyAreaError) {
        writePrompt(EMPTY_AREAS_KEY, [...emptyAreas(), { ...at, askedAt: Date.now() }]);
        return;
      }
      console.warn('[dayArea] learning a day out place failed', err);
    })
    .finally(() => {
      release(at);
      latestExpiry.delete(outingId);
    });
  return true;
}

/**
 * Today's load: a waiting day whose place is still unknown (kept offline, or a
 * download that failed) gets another go. The held check stops repeats.
 */
export async function learnWaitingDayAreas(outings: Outing[], today: string): Promise<void> {
  for (const outing of outings) {
    if (dayState(outing, today) !== 'waiting') { continue; }
    await learnDayArea(outing.id, { lat: outing.centerLat, lng: outing.centerLng }, outing.date);
  }
}
