/** KAN-656 — the no to Today's notifications row lives on an owner-only document. */
const mockGetDoc = jest.fn();
const mockSetDoc = jest.fn().mockResolvedValue(undefined);
jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: () => ({}),
  doc: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
  collection: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
  getDoc: (...a: unknown[]) => mockGetDoc(...a),
  setDoc: (...a: unknown[]) => mockSetDoc(...a),
}));

import { getHomeQuestionClosed, getNotificationRowDeclined, setHomeQuestionClosed, setNotificationRowDeclined } from '../../../src/services/firestore/preferences';

const REF = { path: 'users/u1/notificationPreferences/todayRow' };

it('reads a no, and nothing stored as no answer yet', async () => {
  mockGetDoc.mockResolvedValueOnce({ data: () => ({ declined: true }) });
  await expect(getNotificationRowDeclined('u1')).resolves.toBe(true);
  mockGetDoc.mockResolvedValueOnce({ data: () => undefined });
  await expect(getNotificationRowDeclined('u1')).resolves.toBe(false);
  expect(mockGetDoc).toHaveBeenCalledWith(REF);
});

it('writes only there', async () => {
  await setNotificationRowDeclined('u1');
  expect(mockSetDoc.mock.calls).toEqual([[REF, { declined: true }]]);
});

it('keeps the answer about home beside it, under its own name (KAN-678)', async () => {
  const homeRef = { path: 'users/u1/notificationPreferences/homeQuestion' };
  mockSetDoc.mockClear();
  await setHomeQuestionClosed('u1');
  expect(mockSetDoc.mock.calls).toEqual([[homeRef, { closed: true }]]);
  mockGetDoc.mockResolvedValueOnce({ data: () => ({ closed: true }) });
  await expect(getHomeQuestionClosed('u1')).resolves.toBe(true);
  expect(mockGetDoc).toHaveBeenLastCalledWith(homeRef);
});
