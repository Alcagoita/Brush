/**
 * Unit tests for src/services/crashlytics.ts
 *
 * The three public functions (recordError, setCrashlyticsUser, logBreadcrumb)
 * are thin wrappers around Firebase Crashlytics. These tests verify:
 *   - correct arguments are forwarded to the SDK
 *   - optional parameters are handled properly
 *   - SDK errors are silently swallowed (crash reporters must never crash the app)
 */

import {
  logBreadcrumb,
  recordError,
  reportHandledError, reportSearchError,
  setCrashlyticsUser,
} from '../../src/services/crashlytics';

// ─── Mock Firebase Crashlytics ────────────────────────────────────────────────

const mockLog = jest.fn();
const mockRecordError = jest.fn();
const mockSetUserId = jest.fn();

// A stable object reference so we can assert the instance is forwarded correctly.
const mockInstance = {};

jest.mock('@react-native-firebase/crashlytics', () => ({
  getCrashlytics: () => mockInstance,
  log: (...args: unknown[]) => mockLog(...args),
  recordError: (...args: unknown[]) => mockRecordError(...args),
  setUserId: (...args: unknown[]) => mockSetUserId(...args),
}));

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
});

// ── recordError ───────────────────────────────────────────────────────────────

describe('recordError', () => {
  it('forwards the error to Crashlytics', () => {
    const error = new Error('boom');
    recordError(error);
    expect(mockRecordError).toHaveBeenCalledTimes(1);
    expect(mockRecordError).toHaveBeenCalledWith(mockInstance, error);
  });

  it('logs context as a breadcrumb before recording when context is provided', () => {
    const error = new Error('boom');
    recordError(error, 'checkout flow');
    expect(mockLog).toHaveBeenCalledWith(mockInstance, 'checkout flow');
    expect(mockRecordError).toHaveBeenCalledWith(mockInstance, error);
  });

  it('logs context before recording the error (order matters for crash timelines)', () => {
    const callOrder: string[] = [];
    mockLog.mockImplementation(() => callOrder.push('log'));
    mockRecordError.mockImplementation(() => callOrder.push('recordError'));

    recordError(new Error('boom'), 'some context');

    expect(callOrder).toEqual(['log', 'recordError']);
  });

  it('does not call log when context is omitted', () => {
    recordError(new Error('boom'));
    expect(mockLog).not.toHaveBeenCalled();
  });

  it('does not throw when the Crashlytics SDK throws', () => {
    mockRecordError.mockImplementation(() => {
      throw new Error('SDK unavailable');
    });
    expect(() => recordError(new Error('boom'))).not.toThrow();
  });

  it('does not throw when log throws before recordError is reached', () => {
    mockLog.mockImplementation(() => {
      throw new Error('SDK unavailable');
    });
    expect(() => recordError(new Error('boom'), 'context')).not.toThrow();
  });
});

// ── setCrashlyticsUser ────────────────────────────────────────────────────────

describe('setCrashlyticsUser', () => {
  it('sets the uid when a string is provided', () => {
    setCrashlyticsUser('user-abc-123');
    expect(mockSetUserId).toHaveBeenCalledTimes(1);
    expect(mockSetUserId).toHaveBeenCalledWith(mockInstance, 'user-abc-123');
  });

  it('sets an empty string when uid is null (clears identity on sign-out)', () => {
    setCrashlyticsUser(null);
    expect(mockSetUserId).toHaveBeenCalledWith(mockInstance, '');
  });

  it('does not throw when the Crashlytics SDK throws', () => {
    mockSetUserId.mockImplementation(() => {
      throw new Error('SDK unavailable');
    });
    expect(() => setCrashlyticsUser('user-abc-123')).not.toThrow();
  });
});

// ── logBreadcrumb ─────────────────────────────────────────────────────────────

describe('logBreadcrumb', () => {
  it('forwards the message to Crashlytics log', () => {
    logBreadcrumb('user opened settings');
    expect(mockLog).toHaveBeenCalledTimes(1);
    expect(mockLog).toHaveBeenCalledWith(mockInstance, 'user opened settings');
  });

  it('does not throw when the Crashlytics SDK throws', () => {
    mockLog.mockImplementation(() => {
      throw new Error('SDK unavailable');
    });
    expect(() => logBreadcrumb('user opened settings')).not.toThrow();
  });
});

// ── reportHandledError (KAN-634) ──────────────────────────────────────────────

describe('reportHandledError', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => { warn = jest.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => warn.mockRestore());

  const coded = (code: string, message = 'x') => Object.assign(new Error(message), { code });
  const reported = () => mockRecordError.mock.calls.map(([, error, where]) => ({ error: error as Error, where }));

  it('reports where it failed and the code', () => {
    reportHandledError('[tasks] add sync failed', coded('firestore/permission-denied'));
    const [{ error, where }] = reported();
    expect(where).toBe('[tasks] add sync failed');
    expect(error.message).toBe('[tasks] add sync failed: firestore/permission-denied');
  });

  it('uses the HTTP status of a refused request', () => {
    reportHandledError('[poiApi] /poi/nearby refused', Object.assign(new Error('x'), { status: 401 }));
    expect(reported()[0].error.message).toBe('[poiApi] /poi/nearby refused: 401');
  });

  it('never sends the original message, even from the stack', () => {
    const secret = 'Buy pills at 38.72,-9.14\n    at users/abc123/tasks/buy-pills for ana@example.com';
    const error = coded('firestore/unknown', secret);
    error.stack = `Error: ${secret}\n    at saveTask (address at index.android.bundle:1:2345)\n    at async run (tasks.ts:10:4)`;
    reportHandledError('[privacy]', error);

    const sent = reported()[0].error;
    expect(sent).not.toBe(error);
    expect(`${sent.message}${sent.stack}`).not.toMatch(/pills|38\.72|abc123|example\.com/);
    expect(sent.stack).toBe(
      'Error: [privacy]: firestore/unknown\n    at saveTask (address at index.android.bundle:1:2345)\n    at async run (tasks.ts:10:4)',
    );
  });

  it('drops a code that is not a plain code', () => {
    reportHandledError('[odd code]', coded('ana@example.com wrote this'));
    expect(reported()[0].error.message).toBe('[odd code]: unknown');
  });

  it.each([
    ['no network, Firestore', coded('firestore/unavailable')],
    ['no network, a callable', coded('functions/deadline-exceeded')],
    ['no network, sign-in', coded('auth/network-request-failed')],
    ['no network, fetch', new TypeError('Network request failed')],
    ['a timeout', Object.assign(new Error('Aborted'), { name: 'AbortError' })],
    ['our own limit on a slow connection', new Error('tasks fetch timed out')],
    ['calendar access refused by the user', coded('PERMISSION_DENIED')],
    ['an online-only action', Object.assign(new Error('needs_connection'), { name: 'NeedsConnectionError' })],
    ['a cancelled Google sign-in', coded('SIGN_IN_CANCELLED')],
    ['a cancelled Google sign-in on Android', coded('12501')],
    ['a wrong password', coded('auth/wrong-password')],
    ['location off, its code renamed by the release build', coded('ERR_A1', 'Location is unavailable. Make sure that location services are enabled')],
  ])('does not report %s', (_what, error) => {
    reportHandledError('[expected]', error);
    expect(warn).toHaveBeenCalledWith('[expected]', error);
    expect(mockRecordError).not.toHaveBeenCalled();
  });

  it('keeps quiet about a place search that never completed, and only there', () => {
    const failed = () => new Error('fetch failed: Fetch request has been canceled');
    reportSearchError('[search]', failed());
    expect(mockRecordError).not.toHaveBeenCalled();
    reportHandledError('[offline prep]', failed());
    reportSearchError('[search]', coded('a/other'));
    expect(reported().map(r => r.error.message)).toEqual(['[offline prep]: Error', '[search]: a/other']);
  });

  it('keeps quiet about a Brush too old for a feature (KAN-682)', () => {
    reportHandledError('[places]', Object.assign(new Error('refused'), { status: 426 }));
    reportHandledError('[friends]', Object.assign(new Error('update_needed'), { code: 'functions/failed-precondition', details: { updateNeeded: true } }));
    expect(mockRecordError).not.toHaveBeenCalled();
  });

  it('reports a repeating failure once, and another code of it again', () => {
    reportHandledError('[repeat]', coded('a/one'));
    reportHandledError('[repeat]', coded('a/one'));
    reportHandledError('[repeat]', coded('a/two'));
    expect(reported().map(r => r.error.message)).toEqual(['[repeat]: a/one', '[repeat]: a/two']);
  });

  it('reports one error once when it is caught again further up', () => {
    const error = coded('a/shared');
    reportHandledError('[below]', error);
    reportHandledError('[above]', error);
    expect(reported()).toHaveLength(1);
  });

  it('takes anything thrown, and never throws', () => {
    mockRecordError.mockImplementationOnce(() => { throw new Error('sdk'); });
    expect(() => reportHandledError('[sdk down]', coded('a/b'))).not.toThrow();
    expect(() => reportHandledError('[nothing]', undefined)).not.toThrow();
    expect(() => reportHandledError('[text]', 'plain words')).not.toThrow();
  });
});
