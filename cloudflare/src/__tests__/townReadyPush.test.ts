import { afterEach, describe, expect, it, vi } from 'vitest';

import { sendTownReady } from '../townReadyPush';

/** KAN-609. The server tells the app a town is ready. */

async function account() {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true, ['sign', 'verify'],
  ) as CryptoKeyPair;
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey) as ArrayBuffer);
  const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...der))}\n-----END PRIVATE KEY-----\n`;
  return JSON.stringify({ client_email: 'push@test.invalid', private_key: pem, project_id: 'proj' });
}

describe('sendTownReady', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends one silent message to the town topic', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 't' })))
      .mockResolvedValueOnce(new Response('{}'));
    vi.stubGlobal('fetch', fetch);
    await sendTownReady(await account(), 'osm-relation-1');
    const [url, init] = fetch.mock.calls[1];
    expect(url).toBe('https://fcm.googleapis.com/v1/projects/proj/messages:send');
    const { message } = JSON.parse(init.body);
    expect(message.topic).toBe('town-osm-relation-1');
    expect(message.data).toEqual({ type: 'town-ready', placeId: 'osm-relation-1' });
    expect(message.notification).toBeUndefined();
  });

  it('sends nothing without the secret', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await sendTownReady(undefined, 'osm-relation-1');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('says so when the message is refused', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 't' })))
      .mockResolvedValueOnce(new Response('no', { status: 403 })));
    await expect(sendTownReady(await account(), 'osm-relation-1')).rejects.toThrow('403');
  });
});
