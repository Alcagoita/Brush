/**
 * The brush stroke, bristle by bristle — KAN-703
 *
 * The watch's own stroke (stroke() in wear/.../ui/Faces.kt), in dp instead of
 * the watch's half-dp pixels. It is drawn once, at its full length: every
 * bristle keeps its own distance behind the front, so sliding the whole
 * drawing looks the same as growing each one, and costs one transform a frame.
 */

const BRISTLES = 22;
const STREAKS = 15;
/** Past the row's end, so the last of the ragged front leaves the row too. */
export const ROW_OVERRUN = 65;
/** Past the end of a title. */
export const TITLE_OVERRUN = 13;
export const STREAK_WIDTH = 1.2;
/** As on the watch. */
export const BODY_OPACITY = 0.42;
export const STREAK_OPACITY = 0.8;

export interface BristlePaths {
  /** The paint. One path, so bristles that overlap don't get darker. */
  body: string;
  /** The wet lines along the two edges. */
  streaks: string;
  /** Stroke width of `body`. */
  thickness: number;
}

/** The same uneven bristles every time, so the paint never shimmers. */
function uneven(i: number): number {
  const x = Math.sin(i * 91.7 + 4.3) * 43758.5;
  return x - Math.floor(x);
}

const n = (value: number) => String(Math.round(value * 100) / 100);
const curve = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) =>
  `M${n(x0)} ${n(y0)}Q${n(cx)} ${n(cy)} ${n(x1)} ${n(y1)}`;

/** A finished stroke across `width` by `height`, from its top left corner. */
export function bristlePaths(width: number, height: number, kind: 'row' | 'title'): BristlePaths {
  if (!(width > 0 && height > 0)) { return { body: '', streaks: '', thickness: 0 }; }
  const end = width + (kind === 'row' ? ROW_OVERRUN : TITLE_OVERRUN);
  // Bristles bend less in a small stroke, and trail less after a title.
  const bend = Math.min(1, height / 50);
  const trail = kind === 'row' ? 1 : 0.35;
  const middle = height / 2;

  let body = '';
  for (let i = 0; i < BRISTLES; i += 1) {
    const part = i / (BRISTLES - 1);
    const y = part * height;
    const lag = (uneven(i) * 27 + Math.abs(part - 0.5) * 30) * trail;
    const x0 = -10 + uneven(i + 40) * 7;
    const x1 = Math.max(x0 + 1, end - lag);
    body += curve(x0, y + 3 * bend, (x0 + x1) / 2, y + (uneven(i + 80) * 2.5 - 4.5) * bend, x1, y + 1.5 * bend);
  }

  let streaks = '';
  for (let i = 0; i < STREAKS; i += 1) {
    const y = middle + (i % 2 ? -1 : 1) * (middle + (uneven(i + 7) * 3.5 - 2.5) * bend);
    const from = uneven(i + 19) * 0.45;
    const x0 = from * width;
    const x1 = Math.min((from + 0.25 + uneven(i + 61) * 0.5) * width, end - (20 + uneven(i + 3) * 25) * trail);
    if (x1 > x0 + 4) { streaks += curve(x0, y + 1.5 * bend, (x0 + x1) / 2, y - 2.5 * bend, x1, y + 0.5 * bend); }
  }
  return { body, streaks, thickness: (height / BRISTLES) * 1.75 };
}
