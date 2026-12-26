/** Public Google OAuth web client IDs, one for each Firebase project the app can be built for (KAN-645). */
const WEB_CLIENT_IDS: Record<string, string> = {
  'brush-away':     '187550770253-p3bb919dl616s1phbl4dj8v1spbtk753.apps.googleusercontent.com',
  'brush-away-dev': '517474028701-jusmq6u93q0otivlq2lssktjctuttjgv.apps.googleusercontent.com',
};

/** The web client ID of the project this build talks to; PROD's when the project has no name we know. */
export function googleWebClientId(projectId: string | undefined): string {
  return WEB_CLIENT_IDS[projectId ?? ''] ?? WEB_CLIENT_IDS['brush-away'];
}
