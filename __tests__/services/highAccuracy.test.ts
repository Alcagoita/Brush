/**
 * KAN-521 — the high-accuracy window: a time it ends, opened only by the user,
 * ending by itself, with a sticky notification while it is open.
 */
import fs from 'fs';
import path from 'path';

const mockSetTrackingAccuracy = jest.fn();
jest.mock('../../src/services/geolocation', () => ({
  setTrackingAccuracy: (...args: unknown[]) => mockSetTrackingAccuracy(...args),
}));
const mockSave = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/firestore', () => ({
  setHighAccuracyUntilPref: (...args: unknown[]) => mockSave(...args),
}));
const mockDisplay = jest.fn().mockResolvedValue(undefined);
const mockCancel = jest.fn().mockResolvedValue(undefined);
const mockDisplayed = jest.fn().mockResolvedValue([]);
const mockCreateChannel = jest.fn().mockResolvedValue(undefined);
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    createChannel: (...args: unknown[]) => mockCreateChannel(...args),
    displayNotification: (...args: unknown[]) => mockDisplay(...args),
    cancelNotification: (...args: unknown[]) => mockCancel(...args),
    getDisplayedNotifications: () => mockDisplayed(),
  },
  AndroidImportance: { LOW: 2 },
}));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

import {
  HIGH_ACCURACY_WINDOW_MIN,
  __resetHighAccuracyForTests,
  checkHighAccuracyOnForeground,
  closeHighAccuracyWindow,
  getHighAccuracyUntil,
  handleHighAccuracyAction,
  highAccuracyState,
  openHighAccuracyWindow,
  resetHighAccuracyWindow,
  restoreHighAccuracyWindow,
} from '../../src/services/highAccuracy';
import { HIGH_ACCURACY_ACTION_OFF, NOTIF_ID_HIGH_ACCURACY } from '../../src/services/highAccuracyNotification';
import { COPY, setCopyLanguage } from '../../src/constants/copy';

const HOUR = HIGH_ACCURACY_WINDOW_MIN * 60_000;
const NOW = new Date(2026, 11, 1, 15, 0).getTime();
const flush = async () => { for (let i = 0; i < 5; i++) { await Promise.resolve(); } };

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  jest.clearAllMocks();
  mockSave.mockResolvedValue(undefined);
  mockDisplayed.mockResolvedValue([]);
  __resetHighAccuracyForTests();
});
afterEach(() => { jest.useRealTimers(); });

const expectEnded = () => {
  expect(getHighAccuracyUntil()).toBeNull();
  expect(mockSetTrackingAccuracy).toHaveBeenLastCalledWith('coarse');
  expect(mockCancel).toHaveBeenCalledWith(NOTIF_ID_HIGH_ACCURACY);
};

describe('highAccuracyState', () => {
  it('is on before the end, with the time left', () => {
    expect(highAccuracyState(NOW + 1_000, NOW)).toEqual({ on: true, remainingMs: 1_000 });
  });

  it.each([
    ['at the end', NOW], ['after the end', NOW - 1], ['with no end', undefined],
    ['cleared', null], ['the legacy boolean', true],
  ])('is off %s', (_label, until) => {
    expect(highAccuracyState(until, NOW)).toEqual({ on: false, remainingMs: 0 });
  });

  it('never runs longer than one window, whatever the clock says', () => {
    expect(highAccuracyState(NOW + 10 * HOUR, NOW).remainingMs).toBe(HOUR);
  });
});

describe('opening', () => {
  it('goes fine, stores the end time and posts the sticky notification', async () => {
    openHighAccuracyWindow('u1');
    await flush();

    expect(mockSetTrackingAccuracy).toHaveBeenLastCalledWith('fine');
    expect(mockSave).toHaveBeenCalledWith('u1', NOW + HOUR);
    expect(mockCreateChannel).toHaveBeenCalledWith(expect.objectContaining({ importance: 2, vibration: false }));
    expect(mockDisplay).toHaveBeenCalledWith(expect.objectContaining({
      id: NOTIF_ID_HIGH_ACCURACY,
      title: "I'm looking more closely",
      data: { screen: 'Profile', uid: 'u1' },
      android: expect.objectContaining({
        ongoing: true, autoCancel: false, onlyAlertOnce: true, showTimestamp: false, timeoutAfter: HOUR,
        actions: [{ title: 'Turn it off', pressAction: { id: HIGH_ACCURACY_ACTION_OFF } }],
      }),
    }));
  });

  it('restarts the hour when opened again, updating the same notification', async () => {
    openHighAccuracyWindow('u1');
    jest.advanceTimersByTime(30 * 60_000);
    openHighAccuracyWindow('u1');
    await flush();

    expect(getHighAccuracyUntil()).toBe(NOW + 30 * 60_000 + HOUR);
    expect(mockDisplay.mock.calls.map(([n]) => n.id)).toEqual([NOTIF_ID_HIGH_ACCURACY, NOTIF_ID_HIGH_ACCURACY]);
    // The first hour's timer is gone.
    jest.advanceTimersByTime(30 * 60_000);
    expect(getHighAccuracyUntil()).not.toBeNull();
  });

  it('still works when the phone refuses the notification', async () => {
    jest.spyOn(console, 'warn').mockImplementationOnce(() => {});
    mockDisplay.mockRejectedValueOnce(new Error('permission denied'));
    openHighAccuracyWindow('u1');
    await flush();
    expect(getHighAccuracyUntil()).toBe(NOW + HOUR);
  });
});

describe('every way of ending', () => {
  beforeEach(() => { openHighAccuracyWindow('u1'); mockCancel.mockClear(); mockSave.mockClear(); });

  it('the switch', () => {
    closeHighAccuracyWindow('u1');
    expectEnded();
    expect(mockSave).toHaveBeenCalledWith('u1', null);
  });

  it('the timer, while the app is alive', () => {
    jest.advanceTimersByTime(HOUR - 1);
    expect(getHighAccuracyUntil()).not.toBeNull();
    jest.advanceTimersByTime(1);
    expectEnded();
    expect(mockSave).toHaveBeenCalledWith('u1', null);
  });

  it.each([
    ['in the foreground', 'u1'],
    ['in the background, before sign-in is restored', undefined],
  ])('the notification button %s', async (_label, signedIn) => {
    await expect(handleHighAccuracyAction(HIGH_ACCURACY_ACTION_OFF, 'u1', signedIn)).resolves.toBe(true);
    expectEnded();
    expect(mockSave).toHaveBeenCalledWith('u1', null);
  });

  it('writes nothing when the button belongs to another account', async () => {
    await handleHighAccuracyAction(HIGH_ACCURACY_ACTION_OFF, 'u1', 'u2');
    expectEnded();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('ignores other notification actions', async () => {
    await expect(handleHighAccuracyAction('something-else', 'u1', 'u1')).resolves.toBe(false);
    expect(getHighAccuracyUntil()).not.toBeNull();
  });

  it('return to the app after it slept past the end', async () => {
    jest.setSystemTime(NOW + HOUR + 1);
    await checkHighAccuracyOnForeground();
    expectEnded();
  });

  it('sign-out, without writing to the account', () => {
    resetHighAccuracyWindow();
    expectEnded();
    expect(mockSave).not.toHaveBeenCalled();
  });
});

describe('start-up', () => {
  it('restores an open window and its notification', async () => {
    restoreHighAccuracyWindow('u1', NOW + 60_000);
    await flush();
    expect(mockSetTrackingAccuracy).toHaveBeenLastCalledWith('fine');
    expect(mockDisplay).toHaveBeenCalled();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('never goes fine from an ended window, and clears it', () => {
    restoreHighAccuracyWindow('u1', NOW - 1);
    expect(mockSetTrackingAccuracy).not.toHaveBeenCalledWith('fine');
    expectEnded();
    expect(mockSave).toHaveBeenCalledWith('u1', null);
  });
});

describe('a swiped-away notification', () => {
  it('is put back on return to the app', async () => {
    openHighAccuracyWindow('u1');
    await flush();
    mockDisplay.mockClear();
    await checkHighAccuracyOnForeground();
    expect(mockDisplay).toHaveBeenCalledTimes(1);
  });

  it('is left alone when it is still there', async () => {
    openHighAccuracyWindow('u1');
    await flush();
    mockDisplay.mockClear();
    mockDisplayed.mockResolvedValue([{ notification: { id: NOTIF_ID_HIGH_ACCURACY } }]);
    await checkHighAccuracyOnForeground();
    expect(mockDisplay).not.toHaveBeenCalled();
  });
});

// The owner's rule: the app never opens the window by itself.
describe('who can open it', () => {
  it('is only the Profile switch', () => {
    const callers: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { walk(full); } else if (/\.tsx?$/.test(entry.name)
          && /openHighAccuracyWindow\(/.test(fs.readFileSync(full, 'utf8'))) {
          callers.push(path.relative(path.join(__dirname, '../..'), full));
        }
      }
    };
    walk(path.join(__dirname, '../../src'));
    expect(callers.sort()).toEqual(['src/hooks/useHighAccuracyToggle.ts', 'src/services/highAccuracy.ts']);
  });
});

describe('the words', () => {
  afterEach(() => { setCopyLanguage('en'); });

  it.each(['en', 'pt-PT'] as const)('are all there in %s, with the length from the constant', language => {
    setCopyLanguage(language);
    for (const value of Object.values(COPY.highAccuracy)) {
      const text = typeof value === 'function' ? (value as (x: never) => string)('16:40' as never) : value;
      expect(text.length).toBeGreaterThan(0);
      expect(text.toLowerCase()).not.toMatch(/\bmode\b|\bgps\b/);
    }
    expect(COPY.highAccuracy.rowSublabelOff(HIGH_ACCURACY_WINDOW_MIN)).toMatch(/an hour|uma hora/);
    expect(COPY.highAccuracy.rowSublabelOff(45)).toContain('45');
  });
});
