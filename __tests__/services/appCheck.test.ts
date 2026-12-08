/**
 * appCheck.ts (KAN-564) — initialises App Check once, with the platform
 * providers passed as a plain `{ providerOptions }` config.
 */

const mockInitializeAppCheck = jest.fn();

jest.mock('@react-native-firebase/app-check', () => ({
  initializeAppCheck: (...args: unknown[]) => mockInitializeAppCheck(...args),
}));

describe('ensureAppCheckInitialized', () => {
  beforeEach(() => {
    jest.resetModules();
    mockInitializeAppCheck.mockReset();
  });

  it('passes the debug providers in development, with token auto-refresh', async () => {
    mockInitializeAppCheck.mockResolvedValue(undefined);
    const { ensureAppCheckInitialized } = require('../../src/services/appCheck');
    await ensureAppCheckInitialized();
    expect(mockInitializeAppCheck).toHaveBeenCalledWith(undefined, {
      provider: { providerOptions: { android: { provider: 'debug' }, apple: { provider: 'debug' } } },
      isTokenAutoRefreshEnabled: true,
    });
  });

  it('initialises only once across calls', async () => {
    mockInitializeAppCheck.mockResolvedValue(undefined);
    const { ensureAppCheckInitialized } = require('../../src/services/appCheck');
    await Promise.all([ensureAppCheckInitialized(), ensureAppCheckInitialized()]);
    expect(mockInitializeAppCheck).toHaveBeenCalledTimes(1);
  });

  it('allows a retry after a failed initialisation', async () => {
    mockInitializeAppCheck.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(undefined);
    const { ensureAppCheckInitialized } = require('../../src/services/appCheck');
    await expect(ensureAppCheckInitialized()).rejects.toThrow('boom');
    await ensureAppCheckInitialized();
    expect(mockInitializeAppCheck).toHaveBeenCalledTimes(2);
  });
});
