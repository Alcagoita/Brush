/** KAN-684 — the moment after a brush, and what the phone says about the food nearby. */
const mockBrush = jest.fn();
const mockHeld = jest.fn();
const mockTake = jest.fn();
jest.mock('../../../src/services/brushTask', () => ({ brushTask: (...a: unknown[]) => mockBrush(...a) }));
jest.mock('../../../src/services/firestore/points', () => ({ getAchievementsOnPhone: () => mockHeld() }));
jest.mock('../../../src/services/moments', () => ({ takeMoment: (...a: unknown[]) => mockTake(...a) }));
jest.mock('../../../src/services/strokeFacts', () => ({ strokesThisHour: () => 1 }));

import { act, renderHook } from '@testing-library/react-native';
import { useTaskCompletion } from '../../../src/hooks/useTodayScreen/useTaskCompletion';
import type { NearbyPlace } from '../../../src/services/maps';
import { useToastStore } from '../../../src/store/toastStore';
import type { Task } from '../../../src/types';

const sushi = { id: 't1', title: 'Dinner', poi: 'restaurant', restaurantFoodType: 'sushi' } as Task;
const at = (name: string) => ({ placeId: 'p1', name, distanceMeters: 20 }) as NearbyPlace;
const LINE = 'Sushi, about 3 km from home. Good choice.';
const toast = () => useToastStore.getState().message;

function open(place: NearbyPlace) {
  const { result } = renderHook(() => useTaskCompletion(
    'u1', jest.fn(), { current: [sushi] }, { current: 'restaurant' }, { current: place },
  ));
  return (done: boolean) => act(async () => { expect(await result.current.handleToggle('t1', done)).toBe(true); });
}

beforeEach(() => {
  jest.clearAllMocks();
  useToastStore.getState().hideToast();
  mockBrush.mockResolvedValue({ synced: Promise.resolve(), facts: { fromHomeM: 3_000 } });
  mockHeld.mockResolvedValue({});
  mockTake.mockReturnValue(LINE);
});

it('shows the moment after a brush, and undoing the brush takes it away', async () => {
  const toggle = open(at('Aron Sushi'));
  await toggle(true);
  expect(mockTake.mock.calls[0][1]).toMatchObject({ near: true, food: 'sushi', facts: { fromHomeM: 3_000 } });
  expect(toast()).toBe(LINE);
  await toggle(false);
  expect(toast()).toBeNull();
});

it('claims no sushi near a restaurant that does not serve it', async () => {
  await open(at('Portugália'))(true);
  expect(mockBrush.mock.calls[0][3].completedPlace.food).toBeUndefined();
  expect(mockTake.mock.calls[0][1].food).toBeUndefined();
});

it('a brush never fails because of its moment', async () => {
  mockHeld.mockRejectedValue(new Error('not on the phone'));
  await open(at('Aron Sushi'))(true);
  expect(toast()).toBeNull();
});
