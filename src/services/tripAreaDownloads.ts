/**
 * tripAreaDownloads.ts — a trip's area downloads in the background (KAN-600).
 *
 * Nobody should wait for something they do not need yet. `startTripAreaDownload`
 * resolves as soon as the download has *started* (the API answered its first
 * page) and rejects when it could not start, so the planner can say so and
 * offer a real retry. The rest runs here, not on a screen: leaving the planner
 * does not stop it. When it ends, the user is told: a toast while the app is
 * open, a quiet notification when it is not.
 *
 * Only while the app is alive. If it closes mid-way nothing was written (the
 * area is written once, at the end), so the trip simply has no cached places
 * yet and Places I know offers the refresh.
 */
import { AppState } from 'react-native';
import { COPY } from '../constants/copy';
import { useToastStore } from '../store/toastStore';
import { deleteTripAreaPlaces } from './habitatCache';
import { notifyTripAreaDone } from './notifications';
import { downloadTripAreaWithCloudflare } from './tripDownload';

interface Job { cancelled: boolean }

const running = new Map<string, Job>();

export interface TripAreaDownloadRequest {
  destination: string;
  center: { lat: number; lng: number };
  radiusMeters: number;
  cacheAreaId: string;
  expiresAt: number;
}

/** Whether this area is still being learned. */
export function isTripAreaDownloading(cacheAreaId: string): boolean {
  return running.has(cacheAreaId);
}

/**
 * Stop caring about a download whose trip could not be saved, so no orphaned
 * places stay behind: removed when it ends, or at once if it already has.
 */
export function cancelTripAreaDownload(cacheAreaId: string): void {
  const job = running.get(cacheAreaId);
  if (job) {
    job.cancelled = true;
    return;
  }
  deleteTripAreaPlaces(cacheAreaId);
}

async function tell(request: TripAreaDownloadRequest, ok: boolean): Promise<void> {
  if (AppState.currentState === 'active') {
    useToastStore.getState().showToast(ok
      ? COPY.tripPlanner.downloadSuccessToast(request.destination)
      : COPY.tripPlanner.downloadFailedBody(request.destination));
    return;
  }
  try {
    await notifyTripAreaDone({ cacheAreaId: request.cacheAreaId, destination: request.destination, ok });
  } catch (error) {
    console.warn('[tripAreaDownloads] could not post the notice', error);
  }
}

/** Resolves once the download has started; rejects when it could not start. The rest finishes on its own. */
export function startTripAreaDownload(request: TripAreaDownloadRequest): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const job: Job = { cancelled: false };
    running.set(request.cacheAreaId, job);
    let started = false;
    const onStarted = () => { started = true; resolve(); };

    downloadTripAreaWithCloudflare(request.center, request.radiusMeters, request.cacheAreaId, request.expiresAt, onStarted)
      .then(() => {
        running.delete(request.cacheAreaId);
        if (job.cancelled) { deleteTripAreaPlaces(request.cacheAreaId); return undefined; }
        return tell(request, true);
      })
      .catch((error: unknown) => {
        running.delete(request.cacheAreaId);
        if (!started) { reject(error); return undefined; }
        console.warn('[tripAreaDownloads] download failed after it started', error);
        return job.cancelled ? undefined : tell(request, false);
      });
  });
}
