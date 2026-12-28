/** KAN-684 — what a brush on Today tells its moment, and the food it claims nearby. */
const mockBrush = jest.fn();
const mockShow = jest.fn();
jest.mock('../../../src/services/brushTask', () => ({ brushTask: (...a: unknown[]) => mockBrush(...a) }));
jest.mock('../../../src/services/moments', () => ({ showMoment: (...a: unknown[]) => mockShow(...a) }));
jest.mock('../../../src/services/strokeFacts', () => ({ strokesThisHour: () => 1 }));

import { act, renderHook } from '@testing-library/react-native';
import { useTaskCompletion } from '../../../src/hooks/useTodayScreen/useTaskCompletion';
import type { NearbyPlace } from '../../../src/services/maps';
import type { Task } from '../../../src/types';

const sushi = { id: 't1', title: 'Dinner', poi: 'restaurant', restaurantFoodType: 'sushi' } as Task;
const at = (name: string) => ({ placeId: 'p1', name, distanceMeters: 20 }) as NearbyPlace;

function open(place: NearbyPlace) {
  const { result } = renderHook(() => useTaskCompletion(
    'u1', jest.fn(), { current: [sushi] }, { current: 'restaurant' }, { current: place },
  ));
  return (done: boolean) => act(async () => { expect(await result.current.handleToggle('t1', done)).toBe(true); });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockBrush.mockResolvedValue({ synced: Promise.resolve(), facts: { fromHomeM: 3_000 } });
  mockShow.mockResolvedValue(undefined);
});

it('hands a brush to its moment, never an undo', async () => {
  const toggle = open(at('Aron Sushi'));
  await toggle(true);
  expect(mockShow).toHaveBeenCalledWith('u1', { task: sushi, facts: { fromHomeM: 3_000 }, near: true, food: 'sushi', strokesThisHour: 1 });
  await toggle(false);
  expect(mockShow).toHaveBeenCalledTimes(1);
});

it('claims no sushi near a restaurant that does not serve it', async () => {
  await open(at('Portugália'))(true);
  expect(mockBrush.mock.calls[0][3].completedPlace.food).toBeUndefined();
  expect(mockShow.mock.calls[0][1].food).toBeUndefined();
});

it('a brush never fails because of its moment', async () => {
  mockShow.mockRejectedValue(new Error('not on the phone'));
  await open(at('Aron Sushi'))(true);
});
