describe('deviceLocale', () => {
  afterEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  function loadWithReactNativeMock(mock: {
    Platform: { OS: 'ios' | 'android' };
    Settings?: { get: (key: string) => unknown };
    I18nManager?: { getConstants: () => { localeIdentifier?: unknown } };
  }) {
    jest.doMock('react-native', () => mock);
    let loaded!: typeof import('../../src/services/deviceLocale');
    jest.isolateModules(() => {
      loaded = require('../../src/services/deviceLocale');
    });
    return loaded;
  }

  it.each([
    [['pt-PT', 'en'], 'en_US', 'pt-PT'],
    [['fr', 'pt-PT'], 'pt_PT', 'en'],
    [[], 'pt_PT', 'pt-PT'],
    [undefined, undefined, 'en'],
  ] as const)('uses the first iOS language %j before the region locale %s', (languages, locale, expected) => {
    const mod = loadWithReactNativeMock({
      Platform: { OS: 'ios' },
      Settings: { get: key => key === 'AppleLanguages' ? languages : locale },
    });

    expect(mod.detectDeviceLanguage()).toBe(expected);
  });

  it.each([
    ['pt_PT', 'pt-PT'],
    ['pt-BR', 'pt-PT'],
    ['pt', 'pt-PT'],
    ['en_GB', 'en'],
    ['fr_FR', 'en'],
    ['ptx', 'en'],
    [42, 'en'],
  ] as const)('resolves Android locale %s from I18nManager constants', (localeIdentifier, expected) => {
    const mod = loadWithReactNativeMock({
      Platform: { OS: 'android' },
      I18nManager: { getConstants: () => ({ localeIdentifier }) },
    });

    expect(mod.detectDeviceLanguage()).toBe(expected);
  });

  it('falls back to English for missing native settings', () => {
    const mod = loadWithReactNativeMock({ Platform: { OS: 'android' } });
    expect(mod.rawDeviceLocale()).toBe('');
    expect(mod.detectDeviceLanguage()).toBe('en');
  });

  it('falls back to English when native access throws', () => {
    const mod = loadWithReactNativeMock({
      Platform: { OS: 'ios' },
      Settings: { get: () => { throw new Error('boom'); } },
    });

    expect(mod.rawDeviceLocale()).toBe('');
    expect(mod.detectDeviceLanguage()).toBe('en');
  });
});
