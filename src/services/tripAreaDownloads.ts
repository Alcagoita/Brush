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
 * area is written once, at the end), so the trip simply has no places on the phone
 * and the Trips list says so and offers "Try again".
 */
import { AppState } from 'react-native';
import { COPY } from '../constants/copy';
import { formatDateShort } from '../utils/date';
import { useToastStore } from '../store/toastStore';
import { deleteTripAreaPlaces } from './habitatCache';
import { notifyTripAreaDone } from './notifications';
import { downloadTripAreaWithCloudflare } from './tripDownload';
import { latestTripDates, noteTripDates } from './tripDateChanges';
import { isTripAreaDownloading, mark, running, type Job } from './tripAreaLearning';
import { reportHandledError } from './crashlytics';

export { isTripAreaDownloading };

export interface TripAreaDownloadRequest {
  destination: string;
  center: { lat: number; lng: number };
  radiusMeters: number;
  cacheAreaId: string;
  expiresAt: number;
  /** The trip's end date, the one shown to the user. */
  endDate: string;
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
  // The dates may have changed while the area was being learned.
  const { endDate } = latestTripDates(request.cacheAreaId) ?? request;
  const until = formatDateShort(endDate);
  if (AppState.currentState === 'active') {
    useToastStore.getState().showToast(ok
      ? COPY.tripPlanner.downloadSuccessToast(request.destination, until)
      : COPY.tripPlanner.downloadFailedBody(request.destination), undefined, true);
    return;
  }
  try {
    await notifyTripAreaDone({ cacheAreaId: request.cacheAreaId, destination: request.destination, ok, until });
  } catch (error) {
    reportHandledError('[tripAreaDownloads] could not post the notice', error);
  }
}

/** Resolves once the download has started; rejects when it could not start. The rest finishes on its own. */
export function startTripAreaDownload(request: TripAreaDownloadRequest): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const job: Job = { cancelled: false };
    mark(request.cacheAreaId, job);
    noteTripDates(request.cacheAreaId, { endDate: request.endDate, expiresAt: request.expiresAt });
    let started = false;
    const onStarted = () => { started = true; resolve(); };

    downloadTripAreaWithCloudflare(request.center, request.radiusMeters, request.cacheAreaId, request.expiresAt, onStarted)
      .then(() => {
        mark(request.cacheAreaId, null);
        if (job.cancelled) { deleteTripAreaPlaces(request.cacheAreaId); return undefined; }
        return tell(request, true);
      })
      .catch((error: unknown) => {
        mark(request.cacheAreaId, null);
        if (!started) { reject(error); return undefined; }
        reportHandledError('[tripAreaDownloads] download failed after it started', error);
        return job.cancelled ? undefined : tell(request, false);
      });
  });
}
