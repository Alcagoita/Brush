/**
 * tripAreaLearning.ts — which trip areas are being learned right now (KAN-600).
 *
 * One fact for every screen: the Trips list and Places I know both read it, and
 * a retry from either shows on the other. Kept apart from the download service
 * so a screen can read it without pulling in notifications.
 */
import { useSyncExternalStore } from 'react';
import { refreshTripArea } from './tripDownload';
import type { Trip } from '../types';

export interface Job { cancelled: boolean }

export const running = new Map<string, Job>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function mark(cacheAreaId: string, job: Job | null): void {
  if (job) { running.set(cacheAreaId, job); } else { running.delete(cacheAreaId); }
  listeners.forEach(listener => listener());
}

/** Whether this area is still being learned. */
export function isTripAreaDownloading(cacheAreaId: string): boolean {
  return running.has(cacheAreaId);
}

/** Re-renders a screen when this area starts or stops learning. */
export function useTripAreaLearning(cacheAreaId: string): boolean {
  return useSyncExternalStore(subscribe, () => running.has(cacheAreaId));
}

/** Re-renders a list when any area starts or stops learning; read each with isTripAreaDownloading. */
export function useTripAreasLearning(): string {
  return useSyncExternalStore(subscribe, () => [...running.keys()].sort().join('|'));
}

/**
 * Retry of a trip's area (the Trips list, Places I know). Counts as learning
 * while it runs. Throws when it fails.
 */
export async function retryTripAreaDownload(uid: string, trip: Trip): Promise<void> {
  if (running.has(trip.cacheAreaId)) { return; }
  mark(trip.cacheAreaId, { cancelled: false });
  try {
    await refreshTripArea(uid, trip);
  } finally {
    mark(trip.cacheAreaId, null);
  }
}
