import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockVerify } = vi.hoisted(() => ({ mockVerify: vi.fn() }));
vi.mock('../firebaseAuth', async importOriginal => ({
  ...await importOriginal<typeof import('../firebaseAuth')>(), verifyFirebaseIdToken: mockVerify,
}));
vi.mock('@cloudflare/containers', () => ({ getContainer: () => ({}), Container: class {} }));

import worker, { type Env } from '../index';
import { __resetFailureAlertsForTests } from '../failureAlert';
import { FREE_NEURONS_A_DAY, NEURONS_PER_PICTURE, PaintingBudget } from '../painting';

/** KAN-685. The model is never called here. */
const WORDS = 'Three aliens taking a selfie';
const run = vi.fn();
const mail = vi.fn();
let budget: PaintingBudget;

function newBudget() {
  const data = new Map<string, unknown>();
  const storage = { get: async (key: string) => data.get(key), put: async (key: string, value: unknown) => { data.set(key, value); } };
  return new PaintingBudget({ storage } as unknown as DurableObjectState, {});
}

const env = (overrides: Partial<Env> = {}) => ({
  API_KEY: 'key', FIREBASE_PROJECT_ID: 'brush-away', OWNER_EMAIL: 'owner@mail.test', EMAIL: { send: mail },
  AI: { run },
  IMAGES: { input: () => ({ transform: ({ width }: { width: number }) => ({ output: async () => ({ response: () => new Response(`jpeg ${width}`) }) }) }) },
  PAINTING_BUDGET: { getByName: () => budget },
  PICTURE_CALLS_A_DAY: '3', PICTURES_A_DAY: '2',
  ...overrides,
} as unknown as Env);

const ask = (overrides?: Partial<Env>, body: unknown = { words: WORDS }, headers: Record<string, string> = { 'X-Api-Key': 'key' }) =>
  worker.fetch(new Request('https://poi-api.brushaway.app/painting', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
  }), env(overrides));

const logged: unknown[] = [];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2027, 0, 5, 12) });
  __resetFailureAlertsForTests();
  budget = newBudget();
  logged.length = 0;
  run.mockReset().mockResolvedValue({ image: btoa('big picture') });
  mail.mockReset().mockResolvedValue({});
  mockVerify.mockReset().mockResolvedValue('uid');
  for (const level of ['log', 'warn', 'error'] as const) {
    vi.spyOn(console, level).mockImplementation((...args) => { logged.push(...args.map(arg => (arg instanceof Error ? arg.stack : arg))); });
  }
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('the picture', () => {
  it('is a small JPEG, asked for in the style of the films', async () => {
    const response = await ask();
    expect([response.status, response.headers.get('Content-Type')]).toEqual([200, 'image/jpeg']);
    expect(await response.text()).toBe('jpeg 800');
    const [model, input] = run.mock.calls[0] as [string, { multipart: { body: ReadableStream; contentType: string } }];
    expect(model).toBe('@cf/black-forest-labs/flux-2-klein-4b');
    const form = await new Response(input.multipart.body, { headers: { 'Content-Type': input.multipart.contentType } }).formData();
    expect(form.get('prompt')).toMatch(/^Three aliens taking a selfie\. Layered cut paper collage/);
    expect([form.get('width'), form.get('height')]).toEqual(['1024', '1024']);
  });

  it.each([null, {}, { words: '' }, { words: 7 }, { words: 'x'.repeat(201) }])('is not asked for with %j', async body => {
    expect((await ask({}, body)).status).toBe(400);
    expect(run).not.toHaveBeenCalled();
  });

  it('is never made for the app, nor by PROD for the test project', async () => {
    expect((await ask({}, undefined, { Authorization: 'Bearer token' })).status).toBe(403);
    expect((await ask({}, undefined, { 'X-Api-Key': 'key', 'X-Brush-Lookup-Only': '1' })).status).toBe(403);
    expect((await ask({}, undefined, {})).status).toBe(401);
    expect(run).not.toHaveBeenCalled();
    // On the Dev Worker the test project is at home.
    expect((await ask({ LOOKUP_ONLY: 'on' }, undefined, { 'X-Api-Key': 'key', 'X-Brush-Lookup-Only': '1' })).status).toBe(200);
  });
});

describe('the free amount', () => {
  it('stops at our own limit, tells the owner once, and opens again at 00:00 UTC', async () => {
    const answers = [];
    for (let i = 0; i < 5; i += 1) { answers.push((await ask({ PICTURES_A_DAY: '9' })).status); }
    expect(answers).toEqual([200, 200, 200, 429, 429]);
    expect(run).toHaveBeenCalledTimes(3);
    expect(mail).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.UTC(2027, 0, 6));
    expect((await ask()).status).toBe(200);
  });

  it('counts a try that failed', async () => {
    run.mockRejectedValue(new Error('3040: Capacity temporarily exceeded'));
    const answers = [];
    for (let i = 0; i < 4; i += 1) { answers.push((await ask()).status); }
    expect(answers).toEqual([502, 502, 502, 429]);
  });

  it('stops for the day when Cloudflare says it is used up', async () => {
    run.mockRejectedValue(new Error('3036: You have used up your daily free allocation'));
    expect((await ask()).status).toBe(429);
    expect((await ask()).status).toBe(429);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('makes nothing without its limit', async () => {
    expect((await ask({ PICTURE_CALLS_A_DAY: undefined })).status).toBe(503);
    expect(run).not.toHaveBeenCalled();
  });

  it('is never passed by PROD and Dev together', () => {
    const file = join(dirname(fileURLToPath(import.meta.url)), '../../wrangler.jsonc');
    const { config } = ts.parseConfigFileTextToJson(file, readFileSync(file, 'utf8'));
    const [prod, dev] = [config.vars, config.env.dev.vars];
    const calls = Number(prod.PICTURE_CALLS_A_DAY) + Number(dev.PICTURE_CALLS_A_DAY);
    expect(calls * NEURONS_PER_PICTURE).toBeLessThan(FREE_NEURONS_A_DAY);
    expect([prod.PICTURES_A_DAY, dev.PICTURES_A_DAY]).toEqual(['60', '10']);
  });
});

it('a full day is told to the owner once, without the words', async () => {
  await ask();
  expect(mail).not.toHaveBeenCalled();
  await ask();
  await ask();
  expect(mail).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(mail.mock.calls)).not.toContain('aliens');
});

it('words the model will not paint are refused, and no failure is ever logged with them', async () => {
  run.mockRejectedValueOnce(new Error(`3030: prompt "${WORDS}" was flagged`));
  expect((await ask()).status).toBe(422);
  run.mockRejectedValueOnce(new Error(`5000: could not read "${WORDS}"`));
  expect((await ask()).status).toBe(502);
  expect(logged.length).toBeGreaterThan(0);
  expect(JSON.stringify(logged)).not.toContain('aliens');
  expect(JSON.stringify(mail.mock.calls)).not.toContain('aliens');
});
