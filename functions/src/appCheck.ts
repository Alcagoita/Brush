/**
 * KAN-645: callables take only our real app (App Check, KAN-624), except on the
 * test project, where any build works. Firebase sets GCLOUD_PROJECT on every
 * deployed function; any other project, or none, enforces.
 */
export const ENFORCE_APP_CHECK = !isTestProject();

/** Whether this is the test project, whose place lookups may start nothing. */
export function isTestProject(): boolean {
  return process.env.GCLOUD_PROJECT === 'brush-away-dev';
}
