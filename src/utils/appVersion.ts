/**
 * appVersion.ts — KAN-682: whether an app is too old for one service. Read by the
 * Worker and the Cloud Functions, so it imports nothing.
 *
 * The lowest version each service takes is in src/constants/minimumVersions.json:
 * `places` by route ("/poi/areas", ids left out: "/venues"), `friends` by action
 * ("challenge"). A service that is not listed takes every version.
 */

/** "0.10.0" as numbers. Null for anything that is not a version. */
function parts(version: unknown): number[] | null {
  const match = typeof version === 'string' ? /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(version) : null;
  return match ? match.slice(1).map(Number) : null;
}

/** True when `version` is below `minimum`. An app that does not say its version is the oldest. */
export function isTooOld(version: unknown, minimum: string | undefined): boolean {
  if (minimum === undefined) { return false; }
  const needed = parts(minimum);
  // A typing mistake in our own list must not lock everyone out.
  if (!needed) { return false; }
  const has = parts(version);
  if (!has) { return true; }
  const at = has.findIndex((n, i) => n !== needed[i]);
  return at >= 0 && has[at] < needed[at];
}
