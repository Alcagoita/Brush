/**
 * KAN-637 — with Nearby nudges on, Android watches through a location service,
 * so it keeps looking when Brush leaves the screen. One source at a time.
 */

const mockPlatform = { OS: 'android' };
jest.mock('react-native', () => ({ Platform: mockPlatform, Linking: { openSettings: jest.fn() } }));

const mockRemove = jest.fn();
const mockWatch = jest.fn();
const mockStartService = jest.fn();
const mockStopService = jest.fn();
const mockHasStarted = jest.fn();

jest.mock('expo-location', () => ({
  Accuracy: { Low: 2, Balanced: 3, High: 4 },
  watchPositionAsync: (...args: unknown[]) => mockWatch(...args),
  startLocationUpdatesAsync: (...args: unknown[]) => mockStartService(...args),
  stopLocationUpdatesAsync: (...args: unknown[]) => mockStopService(...args),
  hasStartedLocationUpdatesAsync: (...args: unknown[]) => mockHasStarted(...args),
}));

type Geolocation = typeof import('../../src/services/geolocation');

const flush = () => new Promise(resolve => setImmediate(resolve));
const fix = { coords: { latitude: 38.7, longitude: -9.1, accuracy: 20 }, timestamp: 1 };

let geo: Geolocation;

beforeEach(() => {
  jest.clearAllMocks();
  mockPlatform.OS = 'android';
  mockWatch.mockResolvedValue({ remove: mockRemove });
  mockStartService.mockResolvedValue(undefined);
  mockStopService.mockResolvedValue(undefined);
  mockHasStarted.mockResolvedValue(true);
  jest.isolateModules(() => { geo = require('../../src/services/geolocation'); });
});

describe('which source runs', () => {
  it('only watches while on screen when nudges are off', async () => {
    geo.startTracking(jest.fn());
    await flush();
    expect(mockWatch).toHaveBeenCalledTimes(1);
    expect(mockStartService).not.toHaveBeenCalled();

    geo.pauseTrackingOffScreen();
    expect(mockRemove).toHaveBeenCalled();
  });

  it('uses the location service, not the watcher, when nudges are on', async () => {
    geo.setTrackingKeptInBackground(true);
    geo.startTracking(jest.fn());
    await flush();

    expect(mockWatch).not.toHaveBeenCalled();
    expect(mockStartService).toHaveBeenCalledWith('brush-watch', expect.objectContaining({
      accuracy: 3,
      foregroundService: {
        notificationTitle: "I'm keeping an eye out",
        notificationBody: '',
        killServiceOnDestroy: true,
      },
    }));
    expect(geo.isWatchingInBackground()).toBe(true);
  });

  it('never starts on iOS', async () => {
    mockPlatform.OS = 'ios';
    geo.setTrackingKeptInBackground(true);
    geo.startTracking(jest.fn());
    await flush();

    expect(mockStartService).not.toHaveBeenCalled();
    expect(mockWatch).toHaveBeenCalled();
  });

  it('keeps running off screen, and is not restarted on the way back', async () => {
    geo.setTrackingKeptInBackground(true);
    geo.startTracking(jest.fn());
    await flush();
    geo.pauseTrackingOffScreen();
    geo.startTracking(jest.fn());
    await flush();

    expect(mockStopService).not.toHaveBeenCalled();
    expect(mockStartService).toHaveBeenCalledTimes(1);
  });

  it('stops when there is nothing to watch for', async () => {
    geo.setTrackingKeptInBackground(true);
    geo.startTracking(jest.fn());
    await flush();
    geo.stopTracking();
    await flush();

    expect(mockStopService).toHaveBeenCalledWith('brush-watch');
    expect(geo.isWatchingInBackground()).toBe(false);
  });

  it('stops a service an earlier run of the app left on', async () => {
    geo.stopTracking();
    await flush();

    expect(mockStopService).toHaveBeenCalledWith('brush-watch');
  });

  it('hands back to the watcher when nudges are turned off', async () => {
    geo.setTrackingKeptInBackground(true);
    geo.startTracking(jest.fn());
    await flush();
    geo.setTrackingKeptInBackground(false);
    await flush();

    expect(mockStopService).toHaveBeenCalledWith('brush-watch');
    expect(mockWatch).toHaveBeenCalledTimes(1);
  });

  it('still looks on screen when Android refuses the service', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockStartService.mockRejectedValue(new Error('not allowed'));
    geo.setTrackingKeptInBackground(true);
    geo.startTracking(jest.fn());
    await flush();

    expect(mockWatch).toHaveBeenCalled();
    expect(geo.isWatchingInBackground()).toBe(false);
  });
});

describe('high accuracy and the service', () => {
  it('says when the window ends, then drops the words when it closes', async () => {
    geo.setTrackingKeptInBackground(true);
    geo.startTracking(jest.fn());
    await flush();
    geo.setTrackingAccuracy('fine', new Date(2026, 11, 23, 18, 0).getTime());
    await flush();

    expect(mockStartService).toHaveBeenLastCalledWith('brush-watch', expect.objectContaining({
      accuracy: 4,
      foregroundService: expect.objectContaining({
        notificationBody: expect.stringMatching(/^Looking more closely until .*(18|6)/),
      }),
    }));

    geo.setTrackingAccuracy('coarse');
    await flush();
    expect(mockStartService).toHaveBeenLastCalledWith('brush-watch', expect.objectContaining({
      accuracy: 3,
      foregroundService: expect.objectContaining({ notificationBody: '' }),
    }));
  });
});

describe('fixes from the service', () => {
  it('are handed to the search, which is waited for', async () => {
    let finish: () => void = () => {};
    const onLocation = jest.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    geo.setTrackingKeptInBackground(true);
    geo.startTracking(onLocation);
    await flush();

    let done = false;
    const delivery = geo.deliverBackgroundFix([fix] as never).then(() => { done = true; });
    await flush();
    expect(onLocation).toHaveBeenCalledWith({ lat: 38.7, lng: -9.1, accuracy: 20, timestamp: 1 });
    expect(done).toBe(false);
    finish();
    await delivery;
    expect(done).toBe(true);
  });

  it('stop a service left over when the app was closed', async () => {
    await geo.deliverBackgroundFix([fix] as never);
    await flush();

    expect(mockStopService).toHaveBeenCalledWith('brush-watch');
  });
});
