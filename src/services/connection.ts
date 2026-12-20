/**
 * KAN-584 — actions that only work online (usernames, following, sharing,
 * challenges, Google imports). They check the connection before writing, and
 * never wait without a limit for the server.
 */
import NetInfo from '@react-native-community/netinfo';
import { COPY } from '../constants/copy';

/** The longest an online-only action waits for the server before saying so. */
export const ONLINE_ACTION_LIMIT_MS = 10_000;

/**
 * `weak: false` — the phone was offline; nothing was written.
 * `weak: true`  — the phone looked online but the server never answered in time;
 * the write may still go through on its own.
 */
export class NeedsConnectionError extends Error {
  constructor(readonly weak: boolean) {
    super(weak ? 'connection_weak' : 'needs_connection');
    this.name = 'NeedsConnectionError';
  }
}

/** True only when the phone knows it has no connection; unknown counts as online. */
export async function isOffline(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return state.isConnected === false || state.isInternetReachable === false;
  } catch {
    return false;
  }
}

/** Runs `work` only when online, and stops waiting for it after `limitMs`. */
export async function onlineOnly<T>(work: () => Promise<T>, limitMs = ONLINE_ACTION_LIMIT_MS): Promise<T> {
  if (await isOffline()) { throw new NeedsConnectionError(false); }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new NeedsConnectionError(true)), limitMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** The line to show for a connection error, or null for any other error. */
export function connectionMessage(err: unknown): string | null {
  if (!(err instanceof NeedsConnectionError)) { return null; }
  return err.weak ? COPY.connection.weak : COPY.connection.needed;
}
