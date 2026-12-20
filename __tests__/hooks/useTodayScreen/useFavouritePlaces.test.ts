/**
 * useFavouritePlaces — KAN-304 / KAN-627: Today's read of the picked favourites.
 */
import { act, renderHook } from '@testing-library/react-native';

const mockGetTaughtPlaces = jest.fn();
jest.mock('../../../src/services/firestore', () => ({
  getTaughtPlaces: (...args: unknown[]) => mockGetTaughtPlaces(...args),
}));

import { useFavouritePlaces } from '../../../src/hooks/useTodayScreen/useFavouritePlaces';
import { __resetTasksDirtyForTests, consumePlacesDirty } from '../../../src/services/taskMutationSignal';

const MARES = { id: 'a', poiType: 'cafe', name: 'Café Marés' };
const SOL = { id: 'b', poiType: 'cafe', name: 'Pastelaria Sol' };

beforeEach(() => {
  jest.clearAllMocks();
  __resetTasksDirtyForTests();
  mockGetTaughtPlaces.mockResolvedValue([MARES]);
});

describe('useFavouritePlaces', () => {
  it('reads nothing without a user', async () => {
    const { result } = renderHook(() => useFavouritePlaces(undefined));
    await act(async () => {});
    expect(result.current).toMatchObject({ favourites: [], loaded: false });
    expect(mockGetTaughtPlaces).not.toHaveBeenCalled();
  });

  it('reads on mount and again on refresh', async () => {
    const { result } = renderHook(() => useFavouritePlaces('u'));
    await act(async () => {});
    expect(result.current).toMatchObject({ favourites: [MARES], loaded: true });

    mockGetTaughtPlaces.mockResolvedValue([SOL]);
    await act(async () => { await result.current.refresh(); });
    expect(result.current.favourites).toEqual([SOL]);
  });

  it('keeps what it had when a read fails, and asks to be read again', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(() => useFavouritePlaces('u'));
    await act(async () => {});
    expect(consumePlacesDirty()).toBe(false);
    mockGetTaughtPlaces.mockRejectedValueOnce(new Error('offline'));
    await act(async () => { await result.current.refresh(); });
    expect(result.current.favourites).toEqual([MARES]);
    expect(consumePlacesDirty()).toBe(true);
    warn.mockRestore();
  });

  it('never lets a slow read from the previous account land', async () => {
    let answerFirst: (value: unknown) => void = () => {};
    mockGetTaughtPlaces.mockImplementationOnce(() => new Promise(resolve => { answerFirst = resolve; }));
    const { result, rerender } = renderHook((uid: string) => useFavouritePlaces(uid), { initialProps: 'u1' });
    mockGetTaughtPlaces.mockResolvedValue([SOL]);
    rerender('u2');
    await act(async () => {});
    await act(async () => { answerFirst([MARES]); });
    expect(result.current.favourites).toEqual([SOL]);
  });
});
