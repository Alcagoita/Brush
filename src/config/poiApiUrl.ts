/** Where the places API answers, for each Firebase project the app can be built for (KAN-681). */
const POI_API_URLS: Record<string, string> = {
  'brush-away':     'https://poi-api.brushaway.app',
  'brush-away-dev': 'https://poi-api-dev.brushaway.app',
};

/** The places API of the project this build talks to; PROD's when the project has no name we know. */
export function poiApiUrl(projectId: string | undefined): string {
  return POI_API_URLS[projectId ?? ''] ?? POI_API_URLS['brush-away'];
}
