/**
 * KAN-584 — online-only actions check the connection first and never wait without a limit.
 */
import NetInfo from '@react-native-community/netinfo';
import {
  connectionMessage, isOffline, NeedsConnectionError, ONLINE_ACTION_LIMIT_MS, onlineOnly,
} from '../../src/services/connection';
import { COPY } from '../../src/constants/copy';

const fetchMock = NetInfo.fetch as jest.Mock;
const online  = { isConnected: true,  isInternetReachable: true };
const offline = { isConnected: false, isInternetReachable: false };

beforeEach(() => fetchMock.mockResolvedValue(online));
afterEach(() => jest.useRealTimers());

describe('isOffline', () => {
  it.each([
    [offline, true],
    [{ isConnected: true, isInternetReachable: false }, true],
    [online, false],
    [{ isConnected: true, isInternetReachable: null }, false],
  ])('%j → %s', async (state, expected) => {
    fetchMock.mockResolvedValue(state);
    expect(await isOffline()).toBe(expected);
  });

  it('a failed check counts as online', async () => {
    fetchMock.mockRejectedValue(new Error('native'));
    expect(await isOffline()).toBe(false);
  });
});

describe('onlineOnly', () => {
  it('offline: never runs the work', async () => {
    fetchMock.mockResolvedValue(offline);
    const work = jest.fn();
    await expect(onlineOnly(work)).rejects.toEqual(new NeedsConnectionError(false));
    expect(work).not.toHaveBeenCalled();
  });

  it('online: returns what the work returns', async () => {
    await expect(onlineOnly(async () => 7)).resolves.toBe(7);
  });

  it('online: passes other errors through', async () => {
    await expect(onlineOnly(async () => { throw new Error('rules'); })).rejects.toThrow('rules');
  });

  it('stops waiting after the limit', async () => {
    jest.useFakeTimers();
    const result = onlineOnly(() => new Promise(() => {}));
    const caught = result.catch((err: NeedsConnectionError) => err);
    await Promise.resolve(); await Promise.resolve();
    jest.advanceTimersByTime(ONLINE_ACTION_LIMIT_MS);
    const err = (await caught) as NeedsConnectionError;
    expect(err).toBeInstanceOf(NeedsConnectionError);
    expect(err.weak).toBe(true);
  });
});

describe('connectionMessage', () => {
  it('names each case, and nothing for other errors', () => {
    expect(connectionMessage(new NeedsConnectionError(false))).toBe(COPY.connection.needed);
    expect(connectionMessage(new NeedsConnectionError(true))).toBe(COPY.connection.weak);
    expect(connectionMessage(new Error('x'))).toBeNull();
  });
});
