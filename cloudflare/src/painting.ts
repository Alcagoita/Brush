/**
 * painting.ts — KAN-685: the picture of a surprise painting, made for free.
 *
 * Cloudflare gives the account 10,000 neurons a day, until 00:00 UTC, and
 * charges for what goes past them. It must never cost money (owner), so this
 * counts every call before making it and stops first. PROD and Dev share the
 * amount and not the counter: their two limits together stay under it.
 *
 * The words are never logged, and neither is what the model says about them.
 */
import { DurableObject } from 'cloudflare:workers';
import { reportFailure, type FailureEnv } from './failureAlert';
import { sendOwnerEmail } from './ownerEmail';

const MODEL = '@cf/black-forest-labs/flux-2-klein-4b';
export const FREE_NEURONS_A_DAY = 10_000;
/** Up to 1024 x 1024. A smaller picture costs the same. */
export const NEURONS_PER_PICTURE = 104.2;
const SIDE = 1024;
/** What the phone needs: under 200 KB. */
const KEPT_SIDE = 800;
const KEPT_QUALITY = 80;

/** The cut paper of the Brush Stories films. In words only: a sample picture put its people in every painting. */
const STYLE = 'Layered cut paper collage, stop motion picture book style. Textured matte craft paper, soft edges, '
  + 'small soft shadows between paper layers, simple round friendly shapes, muted warm colours: cream, sky blue, '
  + 'sea teal, terracotta, mustard, plum. Dot eyes and rosy cheeks. No text, no letters, no logos.';

export interface PaintingEnv extends FailureEnv {
  AI?: { run(model: string, input: unknown): Promise<unknown> };
  IMAGES?: {
    input(bytes: ReadableStream | ArrayBuffer | Uint8Array): {
      transform(options: { width: number }): {
        output(options: { format: 'image/jpeg'; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
  PAINTING_BUDGET?: DurableObjectNamespace<PaintingBudget>;
  /** Calls to the model in a day, tries that fail included. */
  PICTURE_CALLS_A_DAY?: string;
  /** Own ideas in a day (functions/src/paintingTurns.ts keeps the places). The owner hears when they are all used. */
  PICTURES_A_DAY?: string;
}

interface Day { day: string; calls: number; made: number; stopped?: boolean }

/** One for the whole Worker, so two calls at once are counted one after the other. */
export class PaintingBudget extends DurableObject {
  private async today(): Promise<Day> {
    const day = new Date().toISOString().slice(0, 10);
    const held = await this.ctx.storage.get<Day>('day');
    return held?.day === day ? held : { day, calls: 0, made: 0 };
  }

  /** Counts a call before it is made. False: no more today. */
  async take(limit: number): Promise<boolean> {
    const today = await this.today();
    if (today.stopped || today.calls >= limit) { return false; }
    await this.ctx.storage.put('day', { ...today, calls: today.calls + 1 });
    return true;
  }

  /** How many pictures the day has, with this one. */
  async made(): Promise<number> {
    const today = await this.today();
    await this.ctx.storage.put('day', { ...today, made: today.made + 1 });
    return today.made + 1;
  }

  /** Cloudflare says the free amount is gone: nothing more today, whatever we counted. */
  async stop(): Promise<void> {
    await this.ctx.storage.put('day', { ...(await this.today()), stopped: true });
  }
}

const answer = (status: number, error: string) => Response.json({ error }, { status });

/** The number of a Workers AI error: "3036: You have used up..." */
const codeOf = (error: unknown) => {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  return Number(code) || Number(/\b(\d{4})\b/.exec(String(message ?? ''))?.[1]) || 0;
};
const FREE_AMOUNT_GONE = 3036;
/** Only said by the error's text. The words went past our own list and not past the model's. */
const isRefusal = (error: unknown) => /nsfw|flagged|safety|moderat|inappropriate/i.test(String((error as Error)?.message ?? ''));

/** The body of a call, if it is one. The words were checked by the functions. */
export function readWords(body: unknown): string | null {
  const words = (body as { words?: unknown } | null)?.words;
  return typeof words === 'string' && words.trim() !== '' && words.length <= 200 ? words.trim() : null;
}

/**
 * One picture as a JPEG. 422: the model will not paint these words. 429: no more
 * today. 502: it did not work, and another try may.
 */
export async function paintPicture(env: PaintingEnv, words: string): Promise<Response> {
  const budget = env.PAINTING_BUDGET?.getByName('budget');
  const limit = Number(env.PICTURE_CALLS_A_DAY);
  if (!env.AI || !env.IMAGES || !budget || !(limit > 0)) { return answer(503, 'not_set_up'); }
  if (!await budget.take(limit)) {
    await reportFailure(env, 'Painting inside the free amount', new Error('our own limit for the day'));
    return answer(429, 'full');
  }
  let picture: Response;
  try {
    const form = new FormData();
    form.append('prompt', `${words}. ${STYLE}`);
    form.append('width', String(SIDE));
    form.append('height', String(SIDE));
    const sent = new Response(form);
    const made = await env.AI.run(MODEL, { multipart: { body: sent.body, contentType: sent.headers.get('content-type') } });
    const image = (made as { image?: unknown } | null)?.image;
    if (typeof image !== 'string' || image === '') { throw new Error('no picture in the answer'); }
    const bytes = Uint8Array.from(atob(image), c => c.charCodeAt(0));
    const kept = await env.IMAGES.input(bytes).transform({ width: KEPT_SIDE }).output({ format: 'image/jpeg', quality: KEPT_QUALITY });
    const jpeg = await kept.response().arrayBuffer();
    picture = new Response(jpeg, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (isRefusal(error)) { return answer(422, 'refused'); }
    const code = codeOf(error);
    if (code === FREE_AMOUNT_GONE) {
      await budget.stop();
      await reportFailure(env, 'Painting inside the free amount', new Error('Cloudflare says it is used up'));
      return answer(429, 'full');
    }
    // Only the number: the text may repeat the words.
    await reportFailure(env, 'Painting a picture', new Error(`code ${code}`));
    return answer(502, 'failed');
  }
  if (await budget.made() === Number(env.PICTURES_A_DAY)) { await tellDayFull(env); }
  return picture;
}

async function tellDayFull(env: PaintingEnv): Promise<void> {
  const title = 'Every painting place was used today';
  const lead = 'People wrote as many ideas as a day has room for. Anyone else still gets the idea of the day, and it costs nothing.';
  await sendOwnerEmail(env, 'Brush: every painting place was used today', [title, lead], {
    title, lead,
    rows: [['Own ideas painted', String(env.PICTURES_A_DAY)], ['Places open again', '00:00 UTC']],
    button: { label: 'Open Cloudflare', url: 'https://dash.cloudflare.com/?to=/:account/ai/workers-ai' },
  });
}
