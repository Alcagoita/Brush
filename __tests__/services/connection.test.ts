/**
 * KAN-584 — online-only actions check the connection first and never wait without a limit.
 */
import NetInfo from '@react-native-community/netinfo';
import {
  awaitWithNotice, connectionMessage, isOffline, NeedsConnectionError, ONLINE_ACTION_LIMIT_MS, onlineOnly,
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
    await expect(onlineOnly(work, jest.fn())).rejects.toBeInstanceOf(NeedsConnectionError);
    expect(work).not.toHaveBeenCalled();
  });

  it('online: returns what the work returns, with no notice', async () => {
    const onWait = jest.fn();
    await expect(onlineOnly(async () => 7, onWait)).resolves.toBe(7);
    expect(onWait).not.toHaveBeenCalled();
  });

  it('online: passes other errors through', async () => {
    await expect(onlineOnly(async () => { throw new Error('rules'); }, jest.fn())).rejects.toThrow('rules');
  });
});

describe('awaitWithNotice', () => {
  it('says it is still waiting after the limit, and keeps waiting for the real answer', async () => {
    jest.useFakeTimers();
    let answer: (v: string) => void = () => {};
    const onWait = jest.fn();
    const result = awaitWithNotice(new Promise<string>(r => { answer = r; }), onWait);
    jest.advanceTimersByTime(ONLINE_ACTION_LIMIT_MS - 1);
    expect(onWait).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(onWait).toHaveBeenCalledWith(COPY.connection.weak);

    answer('late');
    await expect(result).resolves.toBe('late');
  });

  it('a late refusal still reaches the caller', async () => {
    jest.useFakeTimers();
    let refuse: (e: Error) => void = () => {};
    const result = awaitWithNotice(new Promise((_, r) => { refuse = r; }), jest.fn());
    jest.advanceTimersByTime(ONLINE_ACTION_LIMIT_MS);
    refuse(new Error('taken'));
    await expect(result).rejects.toThrow('taken');
  });
});

describe('connectionMessage', () => {
  it('names the offline case, and nothing for other errors', () => {
    expect(connectionMessage(new NeedsConnectionError())).toBe(COPY.connection.needed);
    expect(connectionMessage(new Error('x'))).toBeNull();
  });

  it('asks for the update a refused call needs, never for a connection (KAN-682)', () => {
    expect(connectionMessage({ status: 426 })).toBe(COPY.appUpdate.refused);
    expect(connectionMessage({ code: 'functions/failed-precondition', details: { updateNeeded: true } })).toBe(COPY.appUpdate.refused);
    expect(connectionMessage({ code: 'functions/failed-precondition', details: { notFriend: 'u1' } })).toBeNull();
  });
});
