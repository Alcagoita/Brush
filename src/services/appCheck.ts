import { getToken, initializeAppCheck, type AppCheck } from '@react-native-firebase/app-check';

let appCheckInitPromise: Promise<void> | null = null;
let appCheckInstance: AppCheck | null = null;

export function ensureAppCheckInitialized(): Promise<void> {
  if (appCheckInitPromise) {
    return appCheckInitPromise;
  }

  appCheckInitPromise = (async () => {
    // The plain `{ providerOptions }` config is what the native side reads
    // from a provider instance anyway; the class form isn't exported as a
    // value in the library's typings.
    const provider = {
      providerOptions: {
        android: {
          provider: __DEV__ ? 'debug' as const : 'playIntegrity' as const,
        },
        apple: {
          provider: __DEV__ ? 'debug' as const : 'appAttestWithDeviceCheckFallback' as const,
        },
      },
    };

    appCheckInstance = await initializeAppCheck(undefined, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
  })().catch(error => {
    appCheckInitPromise = null;
    throw error;
  });

  return appCheckInitPromise;
}

/**
 * KAN-624 — the App Check token the POI Worker asks for, proof the request
 * comes from this app on a real phone. Cached by the SDK and refreshed by it,
 * so this is not a network call per request. Null when App Check can't give
 * one: the request still goes out, and the Worker decides.
 */
export async function appCheckToken(): Promise<string | null> {
  try {
    await ensureAppCheckInitialized();
    if (!appCheckInstance) { return null; }
    return (await getToken(appCheckInstance, false)).token;
  } catch (error) {
    // Known and settled (KAN-624): a build not from Play gets none, and the Worker decides.
    console.warn('[appCheck] no token', error instanceof Error ? error.message : 'unknown');
    return null;
  }
}
