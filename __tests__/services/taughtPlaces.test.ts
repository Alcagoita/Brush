/**
 * taughtPlaces — KAN-509: starring or forgetting a favourite tells Today to
 * read its places again on the next focus.
 */
const mockSetDoc = jest.fn(() => Promise.resolve());
const mockDeleteDoc = jest.fn(() => Promise.resolve());
jest.mock('@react-native-firebase/firestore', () => ({
  getDocs: jest.fn(),
  setDoc: (...a: unknown[]) => (mockSetDoc as (...b: unknown[]) => Promise<void>)(...a),
  deleteDoc: (...a: unknown[]) => (mockDeleteDoc as (...b: unknown[]) => Promise<void>)(...a),
  Timestamp: { now: () => ({ toMillis: () => 0 }) },
}));
jest.mock('../../src/services/firestore/refs', () => ({
  taughtPlacesRef: jest.fn(),
  taughtPlaceRef: jest.fn((_uid: string, id: string) => ({ id })),
}));

import { addTaughtPlace, removeTaughtPlace } from '../../src/services/firestore/taughtPlaces';
import { consumePlacesDirty, __resetTasksDirtyForTests } from '../../src/services/taskMutationSignal';

beforeEach(() => __resetTasksDirtyForTests());

it('starring a favourite marks the places dirty', async () => {
  await addTaughtPlace('u', { poiType: 'cafe', name: 'Café Marés' });
  expect(consumePlacesDirty()).toBe(true);
});

it('forgetting one does too', async () => {
  await removeTaughtPlace('u', 'cafe_cafe_mares');
  expect(consumePlacesDirty()).toBe(true);
});
