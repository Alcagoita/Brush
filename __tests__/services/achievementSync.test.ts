/**
 * KAN-649: the phone shows what the server says was earned and this phone
 * hasn't shown yet.
 */
const mockRows = new Map<string, string>();
jest.mock('expo-sqlite', () => ({
  openDatabaseSync: () => ({
    execSync: () => {},
    getFirstSync: (_sql: string, [uid]: string[]) => (mockRows.has(uid) ? { json: mockRows.get(uid) } : null),
    runSync: (_sql: string, [uid, json]: string[]) => { mockRows.set(uid, json); },
  }),
}));

const mockDisplay = jest.fn();
const mockCreateChannel = jest.fn();
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    createChannel: () => mockCreateChannel(),
    displayNotification: (...a: unknown[]) => mockDisplay(...a),
    getNotificationSettings: () => Promise.resolve({ authorizationStatus: mockPermission }),
  },
  AndroidStyle: { BIGTEXT: 1 },
  AndroidImportance: { HIGH: 4 },
  AuthorizationStatus: { DENIED: 0, AUTHORIZED: 1 },
}));

let mockPermission = 1;
let mockSignedIn: string | null = 'u1';
jest.mock('../../src/services/firebase', () => ({
  authService: { get currentUser() { return mockSignedIn ? { uid: mockSignedIn } : null; } },
}));

const mockHeld = jest.fn();
jest.mock('../../src/services/firestore/points', () => ({
  getAchievementsFromServer: (...a: unknown[]) => mockHeld(...a),
}));

jest.mock('../../src/components/AchievementTile', () => ({
  buildAchievementCatalogue: () => [
    { type: 'first_task', label: 'Off your mind', line: 'You added your first task.' },
    { type: 'first_brush', label: 'First brush', line: 'You brushed away your first task.' },
  ],
}));

import { syncAchievements } from '../../src/services/achievementSync';

const earned = (...types: string[]) => Object.fromEntries(types.map(t => [t, { earnCount: 1 }]));
const shownTitles = () => mockDisplay.mock.calls.map(([n]) => (n as { body: string }).body);

beforeEach(() => {
  jest.clearAllMocks();
  mockRows.clear();
  mockPermission = 1;
  mockSignedIn = 'u1';
  mockDisplay.mockResolvedValue(undefined);
});

it('records silently what a phone finds the first time', async () => {
  mockHeld.mockResolvedValue(earned('first_task'));

  await syncAchievements('u1');

  expect(mockDisplay).not.toHaveBeenCalled();
});

it('shows one the server has and this phone has not, once', async () => {
  mockHeld.mockResolvedValue(earned('first_task'));
  await syncAchievements('u1');
  mockHeld.mockResolvedValue(earned('first_task', 'first_brush'));

  await syncAchievements('u1');
  await syncAchievements('u1');

  expect(shownTitles()).toEqual(['First brush. You brushed away your first task.']);
  expect(mockDisplay).toHaveBeenCalledWith(expect.objectContaining({
    data: { screen: 'Achievements', achievementId: 'first_brush' },
  }));
});

it('shows it once when two callers compare at the same moment', async () => {
  mockHeld.mockResolvedValue({});
  await syncAchievements('u1');
  mockHeld.mockResolvedValue(earned('first_brush'));

  await Promise.all([syncAchievements('u1'), syncAchievements('u1')]);

  expect(mockDisplay).toHaveBeenCalledTimes(1);
});

it('says nothing about one with no tile', async () => {
  mockHeld.mockResolvedValue({});
  await syncAchievements('u1');
  mockHeld.mockResolvedValue(earned('early_bird'));

  await syncAchievements('u1');

  expect(mockDisplay).not.toHaveBeenCalled();
});

it('tries again after a read with no connection, and after a failed show', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockHeld.mockResolvedValue({});
  await syncAchievements('u1');

  mockHeld.mockRejectedValueOnce(new Error('offline'));
  await syncAchievements('u1');
  mockHeld.mockResolvedValue(earned('first_brush'));
  mockDisplay.mockRejectedValueOnce(new Error('no channel'));
  await syncAchievements('u1');
  await syncAchievements('u1');

  expect(mockDisplay).toHaveBeenCalledTimes(2);
});

it('keeps each account apart', async () => {
  mockHeld.mockResolvedValue({});
  await syncAchievements('u1');
  mockHeld.mockResolvedValue(earned('first_brush'));
  mockSignedIn = 'u2';

  await syncAchievements('u2');

  expect(mockDisplay).not.toHaveBeenCalled();
});

it('says nothing when the account changed while the server was answering', async () => {
  mockHeld.mockResolvedValue({});
  await syncAchievements('u1');
  mockHeld.mockImplementationOnce(async () => { mockSignedIn = 'u2'; return earned('first_brush'); });

  await syncAchievements('u1');
  expect(mockDisplay).not.toHaveBeenCalled();

  mockSignedIn = 'u1';
  mockHeld.mockResolvedValue(earned('first_brush'));
  await syncAchievements('u1');
  expect(shownTitles()).toEqual(['First brush. You brushed away your first task.']);
});

it('keeps it unshown while notifications are off', async () => {
  mockHeld.mockResolvedValue({});
  await syncAchievements('u1');
  mockHeld.mockResolvedValue(earned('first_brush'));
  mockPermission = 0;
  await syncAchievements('u1');
  expect(mockDisplay).not.toHaveBeenCalled();

  mockPermission = 1;
  await syncAchievements('u1');

  expect(shownTitles()).toEqual(['First brush. You brushed away your first task.']);
});

it('does not announce a first task when notifications open on an empty account', async () => {
  mockPermission = 0;
  mockHeld.mockResolvedValue({});
  await syncAchievements('u1');
  mockHeld.mockResolvedValue(earned('first_task'));
  await syncAchievements('u1');

  mockSignedIn = 'u2';
  mockHeld.mockResolvedValue({});
  await syncAchievements('u2');
  mockPermission = 1;
  await syncAchievements('u2');
  expect(mockDisplay).not.toHaveBeenCalled();

  mockSignedIn = 'u1';
  mockHeld.mockResolvedValue(earned('first_task'));
  await syncAchievements('u1');
  expect(shownTitles()).toEqual(['Off your mind. You added your first task.']);
});

it('keeps the first task pending if the account switches while opening the channel', async () => {
  mockHeld.mockResolvedValue({});
  await syncAchievements('u1');
  mockHeld.mockResolvedValue(earned('first_task'));
  mockCreateChannel.mockImplementationOnce(async () => { mockSignedIn = 'u2'; });
  await syncAchievements('u1');
  expect(mockDisplay).not.toHaveBeenCalled();

  mockSignedIn = 'u1';
  await syncAchievements('u1');
  expect(mockDisplay).toHaveBeenCalledTimes(1);
});
