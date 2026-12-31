/**
 * KAN-367 — the app calls the Cloudflare POI Worker directly with a Firebase
 * ID token, instead of going through the three Firebase callables. These
 * tests pin the transport contract the Worker validates against: bearer auth
 * on every request, the Worker's own field names, and a thrown error (never
 * a silent empty result) on failure — maps.ts's OSM fallback depends on
 * failures surfacing.
 */

// jest.setup.js's global auth mock exposes getAuth as a plain wrapper, not a
// jest.Mock, so this suite owns its own auth module mock to swap currentUser.
jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: jest.fn(),
  connectAuthEmulator: jest.fn(),
}));

import { getAuth } from '@react-native-firebase/auth/lib/modular';
import {
  cloudflareCoverageProxy,
  cloudflareExportProxy,
  cloudflarePoiAllProxy,
  cloudflareRequestCoverageProxy,
} from '../../src/services/cloudflarePoiFunctions';
import { POI_API_BASE_URL, PoiApiError, poiApiGet, poiApiPost } from '../../src/services/poiApi';

const mockGetIdToken = jest.fn(async () => 'id-token-abc');
const mockFetch = jest.fn();

function lastRequest(): { url: string; init: RequestInit } {
  const [url, init] = mockFetch.mock.calls[mockFetch.mock.calls.length - 1];
  return { url, init };
}

function headerValue(init: RequestInit, name: string): string | undefined {
  return (init.headers as Record<string, string> | undefined)?.[name];
}

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (getAuth as jest.Mock).mockReturnValue({ currentUser: { uid: 'uid-1', getIdToken: mockGetIdToken } });
  global.fetch = mockFetch as unknown as typeof fetch;
});

describe('direct POI API transport', () => {
  it('sends the Firebase ID token as a bearer credential', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ status: 'ready', placeId: 'lisboa', buildId: 'b1', exportBytes: 123_456 }));

    await cloudflareCoverageProxy(38.7, -9.1);

    const { url, init } = lastRequest();
    expect(url).toBe(`${POI_API_BASE_URL}/coverage?lat=38.7&lng=-9.1`);
    expect(init.method).toBe('GET');
    expect(headerValue(init, 'Authorization')).toBe('Bearer id-token-abc');
    expect(mockGetIdToken).toHaveBeenCalled();
  });

  it('returns the coverage payload unchanged', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ status: 'ready', placeId: 'lisboa', buildId: 'b1', exportBytes: 123_456 }));
    await expect(cloudflareCoverageProxy(38.7, -9.1)).resolves.toEqual({
      status: 'ready', placeId: 'lisboa', buildId: 'b1', exportBytes: 123_456,
    });
  });

  it('downloads a SQLite export as authenticated binary, never JSON', async () => {
    const bytes = new Uint8Array([83, 81, 76, 105, 116, 101]);
    mockFetch.mockResolvedValue({ ok: true, status: 200, arrayBuffer: async () => bytes.buffer });

    await expect(cloudflareExportProxy('place/a')).resolves.toEqual(bytes);
    const { url, init } = lastRequest();
    expect(url).toBe(`${POI_API_BASE_URL}/export/place%2Fa`);
    expect(headerValue(init, 'Authorization')).toBe('Bearer id-token-abc');
  });

  it('posts nearby searches using the Worker\'s own radius field name', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ results: { cafe: [] }, placeName: 'Lisboa' }));

    const requests = [
      { key: 'cafe', type: 'cafe' },
      { key: 'sushi', type: 'restaurant', attribute: { dimension: 'food_cuisine' as const, values: ['sushi'] as [string] } },
      { key: 'gym-fitness', type: 'gym', brand: 'Fitness Hut' },
    ];
    const response = await cloudflarePoiAllProxy(38.7, -9.1, 1_200, requests, 15);

    const { url, init } = lastRequest();
    expect(url).toBe(`${POI_API_BASE_URL}/poi/nearby`);
    expect(init.method).toBe('POST');
    expect(headerValue(init, 'Content-Type')).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual({
      lat: 38.7, lng: -9.1, radius: 1_200, requests, limitPerRequest: 15,
    });
    expect(response).toEqual({ results: { cafe: [] }, placeName: 'Lisboa' });
  });

  it('defaults limitPerRequest to 20, as the callable did', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ results: {} }));
    await cloudflarePoiAllProxy(38.7, -9.1, 1_000, [{ key: 'cafe', type: 'cafe' }]);
    expect(JSON.parse(lastRequest().init.body as string).limitPerRequest).toBe(20);
  });

  it('posts coverage demand to /coverage/request', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ coverageStatus: 'none', placeId: null }));

    await expect(cloudflareRequestCoverageProxy(38.7, -9.1)).resolves.toEqual({
      coverageStatus: 'none', placeId: null,
    });
    const { url, init } = lastRequest();
    expect(url).toBe(`${POI_API_BASE_URL}/coverage/request`);
    expect(JSON.parse(init.body as string)).toEqual({ lat: 38.7, lng: -9.1 });
  });

  it('sends the App Check token beside the sign-in token (KAN-624)', async () => {
    const appCheck = jest.requireMock('@react-native-firebase/app-check');
    appCheck.initializeAppCheck.mockResolvedValueOnce({ app: 'instance' });
    let request!: typeof cloudflareCoverageProxy;
    jest.isolateModules(() => { request = require('../../src/services/cloudflarePoiFunctions').cloudflareCoverageProxy; });
    mockFetch.mockResolvedValue(jsonResponse({ status: 'ready' }));

    await request(38.7, -9.1);

    const { init } = lastRequest();
    expect(headerValue(init, 'X-Firebase-AppCheck')).toBe('app-check-token');
    expect(headerValue(init, 'Authorization')).toBe('Bearer id-token-abc');
  });

  it('still sends the request when App Check has no token', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ status: 'ready' }));
    await cloudflareCoverageProxy(38.7, -9.1);
    expect(headerValue(lastRequest().init, 'X-Firebase-AppCheck')).toBeUndefined();
  });

  it('sends the phone id with a coverage request on Android (KAN-624)', async () => {
    const { Platform } = require('react-native');
    const os = Platform.OS;
    Platform.OS = 'android';
    try {
      mockFetch.mockResolvedValue(jsonResponse({ coverageStatus: 'none', placeId: null }));
      await cloudflareRequestCoverageProxy(38.7, -9.1, ['cafe']);
      expect(JSON.parse(lastRequest().init.body as string)).toEqual({
        lat: 38.7, lng: -9.1, types: ['cafe'], phone: '9774d56d682e549c',
      });
    } finally {
      Platform.OS = os;
    }
  });

  it('aborts a request that outlives the timeout', async () => {
    jest.useFakeTimers();
    try {
      // Resolves only if the signal fires — mirrors fetch's real abort
      // behaviour, which is the only thing that ends a hung POI request.
      mockFetch.mockImplementation((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
      }));

      // Captured as a value rather than asserted inline: the rejection only
      // happens after the clock is advanced below, and an un-handled pending
      // rejection in between is its own noise.
      const pending = cloudflareCoverageProxy(38.7, -9.1).then(() => null, (err: Error) => err);
      // getIdToken is awaited before fetch, so the request is several
      // microtasks away from being in flight — advancing the clock before it
      // starts would arm nothing.
      for (let i = 0; i < 10 && mockFetch.mock.calls.length === 0; i++) { await Promise.resolve(); }
      expect(mockFetch).toHaveBeenCalled();

      jest.advanceTimersByTime(8_000);
      expect(await pending).toMatchObject({ message: 'Aborted' });
    } finally {
      jest.useRealTimers();
    }
  });

  it('clears the abort timer once a response arrives', async () => {
    jest.useFakeTimers();
    try {
      mockFetch.mockResolvedValue(jsonResponse({ status: 'ready', placeId: 'lisboa', buildId: 'b1' }));
      await cloudflareCoverageProxy(38.7, -9.1);
      // A leaked timer would keep the JS thread waking up per request — and
      // on RN, fire an abort against an AbortController nothing is reading.
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('throws PoiApiError on a non-2xx response', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetch.mockResolvedValue(jsonResponse({ error: 'rate limit exceeded' }, 429));

    await expect(cloudflarePoiAllProxy(38.7, -9.1, 1_000, [{ key: 'cafe', type: 'cafe' }]))
      .rejects.toBeInstanceOf(PoiApiError);
  });

  it('keeps the user\'s coordinates out of logs and error messages', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetch.mockResolvedValue(jsonResponse({ error: 'unauthorized' }, 401));

    // The query string on these endpoints IS the user's position, and a
    // thrown Error message can reach a crash reporter.
    await expect(cloudflareCoverageProxy(38.7, -9.1)).rejects.toThrow('POI API /coverage failed with 401');
    for (const arg of warn.mock.calls.flat()) {
      expect(String(arg)).not.toMatch(/38\.7|-9\.1|lat=|lng=/);
    }
  });

  it.each([
    ['a shopping centre', () => poiApiGet('/venues/strada-outlet/units?limit=1'), '/venues/strada-outlet/units?limit=1', '/venues/:id/units'],
    ['a town', () => cloudflareExportProxy('strada/outlet'), '/export/strada%2Foutlet', '/export/:id'],
  ])('keeps %s out of logs and error messages (KAN-669)', async (_what, call, address, route) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    warn.mockClear();
    mockFetch.mockResolvedValue(jsonResponse({ error: 'not found' }, 404));

    const error = await call().then(() => null, (err: PoiApiError) => err);

    expect(lastRequest().url).toBe(`${POI_API_BASE_URL}${address}`);
    expect(error).toMatchObject({ status: 404, message: `POI API ${route} failed with 404` });
    expect(warn.mock.calls).toEqual([[expect.any(String), route, 404, expect.any(String)]]);
  });

  it('never logs an address echoed by the search service', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const text = 'Rua de Belém 84';
    mockFetch.mockResolvedValue(jsonResponse({ error: text }, 503));
    await expect(poiApiPost('/search', { text, kind: 'address' })).rejects.toThrow('POI API /search failed with 503');
    expect(lastRequest().url).toBe(`${POI_API_BASE_URL}/search`);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(text);
  });

  it('takes a town out of the Worker\'s answer too, even where the log cuts it', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    for (const error of ["place 'strada/outlet' is not ready", "export not found for place 'strada/outlet' build 'strada/outlet-7'", `${'x'.repeat(180)} strada/outlet`]) {
      warn.mockClear();
      mockFetch.mockResolvedValue(jsonResponse({ error }, 404));
      await expect(cloudflareExportProxy('strada/outlet')).rejects.toMatchObject({ status: 404 });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(warn.mock.calls)).not.toContain('strada');
      expect(warn.mock.calls[0][3]).toContain(error.slice(0, 5));
    }
  });

  it('reports a refusal by route and status, with no place in it (KAN-634)', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { recordError } = jest.requireMock('@react-native-firebase/crashlytics') as { recordError: jest.Mock };
    recordError.mockClear();
    mockFetch.mockResolvedValue(jsonResponse({ error: "place 'strada/outlet' is not ready" }, 409));
    await expect(cloudflareExportProxy('strada/outlet')).rejects.toMatchObject({ status: 409 });
    expect(recordError).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ message: '[poiApi] /export/:id refused: 409' }), '[poiApi] /export/:id refused');
    expect(recordError.mock.calls[0][1].stack).not.toContain('strada');
  });

  it.each(['/venues', '/poi/nearby', '/malls/known'])('names %s as it is when it fails', async route => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetch.mockResolvedValue(jsonResponse({ error: 'bad request' }, 400));
    await expect(poiApiPost(route, {})).rejects.toThrow(`POI API ${route} failed with 400`);
  });

  it('surfaces a 401 rather than returning an empty result', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetch.mockResolvedValue(jsonResponse({ error: 'unauthorized' }, 401));

    await expect(cloudflareCoverageProxy(38.7, -9.1)).rejects.toMatchObject({ status: 401 });
  });

  it('propagates a transport failure', async () => {
    mockFetch.mockRejectedValue(new Error('network down'));
    await expect(cloudflareCoverageProxy(38.7, -9.1)).rejects.toThrow('network down');
  });

  it('never calls the API without a signed-in user', async () => {
    (getAuth as jest.Mock).mockReturnValue({ currentUser: null });
    await expect(cloudflareCoverageProxy(38.7, -9.1)).rejects.toThrow(/signed-in user/);
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

describe('a Brush too old for a route (KAN-682)', () => {
  const { __resetAppUpdateForTests, APP_VERSION, useUpdateNeeded } = require('../../src/services/appUpdate');
  const { renderHook } = require('@testing-library/react-native');
  const needed = () => renderHook(() => useUpdateNeeded()).result.current;
  beforeEach(() => { __resetAppUpdateForTests(); });

  it('says its version on every call', async () => {
    mockFetch.mockResolvedValue(jsonResponse({}));
    await poiApiGet('/venues');
    expect(headerValue(lastRequest().init, 'X-Brush-Version')).toBe(APP_VERSION);
  });

  it.each([
    ['/poi/nearby', { any: true, nearby: true }],
    ['/poi/areas', { any: true, nearby: false }],
  ])('refused at %s, remembers it and reports nothing', async (route, state) => {
    const { recordError } = jest.requireMock('@react-native-firebase/crashlytics') as { recordError: jest.Mock };
    recordError.mockClear();
    mockFetch.mockResolvedValue(jsonResponse({ error: 'update needed' }, 426));
    await expect(poiApiPost(route, {})).rejects.toMatchObject({ status: 426 });
    expect(needed()).toEqual(state);
    expect(recordError).not.toHaveBeenCalled();
  });

  it('another refusal is not about the version', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ error: 'no' }, 403));
    await expect(poiApiPost('/poi/nearby', {})).rejects.toBeInstanceOf(PoiApiError);
    expect(needed()).toEqual({ any: false, nearby: false });
  });
});
