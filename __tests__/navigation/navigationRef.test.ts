/**
 * KAN-28 — navigationRef unit tests.
 *
 * Covers:
 *   - navigateTo calls navigate when the ref is ready
 *   - navigateTo is a no-op when the ref is not ready (container not yet mounted)
 *   - navigateTo forwards params to navigate
 *   - logScreen leaves screen names, and nothing else, in the error trail (KAN-634)
 */

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockNavigate  = jest.fn();
const mockIsReady   = jest.fn();
const mockGetCurrentRoute = jest.fn();

jest.mock('@react-navigation/native', () => ({
  createNavigationContainerRef: () => ({
    navigate:  (...args: unknown[]) => mockNavigate(...args),
    isReady:   ()                   => mockIsReady(),
    getCurrentRoute: ()             => mockGetCurrentRoute(),
  }),
}));

jest.mock('../../src/services/crashlytics', () => ({ logBreadcrumb: jest.fn() }));

// ─── Imports (after mocks) ────────────────────────────────────────────────────

import { logScreen, navigateTo, navigateWhenReady, openWaitingScreen } from '../../src/navigation/navigationRef';
import { logBreadcrumb } from '../../src/services/crashlytics';

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('navigateTo', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('calls navigate with the screen name when the ref is ready', () => {
    mockIsReady.mockReturnValue(true);

    navigateTo('Today');

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('Today', undefined);
  });

  it('forwards optional params to navigate', () => {
    mockIsReady.mockReturnValue(true);

    navigateTo('Calendar', { initialDate: '2026-05-29' });

    expect(mockNavigate).toHaveBeenCalledWith('Calendar', { initialDate: '2026-05-29' });
  });

  it('is a no-op when the navigation container is not ready', () => {
    mockIsReady.mockReturnValue(false);

    navigateTo('Today');

    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe('logScreen', () => {
  it('logs each screen by name only, and not again when its params change', () => {
    const open = (route?: object) => { mockGetCurrentRoute.mockReturnValue(route); logScreen(); };
    open(undefined);
    open({ name: 'Today' });
    open({ name: 'ShareReceive', params: { sharedText: 'buy pills' } });
    open({ name: 'ShareReceive', params: { sharedText: 'something else' } });
    expect((logBreadcrumb as jest.Mock).mock.calls).toEqual([['Screen: Today'], ['Screen: ShareReceive']]);
  });
});

it('navigateWhenReady keeps a tap from before the navigator was up, and opens it once (KAN-706)', () => {
  jest.clearAllMocks();
  mockIsReady.mockReturnValue(false);
  navigateWhenReady('TaskList', { taskId: 't' });
  expect(mockNavigate).not.toHaveBeenCalled();
  mockIsReady.mockReturnValue(true);
  openWaitingScreen();
  openWaitingScreen();
  expect(mockNavigate).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenCalledWith('TaskList', { taskId: 't' });
});
