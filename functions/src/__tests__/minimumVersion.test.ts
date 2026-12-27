/** KAN-682: an action that needs a newer app refuses an older one before any work, and only there. */
const mockLimit = jest.fn();
jest.mock('../rateLimit', () => ({ enforceUserRateLimit: (...args: unknown[]) => mockLimit(...args) }));
jest.mock('../../../src/constants/minimumVersions.json', () => ({ places: {}, friends: { challenge: '0.27.0' } }));
jest.mock('firebase-admin', () => ({ firestore: () => ({}) }));

import { friends } from '../friends';

const ask = (data: object) => friends.run({ auth: { uid: 'ana' }, data } as never);

beforeEach(() => {
  jest.clearAllMocks();
  // The first thing an accepted action does.
  mockLimit.mockRejectedValue(new Error('let in'));
});

it.each([['0.26.0'], [undefined]])('refuses %s, and does nothing', async appVersion => {
  await expect(ask({ action: 'challenge', appVersion })).rejects.toMatchObject({
    code: 'failed-precondition', details: { updateNeeded: true },
  });
  expect(mockLimit).not.toHaveBeenCalled();
});

it.each([
  ['challenge', '0.27.0'],
  ['challenge', '0.28.1'],
  ['search', '0.26.0'],
  ['search', undefined],
])('lets in %s from %s', async (action, appVersion) => {
  await expect(ask({ action, appVersion })).rejects.toThrow('let in');
});
