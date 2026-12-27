/**
 * KAN-584 — actions that only work online (usernames, following, sharing,
 * challenges, Google imports). They check the connection before writing, and
 * never wait in silence for the server.
 */
import NetInfo from '@react-native-community/netinfo';
import { COPY } from '../constants/copy';
import { isUpdateNeeded } from '../utils/updateNeeded';

/** How long an online-only action waits in silence before saying it is still waiting. */
export const ONLINE_ACTION_LIMIT_MS = 10_000;

/** The phone was offline; nothing was written. */
export class NeedsConnectionError extends Error {
  constructor() {
    super('needs_connection');
    this.name = 'NeedsConnectionError';
  }
}

/** True only when the phone knows it has no connection; unknown counts as online. */
export async function isOffline(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return state.isConnected === false || state.isInternetReachable === false;
  } catch {
    // Unknown counts as online.
    return false;
  }
}

/**
 * Waits for `pending` until it really finishes, so the action stays locked and
 * is never sent twice. After `limitMs` with no answer, `onWait` gets the line to
 * show, so the screen never waits in silence.
 */
export async function awaitWithNotice<T>(
  pending: Promise<T>,
  onWait: (message: string) => void,
  limitMs = ONLINE_ACTION_LIMIT_MS,
): Promise<T> {
  const timer = setTimeout(() => onWait(COPY.connection.weak), limitMs);
  try {
    return await pending;
  } finally {
    clearTimeout(timer);
  }
}

/** Offline: throws before `work` runs. Online: `awaitWithNotice` on it. */
export async function onlineOnly<T>(
  work: () => Promise<T>,
  onWait: (message: string) => void,
  limitMs = ONLINE_ACTION_LIMIT_MS,
): Promise<T> {
  if (await isOffline()) { throw new NeedsConnectionError(); }
  return awaitWithNotice(work(), onWait, limitMs);
}

/** The line to show when trying again won't help: offline, or a Brush too old for this (KAN-682). Null for any other error. */
export function connectionMessage(err: unknown): string | null {
  if (isUpdateNeeded(err)) { return COPY.appUpdate.refused; }
  return err instanceof NeedsConnectionError ? COPY.connection.needed : null;
}
