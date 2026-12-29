/** KAN-641 — location is checked on opening and asked for once, after the first task with a place. */
const mockGet = jest.fn();
const mockAsk = jest.fn();
const mockServices = jest.fn();
const mockEnable = jest.fn();
jest.mock('expo-location', () => ({
  PermissionStatus: { UNDETERMINED: 'undetermined', DENIED: 'denied', GRANTED: 'granted' },
  getForegroundPermissionsAsync: () => mockGet(),
  requestForegroundPermissionsAsync: () => mockAsk(),
  hasServicesEnabledAsync: () => mockServices(),
  enableNetworkProviderAsync: () => mockEnable(),
}));
const mockOpenSettings = jest.fn();
const mockSendIntent = jest.fn();
jest.mock('react-native', () => ({ Platform: { OS: 'android' }, Linking: { openSettings: () => mockOpenSettings(), sendIntent: (action: string) => mockSendIntent(action) } }));
const mockPrompts = new Map<string, unknown>();
let mockCanSave = true;
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt:  (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { if (mockCanSave) { mockPrompts.set(key, value); } },
}));

import {
  __resetLocationAccessForTests, askLocationAfterTask, askLocationFromLantern, checkLocationAllowed, openLocationSettings, turnOnLocation,
} from '../../src/services/locationAccess';
import { confirmTaskAdded } from '../../src/services/taskAdded';
import { dismissDialog, getCurrentDialog } from '../../src/services/dialog';
import { COPY } from '../../src/constants/copy';
import { useToastStore } from '../../src/store/toastStore';

const GRANTED = { granted: true, status: 'granted', canAskAgain: true };
const NEVER = { granted: false, status: 'undetermined', canAskAgain: true };
const REFUSED = { granted: false, status: 'denied', canAskAgain: true };
const BLOCKED = { granted: false, status: 'denied', canAskAgain: false };

const settle = async () => { for (let i = 0; i < 10; i++) { await Promise.resolve(); } };
/** Presses our dialog's one button, as AppDialogHost does. */
function pressContinue() {
  const dialog = getCurrentDialog();
  dismissDialog();
  dialog?.actions[0].onPress?.();
}
const toast = () => useToastStore.getState().message;

beforeEach(() => {
  jest.clearAllMocks();
  mockPrompts.clear();
  mockCanSave = true;
  mockServices.mockResolvedValue(true);
  mockEnable.mockResolvedValue(undefined);
  mockGet.mockResolvedValue(NEVER);
  while (getCurrentDialog()) { dismissDialog(); }
  __resetLocationAccessForTests();
  useToastStore.setState({ message: null });
});

describe('checkLocationAllowed', () => {
  it.each([[GRANTED, true], [NEVER, false], [REFUSED, false], [BLOCKED, false]])('only checks (%o)', async (state, expected) => {
    mockGet.mockResolvedValue(state);
    await expect(checkLocationAllowed()).resolves.toBe(expected);
    expect(mockAsk).not.toHaveBeenCalled();
    expect(mockOpenSettings).not.toHaveBeenCalled();
    expect(getCurrentDialog()).toBeNull();
  });

  it('keeps what it knew when the phone does not answer', async () => {
    mockGet.mockResolvedValueOnce(GRANTED);
    await checkLocationAllowed();
    mockGet.mockRejectedValueOnce(new Error('no module'));
    await expect(checkLocationAllowed()).resolves.toBe(true);
  });
});

describe('askLocationAfterTask', () => {
  it('explains first, then the phone asks, then says what it will do', async () => {
    const done = confirmTaskAdded(true);
    await settle();
    expect(getCurrentDialog()).toMatchObject({ title: COPY.locationAsk.title, body: COPY.locationAsk.body });
    expect(getCurrentDialog()?.actions).toHaveLength(1);
    expect(mockAsk).not.toHaveBeenCalled();
    expect(toast()).toBeNull();

    mockAsk.mockResolvedValue(GRANTED);
    pressContinue();
    await done;
    expect(mockAsk).toHaveBeenCalledTimes(1);
    expect(toast()).toBe("Got it. I'll keep an eye out.");
  });

  it('refused: says only that it is on the list, and never asks again by itself', async () => {
    const done = confirmTaskAdded(true);
    await settle();
    mockAsk.mockResolvedValue(REFUSED);
    pressContinue();
    await done;
    expect(toast()).toBe("Got it. It's on your list.");

    // Even where the phone would still answer "never asked".
    await expect(askLocationAfterTask(true)).resolves.toBe(false);
    expect(getCurrentDialog()).toBeNull();
    expect(mockAsk).toHaveBeenCalledTimes(1);
  });

  it('refused for good in that question: nobody is sent to the settings', async () => {
    const done = askLocationAfterTask(true);
    await settle();
    mockAsk.mockResolvedValue(BLOCKED);
    pressContinue();
    await expect(done).resolves.toBe(false);
    expect(mockOpenSettings).not.toHaveBeenCalled();
  });

  it('closed with the back button: not asked, now or later', async () => {
    const done = askLocationAfterTask(true);
    await settle();
    const dialog = getCurrentDialog();
    dismissDialog();
    dialog?.onDismiss?.();
    await expect(done).resolves.toBe(false);
    await expect(askLocationAfterTask(true)).resolves.toBe(false);
    expect(mockAsk).not.toHaveBeenCalled();
    expect(getCurrentDialog()).toBeNull();
  });

  it('waits for a task that has a place', async () => {
    await expect(askLocationAfterTask(false)).resolves.toBe(false);
    expect(getCurrentDialog()).toBeNull();
    void askLocationAfterTask(true);
    await settle();
    expect(getCurrentDialog()).not.toBeNull();
  });

  it.each([REFUSED, BLOCKED])('says nothing to someone who already said no (%o)', async state => {
    mockGet.mockResolvedValue(state);
    await expect(askLocationAfterTask(true)).resolves.toBe(false);
    expect(getCurrentDialog()).toBeNull();
  });

  it('says nothing to someone who already allowed it', async () => {
    mockGet.mockResolvedValue(GRANTED);
    await confirmTaskAdded(true);
    expect(getCurrentDialog()).toBeNull();
    expect(toast()).toBe("Got it. I'll keep an eye out.");
  });

  it('promises nothing on an old yes when the phone does not answer now', async () => {
    mockGet.mockResolvedValueOnce(GRANTED);
    await checkLocationAllowed();
    mockGet.mockRejectedValue(new Error('no module'));
    await confirmTaskAdded(true);
    expect(toast()).toBe("Got it. It's on your list.");
  });

  it('still answers when the phone does not', async () => {
    mockGet.mockRejectedValue(new Error('no module'));
    await confirmTaskAdded(true);
    expect(toast()).toBe("Got it. It's on your list.");
  });
});

describe('the phone\'s own location is off', () => {
  beforeEach(() => {
    mockGet.mockResolvedValue(GRANTED);
    mockServices.mockResolvedValue(false);
  });

  it('is not allowed, and promises nothing', async () => {
    await expect(checkLocationAllowed()).resolves.toBe(false);
    await confirmTaskAdded(true);
    expect(toast()).toBe("Got it. It's on your list.");
  });

  it('turning it on brings the phone\'s question, not the settings', async () => {
    mockEnable.mockImplementation(async () => { mockServices.mockResolvedValue(true); });
    await expect(turnOnLocation()).resolves.toBe(true);
    expect(mockAsk).not.toHaveBeenCalled();
    expect(mockOpenSettings).not.toHaveBeenCalled();
  });

  it('a no to that question leaves it off', async () => {
    mockEnable.mockRejectedValue(new Error('refused'));
    await expect(turnOnLocation()).resolves.toBe(false);
  });
});

describe('openLocationSettings', () => {
  it('opens the phone\'s location switch when only that is off', async () => {
    mockGet.mockResolvedValue(GRANTED);
    mockServices.mockResolvedValue(false);
    await openLocationSettings();
    expect(mockSendIntent).toHaveBeenCalledWith('android.settings.LOCATION_SOURCE_SETTINGS');
    expect(mockEnable).not.toHaveBeenCalled();
  });

  it('falls back to Android\'s question when the settings cannot be opened', async () => {
    mockGet.mockResolvedValue(GRANTED);
    mockServices.mockResolvedValue(false);
    mockSendIntent.mockRejectedValueOnce(new Error('no such screen'));
    await openLocationSettings();
    expect(mockEnable).toHaveBeenCalledTimes(1);
  });

  it('asks for the permission when that is what is missing', async () => {
    mockGet.mockResolvedValue(REFUSED);
    mockAsk.mockResolvedValue(GRANTED);
    await openLocationSettings();
    expect(mockAsk).toHaveBeenCalledTimes(1);
    expect(mockSendIntent).not.toHaveBeenCalled();
  });
});

describe('the explanation', () => {
  it('counts as seen only once answered: closed with the app, it comes again', async () => {
    void askLocationAfterTask(true);
    await settle();
    expect(mockPrompts.size).toBe(0);
    dismissDialog();
    __resetLocationAccessForTests();
    void askLocationAfterTask(true);
    await settle();
    expect(getCurrentDialog()).not.toBeNull();
  });

  it('is not repeated when the phone could not save that it was seen', async () => {
    mockCanSave = false;
    const done = askLocationAfterTask(true);
    await settle();
    const dialog = getCurrentDialog();
    dismissDialog();
    dialog?.onDismiss?.();
    await done;
    await expect(askLocationAfterTask(true)).resolves.toBe(false);
    expect(getCurrentDialog()).toBeNull();
  });
});

describe('turnOnLocation', () => {
  it('lets the phone ask, and stays in the app on a no', async () => {
    mockGet.mockResolvedValue(REFUSED);
    mockAsk.mockResolvedValue(BLOCKED);
    await expect(turnOnLocation()).resolves.toBe(false);
    expect(mockOpenSettings).not.toHaveBeenCalled();
  });

  it('opens the settings when the phone no longer asks', async () => {
    mockGet.mockResolvedValue(BLOCKED);
    mockAsk.mockResolvedValue(BLOCKED);
    await expect(turnOnLocation()).resolves.toBe(false);
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('asks again once "Only this time" ran out, though the phone reads as blocked', async () => {
    mockGet.mockResolvedValue(BLOCKED);
    mockAsk.mockResolvedValue(GRANTED);
    await expect(turnOnLocation()).resolves.toBe(true);
    expect(mockOpenSettings).not.toHaveBeenCalled();
  });
});

describe('askLocationFromLantern (KAN-695)', () => {
  it('never asked: explains first, then the phone asks', async () => {
    const done = askLocationFromLantern();
    await settle();
    expect(getCurrentDialog()).toMatchObject({ title: COPY.locationAsk.title });
    expect(mockAsk).not.toHaveBeenCalled();
    mockAsk.mockResolvedValue(GRANTED);
    pressContinue();
    await done;
    expect(mockAsk).toHaveBeenCalledTimes(1);
  });

  it('explanation closed before: a tap still brings the phone\'s question', async () => {
    const done = askLocationFromLantern();
    await settle();
    const dialog = getCurrentDialog();
    dismissDialog();
    dialog?.onDismiss?.();
    await done;
    expect(mockAsk).not.toHaveBeenCalled();

    mockAsk.mockResolvedValue(REFUSED);
    await askLocationFromLantern();
    expect(getCurrentDialog()).toBeNull();
    expect(mockAsk).toHaveBeenCalledTimes(1);
  });

  it('refused before: the phone\'s question, with no second explanation', async () => {
    mockGet.mockResolvedValue(REFUSED);
    mockAsk.mockResolvedValue(REFUSED);
    await askLocationFromLantern();
    expect(getCurrentDialog()).toBeNull();
    expect(mockAsk).toHaveBeenCalledTimes(1);
    expect(mockOpenSettings).not.toHaveBeenCalled();
  });

  it('blocked: the settings, where the phone no longer asks', async () => {
    mockGet.mockResolvedValue(BLOCKED);
    mockAsk.mockResolvedValue(BLOCKED);
    await askLocationFromLantern();
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('allowed, but the phone\'s own location is off: Android\'s question', async () => {
    mockGet.mockResolvedValue(GRANTED);
    mockServices.mockResolvedValue(false);
    await askLocationFromLantern();
    expect(mockEnable).toHaveBeenCalledTimes(1);
    expect(getCurrentDialog()).toBeNull();
  });

  it('a second tap brings no second explanation', async () => {
    void askLocationFromLantern();
    void askLocationFromLantern();
    await settle();
    dismissDialog();
    expect(getCurrentDialog()).toBeNull();
  });
});
