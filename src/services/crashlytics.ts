/**
 * crashlytics.ts — Thin wrapper around Firebase Crashlytics.
 *
 * Centralises crash reporting so we can swap the provider (e.g. Sentry)
 * without touching call sites across the app.
 */

import {
  getCrashlytics,
  log,
  recordError as crashlyticsRecordError,
  setUserId,
} from '@react-native-firebase/crashlytics';
import { isUpdateNeeded } from '../utils/updateNeeded';

/**
 * Record a non-fatal error with an optional user-readable context string.
 * Silently swallows any reporting failure so crash reporters never cause crashes.
 */
export function recordError(error: Error, context?: string): void {
  try {
    const cl = getCrashlytics();
    if (context) {
      log(cl, context);
    }
    crashlyticsRecordError(cl, error);
  } catch {
    // Crash reporting must never crash the app.
  }
}

/**
 * Errors that are part of normal use: no connection, a cancelled sign-in, a
 * wrong password, location switched off, a permission refused, a Brush too old for
 * a feature (KAN-682). They say nothing is broken.
 */
const EXPECTED_CODE = new RegExp([
  '(^|/)(unavailable|deadline-exceeded|cancelled|network-request-failed)$',
  '^auth/(invalid-email|user-not-found|invalid-credential|wrong-password|email-already-in-use|weak-password|too-many-requests)$',
  // Google sign-in on Android answers with numbers: no network, cancelled, already open.
  '^(SIGN_IN_CANCELLED|IN_PROGRESS|7|12501|12502)$',
  // The user said no to the calendar or reminders.
  '^PERMISSION_DENIED$',
].join('|'));
// By text where the code can't be trusted: a release build renames the classes
// Expo makes its location codes from.
const EXPECTED_MESSAGE = /network request failed|SERVICE_NOT_AVAILABLE|location is off|location services are enabled|unsatisfied device settings|not authorized to use location|location request has been cancelled|(fetch|load) timed out$|trip search cancelled/i;

function isExpected(error: unknown, code: string): boolean {
  if (EXPECTED_CODE.test(code) || isUpdateNeeded(error)) { return true; }
  if (!(error instanceof Error)) { return false; }
  return error.name === 'AbortError' || error.name === 'NeedsConnectionError' || EXPECTED_MESSAGE.test(error.message);
}

/** The error's own code, or a failed request's HTTP status, or its kind. Never its message. */
function codeOf(error: unknown): string {
  const { code, status, name } = (error ?? {}) as { code?: unknown; status?: unknown; name?: unknown };
  const value = String(code ?? status ?? name ?? 'unknown');
  return /^[\w./-]{1,60}$/.test(value) ? value : 'unknown';
}

/** Only the lines naming code. The rest of a stack repeats the message. */
function codeLines(error: unknown): string[] {
  const stack = error instanceof Error ? error.stack ?? '' : '';
  return stack.split('\n').filter(line => /^\s+at .*:\d+:\d+\)?$/.test(line));
}

const reportedErrors = new WeakSet<object>();
const reportedKeys = new Set<string>();

/** KAN-634: an error the app caught and carried on from. Logged on the phone, and told to Crashlytics. */
export function reportHandledError(where: string, error: unknown): void {
  console.warn(where, error);
  tellCrashlytics(where, error);
}

/**
 * KAN-680: a live place search that never completed (Expo's `fetch failed: …`)
 * is ordinary bad signal, and the app searches again on the next move. Only for
 * that search: elsewhere the same failure is still reported.
 */
export function reportSearchError(where: string, error: unknown): void {
  if (error instanceof Error && error.message.startsWith('fetch failed:')) {
    console.warn(where, error);
    return;
  }
  reportHandledError(where, error);
}

/**
 * Tells Crashlytics about a handled error, unless it is part of normal use. For
 * a place with its own log line; anywhere else, use reportHandledError.
 *
 * The original message never leaves the phone: it can hold task text, a
 * position, an address or an account's path. The report says `where` (fixed
 * words written in the code, never data), the code, and the lines of code.
 *
 * Each failure is told once per run of the app, because Crashlytics keeps only
 * the last few and one that repeats would push the others out.
 */
export function tellCrashlytics(where: string, error: unknown): void {
  try {
    const code = codeOf(error);
    const key = `${where}: ${code}`;
    if (isExpected(error, code) || reportedKeys.has(key)) { return; }
    // The same error, caught again further up.
    if (typeof error === 'object' && error !== null) {
      if (reportedErrors.has(error)) { return; }
      reportedErrors.add(error);
    }
    reportedKeys.add(key);

    const report = new Error(key);
    const lines = codeLines(error);
    if (lines.length > 0) { report.stack = [`Error: ${key}`, ...lines].join('\n'); }
    crashlyticsRecordError(getCrashlytics(), report, where);
  } catch {
    // Crash reporting must never crash the app.
  }
}

/**
 * Attach the Firebase Auth uid as a Crashlytics user identifier so crash
 * reports can be correlated with a specific account.
 * Pass `null` on sign-out to clear the identifier.
 */
export function setCrashlyticsUser(uid: string | null): void {
  try {
    setUserId(getCrashlytics(), uid ?? '');
  } catch {
    // ignore
  }
}

/**
 * Log a breadcrumb message that will appear in the crash report timeline.
 */
export function logBreadcrumb(message: string): void {
  try {
    log(getCrashlytics(), message);
  } catch {
    // ignore
  }
}
