import { initializeAppCheck } from '@react-native-firebase/app-check';

let appCheckInitPromise: Promise<void> | null = null;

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

    await initializeAppCheck(undefined, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
  })().catch(error => {
    appCheckInitPromise = null;
    throw error;
  });

  return appCheckInitPromise;
}
