/**
 * useTripOffer — KAN-524: the row's lifecycle on the phone. The rules are in
 * services/tripOffer; here: what a tap does, what is remembered, what counts
 * as a showing.
 */
import { act, renderHook } from '@testing-library/react-native';

const mockPrompts = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt: (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, value); },
}));
const mockShowDialog = jest.fn();
jest.mock('../../src/services/dialog', () => ({ showDialog: (...a: unknown[]) => mockShowDialog(...a) }));
const mockLogTap = jest.fn();
jest.mock('../../src/services/analytics', () => ({ logTap: (...a: unknown[]) => mockLogTap(...a) }));

import { useTripOffer } from '../../src/hooks/useTripOffer';
import { COPY } from '../../src/constants/copy';
import { todayISO } from '../../src/utils/date';
import type { TripOfferMemory } from '../../src/services/tripOffer';

const HERE = { lat: 38.5, lng: -9.1 };
const startPlanner = jest.fn();
const input = {
  uid: 'u1', lantern: 'outside' as const, areaName: 'Vila Serena', coords: HERE, homeDistanceM: 150_000,
  trips: [], firstSession: false, areaNotice: false, slotFree: true, startPlanner,
};
const KEY = 'tripOffer:u1';
const stored = () => mockPrompts.get(KEY) as TripOfferMemory;

/** The dialog's buttons by label. */
function dialogAction(label: string) {
  const spec = mockShowDialog.mock.calls[0][0] as { actions: { label: string; onPress?: () => void }[] };
  return spec.actions.find(a => a.label === label)!;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPrompts.clear();
});

it('offers the known wording far from home, and the unknown one while the area is still being learned', () => {
  expect(renderHook(() => useTripOffer(input)).result.current?.line).toBe(COPY.tripOffer.knownLine);
  expect(renderHook(() => useTripOffer({ ...input, areaNotice: true })).result.current?.line).toBe(COPY.tripOffer.unknownLine);
});

it('offers nothing near home, inside a centre, or on the first session', () => {
  expect(renderHook(() => useTripOffer({ ...input, homeDistanceM: 60_000 })).result.current).toBeNull();
  expect(renderHook(() => useTripOffer({ ...input, lantern: 'mall' })).result.current).toBeNull();
  expect(renderHook(() => useTripOffer({ ...input, firstSession: true })).result.current).toBeNull();
});

it('counts a showing only when the row really holds the slot', () => {
  renderHook(() => useTripOffer({ ...input, slotFree: false }));
  expect(mockPrompts.has(KEY)).toBe(false);
  expect(mockLogTap).not.toHaveBeenCalledWith('trip_offer_shown', expect.anything());

  renderHook(() => useTripOffer(input));
  expect(stored().showing?.days).toEqual([todayISO()]);
  expect(mockLogTap).toHaveBeenCalledWith('trip_offer_shown', { known: true });
});

it('the dialog is titled with the area and has the three answers', () => {
  const { result } = renderHook(() => useTripOffer(input));
  act(() => result.current!.open());
  const spec = mockShowDialog.mock.calls[0][0];
  expect(spec.title).toBe('Vila Serena');
  expect(spec.actions.map((a: { label: string }) => a.label)).toEqual(
    [COPY.tripOffer.notNow, COPY.tripOffer.justToday, COPY.tripOffer.aFewDays],
  );
});

it('"A few days" opens the planner on the calendar with this place and today', () => {
  const { result } = renderHook(() => useTripOffer(input));
  act(() => result.current!.open());
  act(() => dialogAction(COPY.tripOffer.aFewDays).onPress!());
  expect(startPlanner).toHaveBeenCalledWith({
    prefillStartDate: todayISO(),
    start: { step: 'dates', destination: { name: 'Vila Serena', ...HERE } },
  });
  expect(stored().answers[0]).toMatchObject({ ...HERE, answer: 'trip' });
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
  expect(stored().answers[0]).toMatchObject({ answer: 'today' });
});

it('"Not now" only remembers, and the row is gone', () => {
  const { result } = renderHook(() => useTripOffer(input));
  act(() => result.current!.open());
  act(() => dialogAction(COPY.tripOffer.notNow).onPress!());
  expect(startPlanner).not.toHaveBeenCalled();
  expect(stored().answers[0]).toMatchObject({ answer: 'notNow' });
  expect(result.current).toBeNull();
});

it('a place without a name is called "Here"', () => {
  const { result } = renderHook(() => useTripOffer({ ...input, areaName: null }));
  act(() => result.current!.open());
  act(() => dialogAction(COPY.tripOffer.aFewDays).onPress!());
  expect(startPlanner.mock.calls[0][0].start.destination.name).toBe(COPY.tripOffer.here);
});

it('an answer from a recent visit keeps the row away next time', () => {
  mockPrompts.set(KEY, { answers: [{ ...HERE, answeredAt: Date.now() - 86_400_000, answer: 'notNow' }], showing: null });
  expect(renderHook(() => useTripOffer(input)).result.current).toBeNull();
});

it('three days shown without a tap: the fourth is "not now"', () => {
  const day = (n: number) => `2026-11-0${n}`;
  mockPrompts.set(KEY, { answers: [], showing: { ...HERE, days: [day(1), day(2), day(3)] } });
  const { result } = renderHook(() => useTripOffer(input));
  expect(result.current).toBeNull();
  expect(stored().answers[0]).toMatchObject({ ...HERE, answer: 'notNow' });
  expect(stored().showing).toBeNull();
});

it('keeps each user\'s memory apart', () => {
  mockPrompts.set(KEY, { answers: [{ ...HERE, answeredAt: Date.now(), answer: 'trip' }], showing: null });
  expect(renderHook(() => useTripOffer({ ...input, uid: 'u2' })).result.current?.kind).toBe('known');
});
