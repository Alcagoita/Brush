/**
 * KAN-600 — a trip's area learns in the background: the caller waits only for
 * it to start, and is told (toast or notification) when it ends.
 */
const mockDownload = jest.fn();
jest.mock('../../src/services/tripDownload', () => ({
  downloadTripAreaWithCloudflare: (...args: unknown[]) => mockDownload(...args),
}));

const mockDeletePlaces = jest.fn();
jest.mock('../../src/services/habitatCache', () => ({
  deleteTripAreaPlaces: (...args: unknown[]) => mockDeletePlaces(...args),
}));

const mockNotify = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/notifications', () => ({
  notifyTripAreaDone: (...args: unknown[]) => mockNotify(...args),
}));

const mockShowToast = jest.fn();
jest.mock('../../src/store/toastStore', () => ({
  useToastStore: { getState: () => ({ showToast: mockShowToast }) },
}));

import { AppState } from 'react-native';
import { formatDateShort } from '../../src/utils/date';
import { COPY } from '../../src/constants/copy';
import { noteTripDates } from '../../src/services/tripDateChanges';
import {
  cancelTripAreaDownload,
  isTripAreaDownloading,
  startTripAreaDownload,
} from '../../src/services/tripAreaDownloads';

const request = {
  destination: 'Faro',
  center: { lat: 37, lng: -8 },
  radiusMeters: 5_000,
  cacheAreaId: 'ta_1',
  expiresAt: 123,
};

/** A download the test finishes by hand, after it has "started". */
function controlledDownload() {
  let started!: () => void;
  let finish!: () => void;
  let fail!: (error: Error) => void;
  mockDownload.mockImplementation((_c, _r, _id, _e, onStarted: () => void) => {
    started = onStarted;
    return new Promise((resolve, reject) => {
      finish = () => resolve({ placesWritten: 3 });
      fail = reject;
    });
  });
  return { start: () => started(), finish: () => finish(), fail: (e: Error) => fail(e) };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

function appState(value: 'active' | 'background') {
  Object.defineProperty(AppState, 'currentState', { value, configurable: true });
}

beforeEach(() => {
  jest.clearAllMocks();
  appState('active');
});

describe('startTripAreaDownload', () => {
  it('resolves when the download has started, while it is still running', async () => {
    const control = controlledDownload();
    const started = startTripAreaDownload(request);
    control.start();
    await expect(started).resolves.toBeUndefined();
    expect(isTripAreaDownloading('ta_1')).toBe(true);
    expect(mockShowToast).not.toHaveBeenCalled();
    control.finish();
    await flush();
    expect(isTripAreaDownloading('ta_1')).toBe(false);
  });

  it('rejects, and says nothing, when it could not start', async () => {
    const control = controlledDownload();
    const started = startTripAreaDownload(request);
    control.fail(new Error('unreachable'));
    await expect(started).rejects.toThrow('unreachable');
    await flush();
    expect(isTripAreaDownloading('ta_1')).toBe(false);
    expect(mockShowToast).not.toHaveBeenCalled();
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it('tells the user with a toast when it ends while the app is open', async () => {
    const control = controlledDownload();
    const started = startTripAreaDownload(request);
    control.start();
    await started;
    control.finish();
    await flush();
    expect(mockShowToast).toHaveBeenCalledWith(COPY.tripPlanner.downloadSuccessToast('Faro'), undefined, true);
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it('tells the user with a notification when it ends while the app is in the background', async () => {
    appState('background');
    const control = controlledDownload();
    const started = startTripAreaDownload(request);
    control.start();
    await started;
    control.finish();
    await flush();
    expect(mockNotify).toHaveBeenCalledWith({ cacheAreaId: 'ta_1', destination: 'Faro', ok: true, until: undefined });
    expect(mockShowToast).not.toHaveBeenCalled();
  });

  it('says until when the places stay, using the trip\'s end date and never the grace days', async () => {
    const control = controlledDownload();
    const started = startTripAreaDownload({ ...request, endDate: '2026-12-23' });
    control.start();
    await started;
    control.finish();
    await flush();
    const until = formatDateShort('2026-12-23');
    expect(mockShowToast).toHaveBeenCalledWith(COPY.tripPlanner.downloadSuccessToast('Faro', until), undefined, true);
    expect(COPY.tripPlanner.downloadSuccessToast('Faro', until)).toContain(`until ${until}`);
    expect(COPY.tripPlanner.downloadSuccessToast('Faro')).toContain('for 30 days');
    expect(COPY.tripPlanner.downloadReadyBody(until)).toContain(`until ${until}`);
    expect(COPY.tripPlanner.downloadReadyBody()).toContain('for 30 days');
  });

  it('says it could not finish when it fails after it started', async () => {
    const control = controlledDownload();
    const started = startTripAreaDownload(request);
    control.start();
    await started;
    control.fail(new Error('dropped'));
    await flush();
    expect(mockShowToast).toHaveBeenCalledWith(COPY.tripPlanner.downloadFailedBody('Faro'), undefined, true);
  });

  it('does not tell anyone about a download whose trip was cancelled, and removes what it wrote', async () => {
    const control = controlledDownload();
    const started = startTripAreaDownload(request);
    control.start();
    await started;
    cancelTripAreaDownload('ta_1');
    control.finish();
    await flush();
    expect(mockDeletePlaces).toHaveBeenCalledWith('ta_1');
    expect(mockShowToast).not.toHaveBeenCalled();
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it('removes the places at once when it is cancelled after it already ended', async () => {
    const control = controlledDownload();
    const started = startTripAreaDownload(request);
    control.start();
    await started;
    control.finish();
    await flush();
    mockDeletePlaces.mockClear();
    cancelTripAreaDownload('ta_1');
    expect(mockDeletePlaces).toHaveBeenCalledWith('ta_1');
  });
});

describe('dates changed while the area was being learned (KAN-587)', () => {
  it('says the new end date, not the one the download started with', async () => {
    const control = controlledDownload();
    const started = startTripAreaDownload({ ...request, endDate: '2026-07-20' });
    control.start();
    await started;

    noteTripDates('ta_1', { endDate: '2026-07-30', expiresAt: 456 });
    control.finish();
    await flush();

    expect(mockShowToast).toHaveBeenCalledWith(
      COPY.tripPlanner.downloadSuccessToast('Faro', formatDateShort('2026-07-30')), undefined, true,
    );
  });
});
