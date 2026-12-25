import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@cloudflare/containers', () => ({
  getContainer: () => ({ start: vi.fn() }),
  Container: class {},
}));

import worker, { type Env } from '../index';
import { __resetFailureAlertsForTests, QUIET_MS, reportFailure, routeName, type FailureEnv } from '../failureAlert';

const NOW = Date.parse('2026-12-25T10:00:00Z');

/** The email binding and the bucket that remembers what was told. */
function alerts() {
  const kept = new Map<string, Record<string, string>>();
  const send = vi.fn(async (_message: { to: string; subject: string; text: string; html?: string }) => ({}));
  const bucket = {
    head: vi.fn(async (key: string) => kept.has(key) ? { customMetadata: kept.get(key) } : null),
    put: vi.fn(async (key: string, _body: string, options: { customMetadata: Record<string, string> }) => { kept.set(key, options.customMetadata); }),
    delete: vi.fn(async (key: string) => { kept.delete(key); }),
  };
  const env = { EMAIL: { send }, OWNER_EMAIL: 'owner@example.com', POI_EXPORTS: bucket } as unknown as FailureEnv;
  return { env, send, bucket };
}

let logged: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  __resetFailureAlertsForTests();
  logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe('KAN-671 reportFailure', () => {
  it('logs the failure and emails the owner', async () => {
    const { env, send } = alerts();
    const error = new TypeError('boom');

    await reportFailure(env, 'Resuming an area import', error, NOW);

    expect(logged).toHaveBeenCalledWith('[failure] Resuming an area import', error);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatchObject({
      to: 'owner@example.com', subject: 'Brush server: Resuming an area import failed',
    });
    expect(send.mock.calls[0][0].html).toContain('TypeError');
  });

  it('keeps the error\'s own words out of the email: they can hold a position', async () => {
    const { env, send } = alerts();
    await reportFailure(env, 'The phone guard', new Error('no answer for 38.7223,-9.1393'), NOW);

    expect(JSON.stringify(send.mock.calls[0][0])).not.toContain('38.7223');
  });

  it('tells the same failure once a day, across isolates, and another at once', async () => {
    const { env, send } = alerts();
    await reportFailure(env, 'The phone guard', new Error(), NOW);
    await reportFailure(env, 'The phone guard', new Error(), NOW + 1);
    __resetFailureAlertsForTests(); // another isolate knows only what R2 holds
    await reportFailure(env, 'The phone guard', new Error(), NOW + 2);
    expect(send).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledTimes(3);

    await reportFailure(env, 'Resuming an area import', new Error(), NOW + 3);
    expect(send).toHaveBeenCalledTimes(2);

    await reportFailure(env, 'The phone guard', new Error(), NOW + QUIET_MS);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('tries again after an email that did not go', async () => {
    const { env, send } = alerts();
    send.mockRejectedValueOnce(new Error('mail down'));
    await reportFailure(env, 'The phone guard', new Error(), NOW);
    await reportFailure(env, 'The phone guard', new Error(), NOW + 1);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('still emails when the bucket does not answer', async () => {
    const { env, send, bucket } = alerts();
    bucket.head.mockRejectedValue(new Error('R2 down'));
    await reportFailure(env, 'The phone guard', new Error(), NOW);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('only logs where no email is set up', async () => {
    await expect(reportFailure({}, 'The phone guard', new Error(), NOW)).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledTimes(1);
  });
});

it.each([
  ['/poi/nearby', '/poi/nearby'],
  ['/place/osm-relation-5400890/export', '/place'],
  ['/', '/'],
])('names the route %s without ids', (path, name) => {
  expect(routeName(path)).toBe(name);
});

describe('what nothing else caught', () => {
  const broken = () => {
    const { env, send } = alerts();
    const down = { prepare: () => { throw new Error('D1 down'); }, batch: () => { throw new Error('D1 down'); } };
    return { send, env: { ...env, API_KEY: 'test-key', REGISTRY_DB: down } as unknown as Env };
  };

  it('reaches the owner from a request, which still fails', async () => {
    const { env, send } = broken();
    const request = new Request('https://api.test/malls/known', {
      method: 'POST', headers: { 'X-Api-Key': 'test-key' }, body: JSON.stringify({ osm: 'way/1', requests: [{ key: 'cafe', type: 'cafe' }] }),
    });
    await expect(worker.fetch(request, env)).rejects.toThrow('D1 down');
    expect(send.mock.calls.map(([message]) => message.subject)).toEqual(['Brush server: Answering /malls/known failed']);
  });

  it('reaches the owner from the 5-minute job, once for each part', async () => {
    const { env, send } = broken();
    const run = () => worker.scheduled({} as ScheduledController, env, { waitUntil: () => {} } as unknown as ExecutionContext);
    await expect(run()).rejects.toThrow('D1 down');
    const first = send.mock.calls.length;
    expect(send.mock.calls.map(([message]) => message.subject)).toContain('Brush server: The 5-minute job failed');
    await expect(run()).rejects.toThrow('D1 down');
    expect(send).toHaveBeenCalledTimes(first);
  });
});

it('sends nothing for a missing App Check token (settled, KAN-624)', async () => {
  const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const { env, send } = alerts();
  await worker.fetch(new Request('https://api.test/poi/nearby', { method: 'POST' }), env as unknown as Env);
  expect(send).not.toHaveBeenCalled();
  warned.mockRestore();
});
