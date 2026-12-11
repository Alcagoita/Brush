/**
 * useTripOffer — KAN-524: the row's life across visits. The rules are in
 * services/tripOffer; here: what is written down, what each answer stores, and
 * how the phone and Firebase agree.
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';

const mockPrompts = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt: (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, value); },
}));
const mockGetRemote = jest.fn();
const mockSetRemote = jest.fn();
jest.mock('../../src/services/firestore/preferences', () => ({
  getTripOfferMemory: (...a: unknown[]) => mockGetRemote(...a),
  setTripOfferMemory: (...a: unknown[]) => mockSetRemote(...a),
}));
let mockOnline = true;
jest.mock('@react-native-community/netinfo', () => ({ useNetInfo: () => ({ isConnected: mockOnline }) }));
const mockShowDialog = jest.fn();
jest.mock('../../src/services/dialog', () => ({ showDialog: (...a: unknown[]) => mockShowDialog(...a) }));
const mockLogTap = jest.fn();
jest.mock('../../src/services/analytics', () => ({ logTap: (...a: unknown[]) => mockLogTap(...a) }));

import { useTripOffer } from '../../src/hooks/useTripOffer';
import { COPY } from '../../src/constants/copy';
import { todayISO } from '../../src/utils/date';
import type { TripOfferMemory } from '../../src/services/tripOffer';

const HOUR = 3_600_000;
const HERE = { lat: 38.5, lng: -9.1 };
const startPlanner = jest.fn();
const input = {
  uid: 'u1', lantern: 'outside' as const, areaName: 'Vila Serena', coords: HERE, homeDistanceM: 150_000,
  trips: [], firstSession: false, dayOutToday: false, slotFree: true, startPlanner,
};
const KEY = 'tripOffer:u1';
const stored = () => mockPrompts.get(KEY) as TripOfferMemory;
/** A stay first seen this long ago, here. */
const seen = (hoursAgo: number, over: object = {}) =>
  mockPrompts.set(KEY, { note: { name: 'Vila Serena', ...HERE, firstSeenAt: Date.now() - hoursAgo * HOUR, ...over }, blocked: [] });

function dialogAction(label: string) {
  const spec = mockShowDialog.mock.calls[0][0] as { actions: { label: string; onPress?: () => void }[] };
  return spec.actions.find(a => a.label === label)!;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPrompts.clear();
  mockOnline = true;
  mockGetRemote.mockResolvedValue(null);
  mockSetRemote.mockResolvedValue(undefined);
});

describe('the stay', () => {
  it('nothing goes up to Firebase before its read has answered', async () => {
    renderHook(() => useTripOffer(input));
    expect(mockSetRemote).not.toHaveBeenCalled();
    await act(async () => { await Promise.resolve(); });
    expect(mockSetRemote).toHaveBeenCalled();
  });

  it('the first time in a new area only takes a note, on the phone and in Firebase', async () => {
    const { result } = renderHook(() => useTripOffer(input));
    await act(async () => { await Promise.resolve(); });
    expect(result.current).toBeNull();
    expect(stored().note).toMatchObject({ name: 'Vila Serena', ...HERE });
    expect(mockSetRemote).toHaveBeenCalledWith('u1', expect.objectContaining({ note: expect.objectContaining({ ...HERE }) }));
  });

  it('waits four hours', () => {
    seen(3);
    expect(renderHook(() => useTripOffer(input)).result.current).toBeNull();
  });

  it('then asks "On a trip?", and writes down that it was shown', () => {
    seen(5);
    const { result } = renderHook(() => useTripOffer(input));
    expect(result.current?.line).toBe(COPY.tripOffer.line);
    expect(stored().note?.shownAt).toEqual(expect.any(Number));
    expect(mockLogTap).toHaveBeenCalledWith('trip_offer_shown');
  });

  it('a row hidden behind another does not start its day', () => {
    seen(5);
    renderHook(() => useTripOffer({ ...input, slotFree: false }));
    expect(stored().note?.shownAt).toBeUndefined();
  });

  it('stops 24 hours after it was first shown', () => {
    seen(30, { shownAt: Date.now() - 25 * HOUR });
    expect(renderHook(() => useTripOffer(input)).result.current).toBeNull();
  });

  it.each([
    ['offline', { online: false }],
    ['without a place name', { areaName: null }],
    ['near home', { homeDistanceM: 60_000 }],
    ['inside a centre', { lantern: 'mall' as const }],
    ['on the first session', { firstSession: true }],
    ['while a day out is live or waiting for today', { dayOutToday: true }],
  ])('never %s', (label, over) => {
    seen(5);
    if ('online' in over) { mockOnline = over.online as boolean; }
    expect(renderHook(() => useTripOffer({ ...input, ...over })).result.current).toBeNull();
  });
});

describe('tapping the row', () => {
  beforeEach(() => seen(5));

  it('asks how long, under the area name, with three answers', () => {
    const { result } = renderHook(() => useTripOffer(input));
    act(() => result.current!.open());
    const spec = mockShowDialog.mock.calls[0][0];
    expect(spec.title).toBe('Vila Serena');
    expect(spec.actions.map((a: { label: string }) => a.label)).toEqual(
      [COPY.tripOffer.notNow, COPY.tripOffer.justToday, COPY.tripOffer.aFewDays],
    );
  });

  it('"A few days" opens the planner on the calendar with the place and today', () => {
    const { result } = renderHook(() => useTripOffer(input));
    act(() => result.current!.open());
    act(() => dialogAction(COPY.tripOffer.aFewDays).onPress!());
    expect(startPlanner).toHaveBeenCalledWith({
      prefillStartDate: todayISO(),
      start: { step: 'dates', destination: { name: 'Vila Serena', ...HERE } },
    });
    expect(stored().note?.answered).toBe(true);
    expect(mockLogTap).toHaveBeenCalledWith('trip_offer_answer', { answer: 'trip' });
  });

  it('"Just today" opens the planner on the area step, from today to today', () => {
    const { result } = renderHook(() => useTripOffer(input));
    act(() => result.current!.open());
    act(() => dialogAction(COPY.tripOffer.justToday).onPress!());
    expect(startPlanner).toHaveBeenCalledWith({
      prefillStartDate: todayISO(),
      start: { step: 'radius', destination: { name: 'Vila Serena', ...HERE }, endDate: todayISO() },
    });
    expect(stored().note?.answered).toBe(true);
  });

  it('"Not now" ends the stay: the row is gone, and nothing is kept for good', () => {
    const { result } = renderHook(() => useTripOffer(input));
    act(() => result.current!.open());
    act(() => dialogAction(COPY.tripOffer.notNow).onPress!());
    expect(startPlanner).not.toHaveBeenCalled();
    expect(stored().note?.answered).toBe(true);
    expect(stored().blocked).toEqual([]);
    expect(result.current).toBeNull();
  });
});

describe('the x', () => {
  beforeEach(() => seen(5));

  it('asks why not, with two answers: not now, not for this area', () => {
    const { result } = renderHook(() => useTripOffer(input));
    act(() => result.current!.dismiss());
    const spec = mockShowDialog.mock.calls[0][0];
    expect(spec.title).toBe('Vila Serena');
    expect(spec.body).toBe(COPY.tripOffer.dismissBody);
    expect(spec.actions.map((a: { label: string }) => a.label)).toEqual([COPY.tripOffer.notNow, COPY.tripOffer.notForArea]);
  });

  it('"Not now" ends only this stay', () => {
    const { result } = renderHook(() => useTripOffer(input));
    act(() => result.current!.dismiss());
    act(() => dialogAction(COPY.tripOffer.notNow).onPress!());
    expect(stored().note?.answered).toBe(true);
    expect(stored().blocked).toEqual([]);
    expect(result.current).toBeNull();
  });

  it('"Not for this area" is kept for good, on the phone and in Firebase', async () => {
    const { result } = renderHook(() => useTripOffer(input));
    await act(async () => { await Promise.resolve(); });
    act(() => result.current!.dismiss());
    act(() => dialogAction(COPY.tripOffer.notForArea).onPress!());
    expect(stored().blocked).toEqual([HERE]);
    expect(mockSetRemote).toHaveBeenLastCalledWith('u1', expect.objectContaining({ blocked: [HERE] }));
    expect(mockLogTap).toHaveBeenCalledWith('trip_offer_answer', { answer: 'notHere' });
    expect(result.current).toBeNull();
  });

  it('an answer lands on the stay the dialog was opened for, never on a newer one', () => {
    const { result, rerender } = renderHook((p: typeof input) => useTripOffer(p), { initialProps: input });
    act(() => result.current!.dismiss());
    // The user moves on: a new stay is noted before the answer is given.
    rerender({ ...input, coords: { lat: HERE.lat + 0.2, lng: HERE.lng }, areaName: 'Sintra' });
    expect(stored().note?.name).toBe('Sintra');
    act(() => dialogAction(COPY.tripOffer.notForArea).onPress!());
    expect(stored().blocked).toEqual([HERE]);
    expect(stored().note?.answered).toBeUndefined();
  });

  it('closing the question without choosing keeps the row', () => {
    const { result } = renderHook(() => useTripOffer(input));
    act(() => result.current!.dismiss());
    expect(stored().note?.answered).toBeUndefined();
    expect(result.current).not.toBeNull();
  });

  it('a later stay in the same area never asks again once it was "not for this area"', () => {
    mockPrompts.set(KEY, { note: null, blocked: [HERE] });
    const { result } = renderHook(() => useTripOffer(input));
    expect(result.current).toBeNull();
    expect(stored().note).toBeNull();
  });
});

describe('Firebase', () => {
  it('areas dismissed on another phone join this one\'s', async () => {
    seen(5);
    mockGetRemote.mockResolvedValue({ note: null, blocked: [HERE] });
    const { result } = renderHook(() => useTripOffer(input));
    await waitFor(() => expect(result.current).toBeNull());
    expect(stored().blocked).toEqual([HERE]);
    // The merge goes up whole: what this phone held and what the other kept.
    expect(mockSetRemote).toHaveBeenLastCalledWith('u1', expect.objectContaining({ blocked: [HERE] }));
  });

  it('a failed write or read never breaks the row', async () => {
    seen(5);
    mockGetRemote.mockRejectedValue(new Error('offline'));
    mockSetRemote.mockRejectedValue(new Error('offline'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { result } = renderHook(() => useTripOffer(input));
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(result.current).not.toBeNull();
    warn.mockRestore();
  });

  it('keeps each user\'s memory apart', () => {
    seen(5);
    expect(renderHook(() => useTripOffer({ ...input, uid: 'u2' })).result.current).toBeNull();
  });
});
